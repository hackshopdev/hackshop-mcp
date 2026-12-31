"""Offline behavior for the kitchen display. Uses only synthetic events and localhost.

Install site/public/kitchen-calendar/requirements.txt in a venv, then run
python3 test/kitchen_calendar_helper.py. No account or private link needed.
"""
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import time
import unittest
from datetime import datetime
from unittest.mock import patch
from urllib.request import urlopen
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "site/public/kitchen-calendar"))
import display  # noqa: E402

JST = datetime(2026, 12, 31, 23, 52)
MORNING = datetime(2027, 1, 1, 7)


def ics(*entries):
    blocks = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hackshop sample//EN"]
    for i, entry in enumerate(entries):
        blocks += ["BEGIN:VEVENT", f"UID:qa-{i}", "DTSTAMP:20260630T000000Z", *entry, "END:VEVENT"]
    return "\r\n".join([*blocks, "END:VCALENDAR", ""]).encode()


SCHEDULE = ics(
    ["DTSTART:20261231T150000Z", "DTEND:20261231T154500Z", "SUMMARY:初詣",
     "DESCRIPTION:Do not send this", "LOCATION:Hidden test address"],
    ["DTSTART:20270101T013000Z", "DTEND:20270101T023000Z", "CLASS:PRIVATE", "SUMMARY:Private appointment"],
    ["DTSTART:20270102T013000Z", "STATUS:CANCELLED", "SUMMARY:Cancelled"],
    ["DTSTART;VALUE=DATE:20270103", "DTEND;VALUE=DATE:20270104", "SUMMARY:冬休み"],
    ["DTSTART:20270104T003000Z", "SUMMARY:Fourth item"],
)


class Calendar(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.zone = patch.dict(os.environ, {"TZ": "Asia/Tokyo"})
        cls.zone.start()
        time.tzset()

    @classmethod
    def tearDownClass(cls):
        cls.zone.stop()
        time.tzset()

    def test_japanese_midnight_private_and_cancelled(self):
        rows = display.agenda(SCHEDULE, JST, "ja")
        self.assertEqual([r["title"] for r in rows], ["初詣", "予定あり", "冬休み"])
        self.assertEqual([r["time"] for r in rows], ["00:00", "10:30", "終日"])
        self.assertEqual([r["date"] for r in rows], ["2027-01-01", "2027-01-01", "2027-01-03"])
        self.assertEqual(rows[0]["day"], "明日")
        self.assertEqual(display.agenda(SCHEDULE, MORNING, "ja")[0]["day"], "")
        self.assertNotRegex(str(rows), "Hidden|Do not send|Private appointment|Cancelled|qa-")

    def test_english_and_seven_day_boundary(self):
        rows = display.agenda(SCHEDULE, JST)
        self.assertEqual([r["title"] for r in rows], ["初詣", "Busy", "冬休み"])
        self.assertEqual([r["time"] for r in rows], ["12:00 AM", "10:30 AM", "All day"])
        self.assertEqual(rows[0]["day"], "Tomorrow")
        boundary = ics(["DTSTART;VALUE=DATE:20270107", "SUMMARY:Next week"])
        self.assertEqual(display.agenda(boundary, JST), [])
        self.assertEqual(display.agenda(boundary, MORNING)[0]["title"], "Next week")

    def test_exceptions_repeats_and_all_day_end(self):
        source = ics(["DTSTART;TZID=Asia/Tokyo:20261231T170000", "DURATION:PT30M",
                      "RRULE:FREQ=DAILY;COUNT=4", "EXDATE:20270101T080000Z", "SUMMARY:練習"],
                     ["DTSTART;VALUE=DATE:20261231", "DTEND;VALUE=DATE:20270101", "SUMMARY:年末"])
        self.assertEqual([r["title"] for r in display.agenda(source, JST)], ["年末", "練習", "練習"])
        self.assertEqual([r["date"] for r in display.agenda(source, MORNING)], ["2027-01-02", "2027-01-03"])
        self.assertEqual(display.agenda(source, datetime(2027, 1, 2, 17, 10), "ja")[0]["time"], "現在")

    def test_maintains_last_successful_snapshot_through_offline_and_midnight(self):
        values = iter([SCHEDULE, b'<html>offline</html>', ics()])
        cache = display.Feed(lambda: next(values), "ja")
        with patch.object(display, "now", return_value=JST):
            first = cache.read()
            self.assertFalse(first["stale"])
            self.assertTrue(first["server"].startswith("2026-12-31T23:52"))
            self.assertTrue(first["server"].endswith("+09:00"))
        cache.last_attempt = -1e10
        with patch.object(display, "now", return_value=MORNING):
            second = cache.read()
            self.assertTrue(second["stale"])
            self.assertEqual(second["lastSync"], first["lastSync"])
            self.assertIn("2026-12-31", second["lastSync"])
            self.assertIn("2027-01-01", second["server"])
            self.assertEqual(second["events"][0]["title"], "予定あり")
            cache.last_attempt = -1e10
            fresh = cache.read()
            self.assertFalse(fresh["stale"])
            self.assertEqual(fresh["events"], [])

    def test_missing_client_stops_before_secret_prompt(self):
        with tempfile.TemporaryDirectory() as root, patch.object(display, "ROOT", Path(root)), \
                patch("sys.argv", ["display.py"]), patch("getpass.getpass") as prompt, \
                contextlib.redirect_stderr(io.StringIO()) as error:
            with self.assertRaises(SystemExit):
                display.main()
            prompt.assert_not_called()
            self.assertIn("Calendar.html", error.getvalue())

    def test_local_display_delivers_client_time_and_no_private_details(self):
        for lang in ["ja", "en"]:
            feed = display.Feed(lambda: SCHEDULE, lang)
            with display.server("127.0.0.1", 0, "demo", feed) as http, patch.object(display, "now", return_value=JST):
                t = threading.Thread(target=http.serve_forever, daemon=True)
                t.start()
                try:
                    origin = f"http://127.0.0.1:{http.server_port}/demo/"
                    with urlopen(origin, timeout=3) as page:
                        html = page.read().decode()
                        self.assertIn(f'<html lang="{lang}"', html)
                        self.assertIn('data-mode="live"', html)
                        self.assertEqual(page.headers["Cache-Control"], "no-store")
                    with urlopen(origin + "events", timeout=3) as res:
                        data = json.load(res)
                    self.assertEqual(data["events"][0]["title"], "初詣")
                    self.assertNotRegex(str(data), "Private appointment|Do not send|Hidden test address")
                    with self.assertRaises(HTTPError) as exc:
                        urlopen(origin + "anything", timeout=3)
                    self.assertEqual(exc.exception.code, 404)
                finally:
                    http.shutdown()
                    t.join(2)


if __name__ == "__main__":
    unittest.main()
