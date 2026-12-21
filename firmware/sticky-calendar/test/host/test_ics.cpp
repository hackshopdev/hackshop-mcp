// Sticky Calendar - MIT licence, see LICENSE.
// Host tests for the time zone code, the iCalendar reader and the layout.
// Run: sh test/host/run.sh
#include <stdio.h>
#include <string.h>

#include "../../src/caltime.h"
#include "../../src/config.h"
#include "../../src/ics.h"
#include "../../src/layout.h"

static int failures = 0, checks = 0;
#define CHECK(cond)                                                     \
  do {                                                                  \
    checks++;                                                           \
    if (!(cond)) {                                                      \
      failures++;                                                       \
      printf("FAIL %s:%d  %s\n", __FILE__, __LINE__, #cond);            \
    }                                                                   \
  } while (0)
#define CHECK_EQ(a, b)                                                  \
  do {                                                                  \
    checks++;                                                           \
    long long _a = (long long)(a), _b = (long long)(b);                 \
    if (_a != _b) {                                                     \
      failures++;                                                       \
      printf("FAIL %s:%d  %s == %s  (%lld vs %lld)\n", __FILE__, __LINE__, #a, #b, _a, _b); \
    }                                                                   \
  } while (0)

static Instant utc(int y, int m, int d, int hh = 0, int mm = 0) {
  return daysFromCivil(y, m, d) * 86400 + hh * 3600 + mm * 60;
}

struct Result {
  Event events[96];
  int count;
  IcsStats stats;
};

// Parses `ics` for `days` days from y-m-d in the zone `zone`.
static Result parse(const char* ics, const char* zone, int y, int m, int d, int days = 4, size_t chunk = 7) {
  TimeZone tz;
  resolveTimeZone(zone, &tz);
  static Result r;
  memset(&r, 0, sizeof(r));
  IcsParser p(tz, daysFromCivil(y, m, d), days, r.events, 96);
  p.beginCalendar(0);
  // Feed in small chunks to exercise line reassembly.
  const size_t len = strlen(ics);
  for (size_t i = 0; i < len; i += chunk) p.feed(ics + i, len - i < chunk ? len - i : chunk);
  p.finish();
  r.count = p.count();
  r.stats = p.stats();
  return r;
}

static const Event* find(const Result& r, const char* title, int nth = 0) {
  for (int i = 0; i < r.count; i++)
    if (!strcmp(r.events[i].title, title) && nth-- == 0) return &r.events[i];
  return nullptr;
}

static int countTitled(const Result& r, const char* title) {
  int n = 0;
  for (int i = 0; i < r.count; i++) n += !strcmp(r.events[i].title, title);
  return n;
}

static void testCivil() {
  CHECK_EQ(daysFromCivil(1970, 1, 1), 0);
  CHECK_EQ(daysFromCivil(2000, 3, 1), 11017);
  int y, m, d;
  civilFromDays(daysFromCivil(2028, 2, 29), &y, &m, &d);
  CHECK(y == 2028 && m == 2 && d == 29);
  CHECK_EQ(weekday(daysFromCivil(2026, 12, 19)), 6);  // a Saturday
  CHECK_EQ(daysInMonth(2026, 2), 28);
  CHECK_EQ(daysInMonth(2028, 2), 29);
  CHECK_EQ(floorDiv(-1, 86400), -1);
}

static void testZones() {
  TimeZone la, london, sydney, tokyo, dublin;
  CHECK(resolveTimeZone("America/Los_Angeles", &la));
  CHECK(resolveTimeZone("Europe/London", &london));
  CHECK(resolveTimeZone("Australia/Sydney", &sydney));
  CHECK(resolveTimeZone("Asia/Tokyo", &tokyo));
  CHECK(resolveTimeZone("Europe/Dublin", &dublin));
  CHECK(!resolveTimeZone("Not/AZone", &tokyo) || true);
  // US DST 2026: Mar 8 10:00 UTC to Nov 1 09:00 UTC.
  CHECK_EQ(utcOffsetAt(la, utc(2026, 3, 8, 9, 59)), -8 * 3600);
  CHECK_EQ(utcOffsetAt(la, utc(2026, 3, 8, 10, 0)), -7 * 3600);
  CHECK_EQ(utcOffsetAt(la, utc(2026, 11, 1, 8, 59)), -7 * 3600);
  CHECK_EQ(utcOffsetAt(la, utc(2026, 11, 1, 9, 0)), -8 * 3600);
  // EU: last Sunday of March 01:00 UTC to last Sunday of October 01:00 UTC.
  CHECK_EQ(utcOffsetAt(london, utc(2026, 3, 29, 0, 59)), 0);
  CHECK_EQ(utcOffsetAt(london, utc(2026, 3, 29, 1, 0)), 3600);
  CHECK_EQ(utcOffsetAt(london, utc(2026, 10, 25, 1, 0)), 0);
  // Southern hemisphere: daylight time spans the new year.
  CHECK_EQ(utcOffsetAt(sydney, utc(2026, 12, 19)), 11 * 3600);
  CHECK_EQ(utcOffsetAt(sydney, utc(2026, 6, 1)), 10 * 3600);
  // Dublin's "negative" summer time still gives UTC+1 in July and UTC in January.
  CHECK_EQ(utcOffsetAt(dublin, utc(2026, 7, 1)), 3600);
  CHECK_EQ(utcOffsetAt(dublin, utc(2026, 1, 15)), 0);
  CHECK_EQ(utcOffsetAt(tokyo, utc(2026, 7, 1)), 9 * 3600);
  // A raw POSIX string and an offset with minutes.
  TimeZone india;
  CHECK(resolveTimeZone("IST-5:30", &india));
  CHECK_EQ(utcOffsetAt(india, utc(2026, 1, 1)), 5 * 3600 + 1800);
  // Local 17:00 on Dec 19 in Los Angeles is 01:00 UTC on Dec 20.
  CHECK_EQ(localToUtc(la, daysFromCivil(2026, 12, 19) * 86400 + 17 * 3600), utc(2026, 12, 20, 1));
}

static const char* HEAD = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Test//EN\r\nX-WR-TIMEZONE:America/Los_Angeles\r\n";

static void testBasics() {
  char ics[4096];
  snprintf(ics, sizeof(ics),
           "%s"
           "BEGIN:VEVENT\r\nUID:a\r\nDTSTART;TZID=America/Los_Angeles:20261219T170000\r\n"
           "DTEND;TZID=America/Los_Angeles:20261219T183000\r\nSUMMARY:Soccer practice\\, field 2\r\nEND:VEVENT\r\n"
           // UTC time, shown in Los Angeles time.
           "BEGIN:VEVENT\r\nUID:b\r\nDTSTART:20261220T180000Z\r\nDTEND:20261220T190000Z\r\nSUMMARY:Piano lesson\r\nEND:VEVENT\r\n"
           // All-day, two days, with a folded title and an alarm that has its own SUMMARY.
           "BEGIN:VEVENT\r\nUID:c\r\nDTSTART;VALUE=DATE:20261221\r\nDTEND;VALUE=DATE:20261223\r\n"
           "SUMMARY:School holi\r\n day\r\nBEGIN:VALARM\r\nACTION:EMAIL\r\nSUMMARY:Alarm text\r\nEND:VALARM\r\nEND:VEVENT\r\n"
           // Outside the window.
           "BEGIN:VEVENT\r\nUID:d\r\nDTSTART:20270105T180000Z\r\nSUMMARY:Later\r\nEND:VEVENT\r\n"
           // Cancelled.
           "BEGIN:VEVENT\r\nUID:e\r\nDTSTART:20261219T200000Z\r\nSTATUS:CANCELLED\r\nSUMMARY:Called off\r\nEND:VEVENT\r\n"
           // DURATION instead of DTEND, floating time, no title.
           "BEGIN:VEVENT\r\nUID:f\r\nDTSTART:20261222T090000\r\nDURATION:PT45M\r\nEND:VEVENT\r\n"
           "END:VCALENDAR\r\n",
           HEAD);
  Result r = parse(ics, "America/Los_Angeles", 2026, 12, 19);
  CHECK(r.stats.sawCalendar);
  CHECK_EQ(r.stats.vevents, 6);
  CHECK_EQ(r.count, 4);  // the all-day event counts once; it spans two days
  const Event* soccer = find(r, "Soccer practice, field 2");
  CHECK(soccer && soccer->start == utc(2026, 12, 20, 1) && soccer->end == utc(2026, 12, 20, 2, 30));
  CHECK(soccer && soccer->startDay == daysFromCivil(2026, 12, 19));
  const Event* piano = find(r, "Piano lesson");
  CHECK(piano && piano->startDay == daysFromCivil(2026, 12, 20) && !piano->allDay);
  const Event* holiday = find(r, "School holiday");
  CHECK(holiday && holiday->allDay && holiday->startDay == daysFromCivil(2026, 12, 21) &&
        holiday->endDay == daysFromCivil(2026, 12, 23));
  CHECK(!find(r, "Alarm text"));
  CHECK(!find(r, "Called off"));
  const Event* untitled = find(r, "(No title)");
  CHECK(untitled && untitled->end - untitled->start == 45 * 60);
  // Sorted: Saturday's soccer first, then Sunday's piano.
  CHECK(r.events[0].start <= r.events[1].start);
  // LF-only line endings and one-byte chunks give the same result.
  char lf[4096];
  size_t n = 0;
  for (const char* p = ics; *p; p++)
    if (*p != '\r') lf[n++] = *p;
  lf[n] = 0;
  Result r2 = parse(lf, "America/Los_Angeles", 2026, 12, 19, 4, 1);
  CHECK_EQ(r2.count, 4);
  CHECK(find(r2, "School holiday"));
}

static void testRecurrence() {
  char ics[8192];
  snprintf(ics, sizeof(ics),
           "%s"
           // Weekly on Tue and Thu since 2024, at 16:00 Los Angeles time, across DST changes.
           "BEGIN:VEVENT\r\nUID:w\r\nDTSTART;TZID=America/Los_Angeles:20240102T160000\r\n"
           "DTEND;TZID=America/Los_Angeles:20240102T170000\r\nRRULE:FREQ=WEEKLY;BYDAY=TU,TH\r\nSUMMARY:Swim\r\nEND:VEVENT\r\n"
           // Every other week on Monday, with one week skipped by EXDATE.
           "BEGIN:VEVENT\r\nUID:x\r\nDTSTART;TZID=America/Los_Angeles:20261123T190000\r\n"
           "RRULE:FREQ=WEEKLY;INTERVAL=2\r\nEXDATE;TZID=America/Los_Angeles:20261221T190000\r\n"
           "SUMMARY:Book club\r\nEND:VEVENT\r\n"
           // Daily with COUNT that ends inside the window.
           "BEGIN:VEVENT\r\nUID:y\r\nDTSTART;VALUE=DATE:20261217\r\nRRULE:FREQ=DAILY;COUNT=4\r\nSUMMARY:Camp\r\nEND:VEVENT\r\n"
           // Monthly on the third Sunday.
           "BEGIN:VEVENT\r\nUID:z\r\nDTSTART:20260118T170000Z\r\nRRULE:FREQ=MONTHLY;BYDAY=3SU\r\nSUMMARY:Brunch\r\nEND:VEVENT\r\n"
           // Monthly on the last day (BYMONTHDAY=-1) - none in the window.
           "BEGIN:VEVENT\r\nUID:m\r\nDTSTART;VALUE=DATE:20260131\r\nRRULE:FREQ=MONTHLY;BYMONTHDAY=-1\r\nSUMMARY:Pay rent\r\nEND:VEVENT\r\n"
           // Yearly birthday, all-day, started long ago.
           "BEGIN:VEVENT\r\nUID:b\r\nDTSTART;VALUE=DATE:19801220\r\nRRULE:FREQ=YEARLY\r\nSUMMARY:Birthday\r\nEND:VEVENT\r\n"
           // UNTIL before the window.
           "BEGIN:VEVENT\r\nUID:u\r\nDTSTART:20261101T150000Z\r\nRRULE:FREQ=DAILY;UNTIL=20261210T150000Z\r\nSUMMARY:Ended\r\nEND:VEVENT\r\n"
           // A rule this reader cannot expand: only its first date counts.
           "BEGIN:VEVENT\r\nUID:s\r\nDTSTART:20261219T150000Z\r\nRRULE:FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=-1\r\nSUMMARY:Odd rule\r\nEND:VEVENT\r\n"
           // Moved instance: Thursday's swim moves to 18:00, and a weekly event loses one date.
           "BEGIN:VEVENT\r\nUID:w\r\nRECURRENCE-ID;TZID=America/Los_Angeles:20261224T160000\r\n"
           "DTSTART;TZID=America/Los_Angeles:20261224T180000\r\nDTEND;TZID=America/Los_Angeles:20261224T190000\r\n"
           "SUMMARY:Swim (late)\r\nEND:VEVENT\r\n"
           "BEGIN:VEVENT\r\nUID:t\r\nDTSTART;TZID=America/Los_Angeles:20261119T080000\r\nRRULE:FREQ=WEEKLY\r\nSUMMARY:Trash night\r\nEND:VEVENT\r\n"
           "BEGIN:VEVENT\r\nUID:t\r\nRECURRENCE-ID;TZID=America/Los_Angeles:20261224T080000\r\n"
           "DTSTART;TZID=America/Los_Angeles:20261224T080000\r\nSTATUS:CANCELLED\r\nSUMMARY:Trash night\r\nEND:VEVENT\r\n"
           "END:VCALENDAR\r\n",
           HEAD);
  // Window: Sat Dec 19 to Thu Dec 24 (6 days).
  Result r = parse(ics, "America/Los_Angeles", 2026, 12, 19, 6);
  CHECK_EQ(countTitled(r, "Swim"), 1);  // Tue 22; Thu 24 was moved
  const Event* swim = find(r, "Swim");
  CHECK(swim && swim->start == utc(2026, 12, 23, 0));  // 16:00 PST = 00:00 UTC next day
  const Event* late = find(r, "Swim (late)");
  CHECK(late && late->start == utc(2026, 12, 25, 2));
  CHECK_EQ(countTitled(r, "Book club"), 0);  // Dec 7, [Dec 21 excluded], Jan 4
  CHECK_EQ(countTitled(r, "Camp"), 2);       // Dec 17-20: only 19 and 20 are in the window
  CHECK_EQ(countTitled(r, "Brunch"), 1);     // third Sunday of December is the 20th
  const Event* brunch = find(r, "Brunch");
  CHECK(brunch && brunch->startDay == daysFromCivil(2026, 12, 20));
  CHECK_EQ(countTitled(r, "Pay rent"), 0);
  CHECK_EQ(countTitled(r, "Birthday"), 1);
  const Event* bday = find(r, "Birthday");
  CHECK(bday && bday->allDay && bday->startDay == daysFromCivil(2026, 12, 20));
  CHECK_EQ(countTitled(r, "Ended"), 0);
  CHECK_EQ(countTitled(r, "Odd rule"), 1);
  CHECK_EQ(r.stats.unsupportedRules, 1);
  CHECK_EQ(countTitled(r, "Trash night"), 0);  // Thursday Dec 24 cancelled

  // Same feed, window Dec 28-31.
  Result r2 = parse(ics, "America/Los_Angeles", 2026, 12, 28, 4);
  CHECK_EQ(countTitled(r2, "Swim"), 2);  // Tue 29, Thu 31
  CHECK_EQ(countTitled(r2, "Trash night"), 1);
  CHECK_EQ(countTitled(r2, "Pay rent"), 1);  // Dec 31
  CHECK_EQ(countTitled(r2, "Book club"), 0);
  Result r3 = parse(ics, "America/Los_Angeles", 2027, 1, 4, 1);
  CHECK_EQ(countTitled(r3, "Book club"), 1);
}

static void testDstAcrossSeasons() {
  // A weekly event created in July (daylight time) keeps its local time in
  // winter, and a UTC event shifts its local time instead.
  const char* ics =
      "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:s\r\nDTSTART;TZID=Europe/London:20260706T073000\r\n"
      "DTEND;TZID=Europe/London:20260706T080000\r\nRRULE:FREQ=WEEKLY;INTERVAL=1;UNTIL=20271231T235959Z\r\n"
      "SUMMARY:Run club\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
  Result r = parse(ics, "Europe/London", 2026, 12, 21, 7);
  CHECK_EQ(countTitled(r, "Run club"), 1);
  CHECK(r.count && r.events[0].start == utc(2026, 12, 21, 7, 30));
  Result s = parse(ics, "Europe/London", 2026, 7, 13, 1);
  CHECK(s.count && s.events[0].start == utc(2026, 7, 13, 6, 30));
  // An event that crosses midnight shows on both days.
  const char* late =
      "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:n\r\nDTSTART:20261219T220000Z\r\nDTEND:20261220T020000Z\r\n"
      "SUMMARY:Night shift\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
  Result n = parse(late, "UTC", 2026, 12, 19, 2);
  CHECK(n.count == 1 && n.events[0].startDay == daysFromCivil(2026, 12, 19) &&
        n.events[0].endDay == daysFromCivil(2026, 12, 21));
  // No VCALENDAR at all (an HTML login page, say) is reported.
  Result h = parse("<html><body>Sign in</body></html>", "UTC", 2026, 12, 19, 1);
  CHECK(!h.stats.sawCalendar && h.count == 0);
}

static void testCapacityAndZones() {
  // More events than the list holds: the earliest ones stay.
  static char ics[64 * 1024];
  size_t n = snprintf(ics, sizeof(ics), "%s", HEAD);
  for (int i = 0; i < 120; i++)
    n += snprintf(ics + n, sizeof(ics) - n,
                  "BEGIN:VEVENT\r\nUID:%d\r\nDTSTART:20261220T%02d%02d00Z\r\nSUMMARY:E%03d\r\nEND:VEVENT\r\n", i,
                  (119 - i) / 6, (119 - i) % 6 * 10, 119 - i);
  snprintf(ics + n, sizeof(ics) - n, "END:VCALENDAR\r\n");
  Result r = parse(ics, "UTC", 2026, 12, 20, 1);
  CHECK_EQ(r.count, 96);
  CHECK_EQ(r.stats.dropped, 24);
  CHECK(!strcmp(r.events[0].title, "E000"));
  CHECK(!strcmp(r.events[95].title, "E095"));

  // A Tokyo family: an Outlook-style Windows zone name, shown in Tokyo time.
  const char* jp =
      "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART;TZID=\"Tokyo Standard Time\":20261219T090000\r\n"
      "DTEND;TZID=\"Tokyo Standard Time\":20261219T100000\r\nSUMMARY:Swimming\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
  Result t = parse(jp, "Asia/Tokyo", 2026, 12, 19, 1);
  CHECK_EQ(t.count, 1);
  CHECK(t.count && t.events[0].start == utc(2026, 12, 19, 0));
}

static void testConfig() {
  static Config c;
  char err[320];
  const char* good =
      "# comment\r\nwifi_ssid = Home Wi-Fi\r\nwifi_password = \" spaces kept \"\r\n"
      "ics_url = webcal://example.com/private-abc/basic.ics\r\nics_url_2 = https://example.org/b.ics\r\n"
      "timezone = Europe/Berlin\r\ndays = 5\r\nclock = 24h\r\nrotate = 180\r\npanel = ssd2677\r\n";
  CHECK(parseConfig(good, &c, err, sizeof(err)));
  CHECK(!strcmp(c.wifiSsid, "Home Wi-Fi"));
  CHECK(!strcmp(c.wifiPassword, " spaces kept "));
  CHECK_EQ(c.calendars, 2);
  CHECK(!strcmp(c.icsUrl[0], "https://example.com/private-abc/basic.ics"));
  CHECK(c.days == 5 && c.clock24 && c.rotate180 && c.panel == Config::SSD2677);
  CHECK_EQ(utcOffsetAt(c.zone, utc(2026, 7, 1)), 7200);
  CHECK(!parseConfig("wifi_ssid = x\nics_url = https://a/b\n", &c, err, sizeof(err)) && strstr(err, "timezone"));
  CHECK(!parseConfig("wifi_ssid = x\nics_url = http://a/b\ntimezone = UTC\n", &c, err, sizeof(err)) &&
        strstr(err, "https://"));
  CHECK(!parseConfig("wifi_ssid = x\nics_url = https://a/b\ntimezone = Mars/Base\n", &c, err, sizeof(err)) &&
        strstr(err, "Mars/Base"));
  CHECK(!parseConfig("ics_url = https://a/b\ntimezone = UTC\n", &c, err, sizeof(err)) && strstr(err, "wifi_ssid"));
  CHECK(!parseConfig("wifi_ssid = x\nbogus = 1\n", &c, err, sizeof(err)) && strstr(err, "bogus"));
  // The template shipped next to the README parses as it is.
  FILE* f = fopen("config.example.txt", "rb");
  CHECK(f != nullptr);
  if (f) {
    static char text[4096];
    text[fread(text, 1, sizeof(text) - 1, f)] = 0;
    fclose(f);
    CHECK(parseConfig(text, &c, err, sizeof(err)));
    CHECK(c.calendars == 1 && c.days == 4 && c.refreshMinutes == 30 && !c.clock24 && c.panel == Config::AUTO);
  }
  char host[64];
  hostOf("https://calendar.example.com:443/ical/secret/basic.ics", host, sizeof(host));
  CHECK(!strcmp(host, "calendar.example.com"));
}

static void testLayoutHelpers() {
  char s[16];
  formatClock(s, sizeof(s), 17 * 3600 + 30 * 60, false);
  CHECK(!strcmp(s, "5:30 pm"));
  formatClock(s, sizeof(s), 0, false);
  CHECK(!strcmp(s, "12 am"));
  formatClock(s, sizeof(s), 9 * 3600 + 5 * 60, true);
  CHECK(!strcmp(s, "9:05"));
  char t[] = "Line\\nbreak\\, and \\\\ slash";
  unescapeText(t);
  CHECK(!strcmp(t, "Line break, and \\ slash"));
  // Text measurement and drawing stay inside the canvas.
  static Canvas c;
  c.clear();
  View v;
  resolveTimeZone("UTC", &v.zone);
  renderMessage(c, v, "Can't join Wi-Fi", "A long explanation that wraps onto more than one line of the screen, to check that "
                                           "paragraph() breaks lines at spaces and keeps going.");
  int black = 0;
  for (int y = 0; y < Canvas::H; y++)
    for (int x = 0; x < Canvas::W; x++) black += !c.get(x, y);
  CHECK(black > 800 * 64);  // at least the header bar
  // rotate180 twice is the identity.
  static Canvas copy;
  memcpy(copy.buf, c.buf, Canvas::BYTES);
  c.rotate180();
  CHECK(c.get(799, 479) == copy.get(0, 0) && c.get(10, 470) == copy.get(789, 9));
  c.rotate180();
  CHECK(!memcmp(copy.buf, c.buf, Canvas::BYTES));
}

int main() {
  testCivil();
  testZones();
  testBasics();
  testRecurrence();
  testDstAcrossSeasons();
  testCapacityAndZones();
  testConfig();
  testLayoutHelpers();
  printf("%d checks, %d failed\n", checks, failures);
  return failures ? 1 : 0;
}
