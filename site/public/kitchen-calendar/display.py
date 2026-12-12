#!/usr/bin/env python3
"""Small read-only display for a trusted home Wi-Fi network. Python 3.11+."""
import argparse, getpass, hashlib, ipaddress, json, re, secrets, socket, time, threading
from datetime import datetime, date, timedelta, time as day_time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import HTTPRedirectHandler, build_opener
from urllib.parse import urlsplit
from icalendar import Calendar
import recurring_ical_events

ROOT = Path(__file__).resolve().parent
LIMIT = 8 * 1024 * 1024
def private_feed(url):
    parts = urlsplit(url)
    return (url.startswith('https://calendar.google.com/calendar/ical/')
        and parts.netloc == 'calendar.google.com' and not parts.query and not parts.fragment
        and bool(re.fullmatch(r'/calendar/ical/[^/?#]+/private-[\w-]+/basic\.ics', parts.path)))
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def fetch(url):
    if not private_feed(url):
        raise ValueError('Expected a Google Calendar secret iCal address.')
    with build_opener(NoRedirect()).open(url,timeout=12) as resp:
        body = resp.read(LIMIT + 1)
    if len(body) > LIMIT:
        raise ValueError('Feed too large')
    return body

def local(value):
    if isinstance(value,datetime):
        return value.astimezone().replace(tzinfo=None) if value.tzinfo else value
    return datetime.combine(value,day_time())

def agenda(data,now):
    cal = Calendar.from_ical(data)
    start = datetime.combine(now.date(), day_time())
    end = start + timedelta(days=7)
    events = []
    for ev in recurring_ical_events.of(cal).between(start.astimezone(),end.astimezone()):
        if str(ev.get('STATUS','')).upper() == 'CANCELLED':
            continue
        stamp = ev.decoded('DTSTART')
        a = local(stamp)
        b = local(ev.decoded('DTEND')) if 'DTEND' in ev else a
        if b <= now and a < now or a >= end:
            continue
        if str(ev.get('CLASS','PUBLIC')).upper() in {'PRIVATE','CONFIDENTIAL'}:
            title = 'Busy'
        else:
            title = ' '.join(str(ev.get('SUMMARY','Event')).split())[:72] or 'Event'
        when = ('All day' if not isinstance(stamp,datetime) else
                'Now' if a < now else a.strftime('%I:%M %p').lstrip('0'))
        diff = (a.date() - now.date()).days
        label = '' if diff <= 0 else 'Tomorrow' if diff == 1 else a.strftime('%a')
        events.append((a,{'time':when,'day':label,'title':title}))
    events.sort(key=lambda entry:entry[0])
    return [x for _,x in events[:3]]

def now():
    return datetime.now()

class Feed:
    def __init__(self,reader):
        self.reader = reader
        self.data = None
        self.last_attempt = -1e10
        self.lock = threading.Lock()
    def read(self):
        with self.lock:
            if time.monotonic() - self.last_attempt >= 300:
                try:
                    data = self.reader()
                    agenda(data,now())
                    self.data = data
                    self.last_good = now()
                    self.stale = False
                except Exception:
                    self.stale = True
                self.last_attempt = time.monotonic()
            if self.data is None:
                return None
            return {'events':agenda(self.data,now()),'stale':self.stale,
                    'updated':self.last_good.strftime('%I:%M %p').lstrip('0')}

def server(ip,port,key,feed):
    prefix = '/' + key + '/'
    class Display(BaseHTTPRequestHandler):
        def log_message(self,*args):
            pass
        def do_GET(self):
            if self.path == prefix:
                data = (ROOT/'Calendar.html').read_bytes()
                typ = 'text/html'
            elif self.path == prefix + 'events':
                try:
                    status = feed.read()
                except Exception:
                    status = None
                if status is None:
                    self.send_error(503,'Calendar unavailable')
                    return
                data = json.dumps(status).encode()
                typ = 'application/json'
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Type',typ+'; charset=utf-8')
            self.send_header('Content-Length',str(len(data)))
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
            self.end_headers()
            self.wfile.write(data)
    return ThreadingHTTPServer((ip,port),Display)

def main():
    arg = argparse.ArgumentParser()
    arg.add_argument('--lan',help='Mac Wi-Fi IPv4 address. Otherwise this Mac only.',default='127.0.0.1')
    arg.add_argument('--port',type=int,default=8787)
    arg.add_argument('--stable',action='store_true',help='Derive a repeatable display path from your own long passphrase')
    args = arg.parse_args()
    ip = ipaddress.IPv4Address(args.lan)
    if not any(ip in ipaddress.ip_network(cidr) for cidr in ['127.0.0.0/8','10.0.0.0/8','192.168.0.0/16','172.16.0.0/12']):
        arg.error('Choose a private home Wi-Fi address.')
    key = secrets.token_urlsafe(16)
    if args.stable:
        phrase = getpass.getpass('Display passphrase (separate, at least 16 characters): ')
        if len(phrase)<16:
            arg.error('Use at least 16 characters.')
        key = hashlib.sha256(('kitchen-display-v1/'+phrase).encode()).hexdigest()[:32]
        del phrase
    url = getpass.getpass('Google Calendar secret iCal address (hidden): ').strip()
    if not private_feed(url):
        arg.error("Use the Secret address in iCal format from Google Calendar.")
    feed = Feed(lambda:fetch(url))
    if feed.read() is None:
        arg.error("Could not read that feed. Check the address, network and calendar access.")
    try:
        http = server(str(ip),args.port,key,feed)
    except OSError:
        arg.error("Cannot use this IP and port. Check your Mac's Wi-Fi IP and port.")
    with http:
        print('Read-only · leave this Mac awake. Keep this display link private.')
        print('Open in Safari: http://'+str(ip)+':'+str(http.server_port)+'/'+key+'/')
        print('The feed is checked every 5 minutes while the display is open. Ctrl+C stops the server.')
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == '__main__':
    main()
