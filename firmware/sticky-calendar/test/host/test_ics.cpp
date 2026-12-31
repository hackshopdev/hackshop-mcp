// Sticky Calendar - MIT licence, see LICENSE.
// Host tests for the time zone code, the iCalendar reader and the layout.
// Run: sh test/host/run.sh
#include <stdio.h>
#include <string.h>

#include "../../src/caltime.h"
#include "../../src/config.h"
#include "../../src/fonts.h"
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
  r = Result{};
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
  TimeZone unknown;
  CHECK(!resolveTimeZone("Not/AZone", &unknown));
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

static void testTokyoNewYear() {
  // The display and the feed have different zones. These two UTC times are on
  // opposite sides of the Tokyo year boundary. Feed one byte at a time.
  const char* ics =
      "BEGIN:VCALENDAR\r\nX-WR-TIMEZONE:UTC\r\n"
      "BEGIN:VEVENT\r\nUID:old\r\nDTSTART:20261231T145900Z\r\nSUMMARY:Old year\r\nEND:VEVENT\r\n"
      "BEGIN:VEVENT\r\nUID:new\r\nDTSTART:20261231T150000Z\r\nSUMMARY:New year\r\nEND:VEVENT\r\n"
      "BEGIN:VEVENT\r\nUID:m\r\ndtstart;tzid=Asia/Tokyo:20270101T090000\r\n"
      "DTEND;TzId=\"Tokyo Standard Time\":20270101T093000\r\nSUMMARY:朝の\r\n 予定\r\nEND:VEVENT\r\n"
      "BEGIN:VEVENT\r\nUID:s\r\nDTSTART;TZID=Asia/Tokyo:20270101T000000\r\n"
      "RRULE:FREQ=DAILY;COUNT=4\r\nEXDATE:20270101T150000Z,20270102T150000Z\r\nSUMMARY:Midnight\r\nEND:VEVENT\r\n"
      "END:VCALENDAR\r\n";
  Result r = parse(ics, "Asia/Tokyo", 2027, 1, 1, 4, 1);
  CHECK(!find(r, "Old year"));
  const Event* boundary = find(r, "New year");
  CHECK(boundary && boundary->startDay == daysFromCivil(2027, 1, 1));
  const Event* morning = find(r, "朝の予定");
  CHECK(morning && morning->start == utc(2027, 1, 1) && morning->end == utc(2027, 1, 1, 0, 30));
  CHECK_EQ(countTitled(r, "Midnight"), 2);
  const Event* last = find(r, "Midnight", 1);
  CHECK(last && last->start == utc(2027, 1, 3, 15) && last->startDay == daysFromCivil(2027, 1, 4));
}

static void testIndependentCalendars() {
  // Two subscriptions share an event UID. Their exceptions must stay with
  // their own feed, even if the cancellation precedes its master event.
  const char* a =
      "BEGIN:VCALENDAR\nX-WR-TIMEZONE:UTC\n"
      "BEGIN:VEVENT\nUID:x\nRECURRENCE-ID;TZID=Asia/Tokyo:20270101T090000\nSTATUS:CANCELLED\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:x\nDTSTART;TZID=Asia/Tokyo:20270101T090000\nRRULE:FREQ=DAILY;COUNT=3\nSUMMARY:A\nEND:VEVENT\n"
      // Missing and malformed replacement times must not erase a valid event.
      "BEGIN:VEVENT\nUID:x\nRECURRENCE-ID:20270102T000000Z\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:x\nRECURRENCE-ID:20270103T000000Z\nDTSTART:invalid\nEND:VEVENT\nEND:VCALENDAR";
  const char* b =
      "BEGIN:VCALENDAR\nX-WR-TIMEZONE:UTC\n"
      "BEGIN:VEVENT\nUID:x\nDTSTART:20270101T000000Z\nRRULE:FREQ=DAILY;COUNT=3\nSUMMARY:B\nEND:VEVENT\n"
      // An invalid hour must not roll over and cancel midnight on Jan 1.
      "BEGIN:VEVENT\nUID:x\nRECURRENCE-ID:20261231T240000Z\nSTATUS:CANCELLED\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:x\nRECURRENCE-ID:20270102T000000Z\nSTATUS:cancelled\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:x\nRECURRENCE-ID;TZID=Asia/Tokyo:20270103T090000\n"
      "DTSTART;TZID=Asia/Tokyo:20270103T100000\nSUMMARY:Moved\nEND:VEVENT\nEND:VCALENDAR\n";
  TimeZone tz;
  CHECK(resolveTimeZone("Asia/Tokyo", &tz));
  Result r{};
  IcsParser p(tz, daysFromCivil(2027, 1, 1), 3, r.events, 96);
  p.beginCalendar(0);
  p.feed(a, strlen(a));
  p.beginCalendar(1);  // implicitly ends the first feed
  p.feed(b, strlen(b));
  p.endCalendar();
  p.finish();
  r.count = p.count();
  CHECK_EQ(r.count, 4);
  const Event* first = find(r, "A");
  const Event* second = find(r, "A", 1);
  const Event* other = find(r, "B");
  const Event* moved = find(r, "Moved");
  CHECK(first && first->calendar == 0 && first->start == utc(2027, 1, 2));
  CHECK(second && second->calendar == 0 && second->start == utc(2027, 1, 3));
  CHECK(other && other->calendar == 1 && other->start == utc(2027, 1, 1));
  CHECK(moved && moved->calendar == 1 && moved->start == utc(2027, 1, 3, 1));
}

static void testClassPrivacy() {
  // Feed one byte at a time, with CLASS before and after the summary. A
  // folded value and a later PUBLIC property must not expose the title.
  const char* ics =
      "BEGIN:VCALENDAR\r\n"
      "BEGIN:VEVENT\r\nUID:a\r\nSUMMARY:個人の予定\r\nDTSTART:20270101T013000Z\r\n"
      "cLaSs:PrIvAtE\r\nDTEND:20270101T020000Z\r\nEND:VEVENT\r\n"
      "BEGIN:VEVENT\r\nCLASS;X-TEST=1: conFi\r\n denTial \r\nCLASS:PUBLIC\r\n"
      "UID:b\r\nDTSTART;VALUE=DATE:20270101\r\nSUMMARY:Unlisted\r\nEND:VEVENT\r\n"
      "BEGIN:VEVENT\r\nUID:c\r\nCLASS:PUBLIC\r\nDTSTART:20270101T030000Z\r\nSUMMARY:Class trip\r\n"
      "BEGIN:VALARM\r\nCLASS:PRIVATE\r\nEND:VALARM\r\nEND:VEVENT\r\n"
      "BEGIN:VEVENT\r\nUID:d\r\nDTSTART:20270101T040000Z\r\nSUMMARY:散歩\r\nEND:VEVENT\r\n"
      "BEGIN:VEVENT\r\nUID:e\r\nCLASS:PRIVATE\r\nDTSTART:20270101T050000Z\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\n"
      "END:VCALENDAR\r\n";
  Result r = parse(ics, "Asia/Tokyo", 2027, 1, 1, 1, 1);
  CHECK_EQ(r.count, 4);
  CHECK_EQ(countTitled(r, "Busy"), 2);
  CHECK(!find(r, "個人の予定") && !find(r, "Unlisted"));
  const Event* day = find(r, "Busy");
  const Event* timed = find(r, "Busy", 1);
  CHECK(day && day->allDay && day->startDay == daysFromCivil(2027, 1, 1));
  CHECK(timed && timed->start == utc(2027, 1, 1, 1, 30) && timed->end == utc(2027, 1, 1, 2));
  CHECK(find(r, "Class trip") && find(r, "散歩"));
}

static void testPrivateSeries() {
  const char* ics =
      "BEGIN:VCALENDAR\n"
      "BEGIN:VEVENT\nUID:a\nDTSTART;TZID=Asia/Tokyo:20270101T090000\nRRULE:FREQ=DAILY;COUNT=3\n"
      "SUMMARY:Private series\nCLASS:PRIVATE\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:a\nRECURRENCE-ID:20270102T000000Z\nDTSTART:20270102T030000Z\n"
      "CLASS:PUBLIC\nDURATION:PT15M\nSUMMARY:Private move\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:a\nRECURRENCE-ID:20270103T000000Z\nSTATUS:CANCELLED\nEND:VEVENT\n"
      // The master comes last and its original dates are outside the display window.
      "BEGIN:VEVENT\nUID:b\nRECURRENCE-ID:20261231T000000Z\nDTSTART:20270102T040000Z\n"
      "SUMMARY:Moved from December\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:b\nCLASS:CONFIDENTIAL\nDTSTART:20261230T000000Z\nRRULE:FREQ=DAILY;COUNT=2\n"
      "SUMMARY:December series\nEND:VEVENT\n"
      // A private override of an ordinary series affects just that instance.
      "BEGIN:VEVENT\nUID:c\nDTSTART:20270101T010000Z\nRRULE:FREQ=DAILY;COUNT=2\nSUMMARY:Lunch\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:c\nRECURRENCE-ID:20270102T010000Z\nDTSTART:20270102T050000Z\n"
      "SUMMARY:Private lunch\nCLASS:CONFIDENTIAL\nEND:VEVENT\nEND:VCALENDAR\n";
  const char* other =
      "BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:a\nRECURRENCE-ID:20270102T000000Z\n"
      "DTSTART:20270102T060000Z\nSUMMARY:Other calendar\nEND:VEVENT\nEND:VCALENDAR\n";
  TimeZone tz;
  resolveTimeZone("Asia/Tokyo", &tz);
  Result r{};
  IcsParser p(tz, daysFromCivil(2027, 1, 1), 3, r.events, 96);
  p.beginCalendar(0);
  p.feed(ics, strlen(ics));
  p.beginCalendar(1);
  p.feed(other, strlen(other));
  p.finish();
  r.count = p.count();
  CHECK_EQ(r.count, 6);
  CHECK_EQ(countTitled(r, "Busy"), 4);
  const Event* first = find(r, "Busy");
  const Event* moved = find(r, "Busy", 1);
  const Event* december = find(r, "Busy", 2);
  const Event* lunch = find(r, "Busy", 3);
  CHECK(first && first->fromRule && first->start == utc(2027, 1, 1));
  CHECK(moved && moved->start == utc(2027, 1, 2, 3) && moved->end == utc(2027, 1, 2, 3, 15));
  const char masked[80] = "Busy";
  CHECK(december && december->start == utc(2027, 1, 2, 4) && !memcmp(december->title, masked, sizeof(masked)));
  CHECK(lunch && lunch->start == utc(2027, 1, 2, 5));
  CHECK_EQ(countTitled(r, "Lunch"), 1);
  CHECK(find(r, "Other calendar"));
}

static void testPrivateSeriesLimit() {
  TimeZone tz;
  resolveTimeZone("UTC", &tz);
  Event events[3]{};
  IcsParser p(tz, daysFromCivil(2027, 1, 1), 1, events, 3);
  p.beginCalendar(0);
  const char* head = "BEGIN:VCALENDAR\n";
  p.feed(head, strlen(head));
  for (int i = 0; i < 65; i++) {
    char item[160];
    snprintf(item, sizeof(item),
             "BEGIN:VEVENT\nUID:p%d\nCLASS:PRIVATE\nDTSTART:20260101T010000Z\nRRULE:FREQ=DAILY;COUNT=2\nEND:VEVENT\n", i);
    p.feed(item, strlen(item));
  }
  const char* tail =
      "BEGIN:VEVENT\nUID:p64\nRECURRENCE-ID:20260102T010000Z\nDTSTART:20270101T010000Z\n"
      "SUMMARY:Overflow title\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:x\nDTSTART:20270101T020000Z\nSUMMARY:Open event\nEND:VEVENT\nEND:VCALENDAR\n";
  p.feed(tail, strlen(tail));
  p.finish();
  CHECK_EQ(p.count(), 2);
  CHECK(!strcmp(events[0].title, "Busy"));
  CHECK(!strcmp(events[1].title, "Open event"));
}

static void testOverrideLimit() {
  // Exceed the bounded override list. A second calendar must still have room
  // to cancel its own instance, and the first feed's overflow must be visible.
  TimeZone tz;
  CHECK(resolveTimeZone("UTC", &tz));
  Event events[2];
  IcsParser p(tz, daysFromCivil(2027, 1, 1), 1, events, 2);
  p.beginCalendar(0);
  const char* head = "BEGIN:VCALENDAR\n";
  p.feed(head, strlen(head));
  for (int i = 0; i < 65; i++) {
    char item[160];
    snprintf(item, sizeof(item),
             "BEGIN:VEVENT\nUID:id%d\nRECURRENCE-ID:20270101T010000Z\nDTSTART:20270101T010000Z\n"
             "STATUS:CANCELLED\nEND:VEVENT\n", i);
    p.feed(item, strlen(item));
  }
  const char* tail = "END:VCALENDAR\n";
  p.feed(tail, strlen(tail));
  p.endCalendar();
  CHECK_EQ(p.stats().dropped, 1);
  p.beginCalendar(1);
  const char* next =
      "BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:z\nDTSTART:20270101T010000Z\nRRULE:FREQ=DAILY\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:z\nRECURRENCE-ID:20270101T010000Z\nDTSTART:20270101T010000Z\n"
      "STATUS:CANCELLED\nEND:VEVENT\nEND:VCALENDAR\n";
  p.feed(next, strlen(next));
  p.finish();
  CHECK_EQ(p.count(), 0);
  CHECK_EQ(p.stats().dropped, 1);
}

static void testRepeatRules() {
  const char* ics =
      "BEGIN:VCALENDAR\n"
      "BEGIN:VEVENT\nUID:e\nDTSTART;VALUE=DATE:20270131\nRRULE:FREQ=DAILY;BYMONTHDAY=-1;COUNT=2\n"
      "SUMMARY:Month end\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:h\nDTSTART:20270227T150000Z\nRRULE:FREQ=HOURLY\nSUMMARY:Hourly\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:c\nDTSTART:20270227T150000Z\nRRULE:FREQ=MINUTELY\nSUMMARY:Cancelled\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:c\nRECURRENCE-ID:20270227T150000Z\nSTATUS:CANCELLED\nEND:VEVENT\n"
      "BEGIN:VEVENT\nUID:d\nDTSTART:20270227T160000Z\nRRULE:freq=daily;count=2\nSUMMARY:Daily\nEND:VEVENT\n"
      "END:VCALENDAR\n";
  Result r = parse(ics, "Asia/Tokyo", 2027, 2, 27, 4);
  const Event* end = find(r, "Month end");
  CHECK(end && end->allDay && end->startDay == daysFromCivil(2027, 2, 28));
  CHECK_EQ(countTitled(r, "Hourly"), 1);
  CHECK(!find(r, "Cancelled"));
  CHECK_EQ(r.stats.unsupportedRules, 2);
  CHECK_EQ(countTitled(r, "Daily"), 2);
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

  // Display in UTC so a fallback to the display zone cannot masquerade as Tokyo.
  const char* jp =
      "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART;TZID=\"Tokyo Standard Time\":20261219T090000\r\n"
      "DTEND;TZID=\"Tokyo Standard Time\":20261219T100000\r\nSUMMARY:Swimming\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
  Result t = parse(jp, "UTC", 2026, 12, 19, 1);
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

static void testLanguageSetting() {
  Config c;
  char text[256], err[128];
  auto settings = [&](const char* options) {
    snprintf(text, sizeof(text), "wifi_ssid = test\nics_url = https://example.com/a.ics\ntimezone = Asia/Tokyo\n%s", options);
    return parseConfig(text, &c, err, sizeof(err));
  };
  CHECK(settings("") && !c.japanese && !strcmp(c.title, "Family calendar"));
  CHECK(settings("language = ja\n") && c.japanese && !strcmp(c.title, "家族の予定"));
  CHECK(settings("language = en\n") && !c.japanese && !strcmp(c.title, "Family calendar"));
  CHECK(settings("title = A組の予定\nlanguage = ja\nclock = 24h\n") && c.japanese && c.clock24 &&
        !strcmp(c.title, "A組の予定"));
  CHECK(settings("language = ja\ntitle = Family calendar\n") && !strcmp(c.title, "Family calendar"));
  CHECK(!settings("language = jp\n") && strstr(err, "language"));
  CHECK(!settings("language = \n") && strstr(err, "language"));

  FILE* f = fopen("config.example.ja.txt", "rb");
  CHECK(f != nullptr);
  if (f) {
    char example[4096];
    example[fread(example, 1, sizeof(example) - 1, f)] = 0;
    fclose(f);
    CHECK(parseConfig(example, &c, err, sizeof(err)));
    CHECK(c.japanese && c.clock24 && !strcmp(c.timezone, "Asia/Tokyo") && !strcmp(c.title, "家族の予定"));
  }
}

static void testLayoutHelpers() {
  char s[16];
  formatClock(s, sizeof(s), 17 * 3600 + 30 * 60, false);
  CHECK(!strcmp(s, "5:30 pm"));
  formatClock(s, sizeof(s), 0, false);
  CHECK(!strcmp(s, "12 am"));
  formatClock(s, sizeof(s), 9 * 3600 + 5 * 60, true);
  CHECK(!strcmp(s, "9:05"));
  formatClock(s, sizeof(s), 17 * 3600 + 30 * 60, false, true);
  CHECK(!strcmp(s, "午後5:30"));
  formatClock(s, sizeof(s), 0, false, true);
  CHECK(!strcmp(s, "午前0:00"));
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

static void testJapaneseText() {
  static Canvas c, expected;
  c.clear();
  // The first ink rows of 日 and 月 differ in the source bitmap. The
  // glyphs must also work as white text in a dark all-day bar or title.
  CHECK_EQ(c.text(FONT_BODY, 0, 24, "日月"), 32);
  const uint8_t* ink = c.buf + (24 - 14 + 1) * (Canvas::W / 8);
  CHECK_EQ(ink[0], 0xf0);
  CHECK_EQ(ink[1], 0x07);
  CHECK_EQ(ink[2], 0xf8);
  CHECK_EQ(ink[3], 0x07);
  c.clear(BLACK);
  CHECK_EQ(c.text(FONT_BODY_BOLD, 0, 24, "日", WHITE), 16);
  CHECK_EQ(c.text(FONT_TITLE, 16, 24, "月", WHITE), 16);
  CHECK(ink[0] == 0x0f && ink[1] == 0xf8 && ink[2] == 0x07 && ink[3] == 0xf8);
  CHECK_EQ(Canvas::textWidth(FONT_BODY, "ABC"), 41);  // unchanged Geist advances
  CHECK_EQ(Canvas::textWidth(FONT_BODY, "Ａ０　家族の予定。"), 9 * 16);
  CHECK_EQ(Canvas::textWidth(FONT_BODY, "ﾊﾟﾝ"), 3 * 8);
  CHECK_EQ(Canvas::textWidth(FONT_BODY, "髙﨑・ピアノ"), 6 * 16);
  c.clear();
  expected.clear();
  CHECK_EQ(c.text(FONT_BODY, 0, 24, "は\u309aか\u3099"), 32);
  expected.text(FONT_BODY, 0, 24, "ぱが");
  CHECK(!memcmp(c.buf, expected.buf, Canvas::BYTES));

  // Truncation must leave a whole kana (including its combining mark)
  // and exactly as much space as the Geist ellipsis needs.
  c.clear();
  expected.clear();
  const int limit = 16 + Canvas::textWidth(FONT_BODY, "…");
  CHECK_EQ(c.textFit(FONT_BODY, 0, 24, limit, "は\u309aん屋さん"), limit);
  expected.text(FONT_BODY, 0, 24, "ぱ…");
  CHECK(!memcmp(c.buf, expected.buf, Canvas::BYTES));
  CHECK_EQ(c.textFit(FONT_BODY, 0, 60, 4, "東京"), 0);
  CHECK(!memcmp(c.buf, expected.buf, Canvas::BYTES));
  c.clear();
  expected.clear();
  CHECK_EQ(c.text(FONT_BODY, 0, 24, "😀"), 11);
  expected.text(FONT_BODY, 0, 24, "?");
  CHECK(!memcmp(c.buf, expected.buf, Canvas::BYTES));
  c.clear();
  expected.clear();
  CHECK_EQ(c.paragraph(FONT_BODY, 0, 24, 32, "予定確認"), 24 + 2 * FONT_BODY.lineHeight);
  expected.text(FONT_BODY, 0, 24, "予定");
  expected.text(FONT_BODY, 0, 24 + FONT_BODY.lineHeight, "確認");
  CHECK(!memcmp(c.buf, expected.buf, Canvas::BYTES));
}

static bool sameArea(const Canvas& a, const Canvas& b, int x, int y, int width, int height) {
  for (int yy = y; yy < y + height; yy++)
    for (int xx = x; xx < x + width; xx++)
      if (a.get(xx, yy) != b.get(xx, yy)) return false;
  return true;
}

static void testJapaneseAgenda() {
  static Canvas actual, expected;
  View v;
  resolveTimeZone("Asia/Tokyo", &v.zone);
  v.today = daysFromCivil(2027, 1, 11);  // Monday
  v.now = v.updated = utc(2027, 1, 10, 22, 30);
  v.nextUpdate = v.now + 1800;
  v.japanese = true;
  v.clock24 = true;
  v.title = "日月";
  v.warning = "Offline";
  renderCalendar(actual, v);

  expected.clear();
  expected.fillRect(0, 0, Canvas::W, 64, BLACK);
  expected.textRight(FONT_SMALL, 776, 38, "最終更新 7:30", WHITE);
  CHECK(sameArea(actual, expected, 500, 0, 300, 64));
  const int dateX = 36 + Canvas::textWidth(FONT_BIG, "11");
  expected.text(FONT_HEAD, dateX, 106, "月曜日");
  expected.text(FONT_BODY, dateX, 134, "2027年1月");
  CHECK(sameArea(actual, expected, dateX, 80, 220, 70));
  expected.text(FONT_HEAD, 452, 102, "1月12日（火）");
  CHECK(sameArea(actual, expected, 452, 76, 324, 32));
  expected.text(FONT_BODY, 24, 192, "このあとの予定はありません");
  CHECK(sameArea(actual, expected, 24, 166, 382, 34));
  expected.text(FONT_BODY, 452, 134, "予定なし");
  CHECK(sameArea(actual, expected, 452, 112, 324, 28));
  expected.text(FONT_SMALL, 24, 472, "ボタンを押して更新　次回 8:00");
  expected.textRight(FONT_SMALL, 776, 472, "Offline");
  CHECK(sameArea(actual, expected, 0, 450, 800, 30));

  // The wall title is exactly twice the size of the original JP bitmap.
  expected.clear();
  expected.text(FONT_TITLE, 0, 14, "日月");
  bool doubled = true;
  for (int y = 0; y < 32; y++)
    for (int x = 0; x < 64; x++)
      if (actual.get(24 + x, 16 + y) == expected.get(x / 2, y / 2)) doubled = false;  // inverted title bar
  CHECK(doubled);

  // Only JP bitmaps grow. A mixed title must still leave room for the
  // original Geist ellipsis, and halfwidth kana must stay halfwidth.
  const int latin = Canvas::textWidth(FONT_TITLE, "A");
  const int limit = latin + 32 + Canvas::textWidth(FONT_TITLE, "…");
  CHECK_EQ(Canvas::textWidth(FONT_TITLE, "A日ﾊ", true), latin + 32 + 16);
  actual.clear(BLACK);
  expected.clear(BLACK);
  CHECK_EQ(actual.textFit(FONT_TITLE, 24, 44, limit, "A日月火", WHITE, true), limit);
  expected.text(FONT_TITLE, 24, 44, "A", WHITE);
  expected.textFit(FONT_TITLE, 24 + latin, 44, 32, "日", WHITE, true);
  expected.text(FONT_TITLE, 24 + latin + 32, 44, "…", WHITE);
  CHECK(!memcmp(actual.buf, expected.buf, Canvas::BYTES));

  // A continued event, private placeholder, extra count and warning all fit.
  Event events[9]{};
  for (Event& e : events) {
    e.startDay = v.today - 1;
    e.endDay = v.today + 2;
    e.start = v.now - 86400;
    e.end = v.now + 86400;
    strcpy(e.title, "Busy");
  }
  v.events = events;
  v.count = 9;
  v.days = 7;
  v.clock24 = false;
  v.nextUpdate = 0;
  renderCalendar(actual, v);
  expected.clear();
  expected.text(FONT_BODY_BOLD, 24, 192, "前日から");
  expected.text(FONT_BODY, 134, 192, "Busy");
  CHECK(sameArea(actual, expected, 24, 166, 382, 34));
  expected.text(FONT_BODY, 24, 430, "ほか2件");
  CHECK(sameArea(actual, expected, 24, 409, 382, 37));
  expected.text(FONT_BODY, 452, 130, "予定9件");
  CHECK(sameArea(actual, expected, 452, 108, 324, 30));
  expected.text(FONT_SMALL, 24, 472, "ボタンを押して更新");
  expected.textRight(FONT_SMALL, 776, 472, "Offline");
  CHECK(sameArea(actual, expected, 0, 450, 800, 30));
  expected.fillRect(0, 0, Canvas::W, 64, BLACK);
  expected.textRight(FONT_SMALL, 776, 38, "最終更新 午前7:30", WHITE);
  CHECK(sameArea(actual, expected, 500, 0, 300, 64));

  // Stress both gutters with a title and diagnostic wider than their areas.
  v.title = "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM家族の";
  v.battery = 100;
  v.nextUpdate = v.now + 1800;
  v.warning = "No new calendar data is available. Check your connection and try to update the display again.";
  renderCalendar(actual, v);
  v.title = "";
  renderCalendar(expected, v);
  const int updateX = 776 - Canvas::textWidth(FONT_SMALL, "100%") - 54 -
                      Canvas::textWidth(FONT_SMALL, "最終更新 午前7:30");
  CHECK(sameArea(actual, expected, updateX - 16, 0, 800 - updateX + 16, 64));
  expected.clear();
  CHECK(!sameArea(actual, expected, 24, 450, 184, 30));
  CHECK(sameArea(actual, expected, 208, 450, 16, 30));
  CHECK(!sameArea(actual, expected, 224, 450, 552, 30));
}

static void testWeekFooter() {
  static Canvas calendar, reference;
  View v;
  resolveTimeZone("Asia/Tokyo", &v.zone);
  v.today = daysFromCivil(2027, 1, 11);
  v.title = "家族の予定";
  v.clock24 = true;
  v.warning = "Offline";
  v.days = 4;
  renderCalendar(reference, v);
  v.days = 7;
  renderCalendar(calendar, v);
  const size_t footer = 448 * (Canvas::W / 8);
  CHECK(!memcmp(calendar.buf + footer, reference.buf + footer, Canvas::BYTES - footer));
  Event e{};
  e.allDay = true;
  e.startDay = v.today + 6;
  e.endDay = e.startDay + 1;
  strcpy(e.title, "家族でお出かけ");
  v.events = &e;
  v.count = 1;
  renderCalendar(calendar, v);
  CHECK(!calendar.get(452, 430));  // last all-day bar remains above the footer
  CHECK(!memcmp(calendar.buf + footer, reference.buf + footer, Canvas::BYTES - footer));
}

int main() {
  testCivil();
  testZones();
  testBasics();
  testRecurrence();
  testDstAcrossSeasons();
  testTokyoNewYear();
  testIndependentCalendars();
  testClassPrivacy();
  testPrivateSeries();
  testPrivateSeriesLimit();
  testOverrideLimit();
  testRepeatRules();
  testCapacityAndZones();
  testConfig();
  testLanguageSetting();
  testLayoutHelpers();
  testJapaneseText();
  testJapaneseAgenda();
  testWeekFooter();
  printf("%d checks, %d failed\n", checks, failures);
  return failures ? 1 : 0;
}
