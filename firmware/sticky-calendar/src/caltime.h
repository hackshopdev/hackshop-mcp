// Sticky Calendar - MIT licence, see LICENSE.
// Dates, times and time zones without the C library's global TZ state, so
// the same code runs on the ESP32 and in the host tests.
#pragma once
#include <stdint.h>

typedef int64_t Instant;  // seconds since 1970-01-01T00:00:00Z

// Days since 1970-01-01 for a proleptic Gregorian date (H. Hinnant's algorithm).
int64_t daysFromCivil(int y, int m, int d);
void civilFromDays(int64_t days, int* y, int* m, int* d);
int weekday(int64_t days);  // 0 = Sunday
int daysInMonth(int y, int m);
int64_t floorDiv(int64_t a, int64_t b);

// A POSIX TZ string such as "PST8PDT,M3.2.0,M11.1.0" or "JST-9".
struct TimeZone {
  int32_t stdOffset = 0;  // seconds east of UTC
  int32_t dstOffset = 0;
  bool hasDst = false;
  struct Rule {
    int month = 0, week = 0, wday = 0;  // Mm.w.d
    int32_t time = 7200;                // seconds after local midnight
  } start, end;
};

bool parsePosixTz(const char* posix, TimeZone* out);
// Looks up an IANA name ("America/Chicago") or a Windows name ("Central
// Standard Time") in a short built-in table. Returns nullptr when unknown.
const char* posixForZoneName(const char* name);
// Accepts an IANA name, a Windows name or a POSIX string.
bool resolveTimeZone(const char* name, TimeZone* out);

int32_t utcOffsetAt(const TimeZone& tz, Instant utc);
// Local wall-clock seconds since 1970-01-01 00:00 local -> UTC instant.
Instant localToUtc(const TimeZone& tz, int64_t localSeconds);
inline int64_t utcToLocal(const TimeZone& tz, Instant utc) { return utc + utcOffsetAt(tz, utc); }
