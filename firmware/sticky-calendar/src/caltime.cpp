// Sticky Calendar - MIT licence, see LICENSE.
#include "caltime.h"

#include <ctype.h>
#include <stdlib.h>
#include <string.h>

int64_t floorDiv(int64_t a, int64_t b) { return a / b - ((a % b != 0) && ((a < 0) != (b < 0))); }

int64_t daysFromCivil(int y, int m, int d) {
  y -= m <= 2;
  const int64_t era = floorDiv(y, 400);
  const int64_t yoe = y - era * 400;
  const int64_t doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
  const int64_t doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
  return era * 146097 + doe - 719468;
}

void civilFromDays(int64_t z, int* y, int* m, int* d) {
  z += 719468;
  const int64_t era = floorDiv(z, 146097);
  const int64_t doe = z - era * 146097;
  const int64_t yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
  const int64_t doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
  const int64_t mp = (5 * doy + 2) / 153;
  *d = (int)(doy - (153 * mp + 2) / 5 + 1);
  *m = (int)(mp < 10 ? mp + 3 : mp - 9);
  *y = (int)(yoe + era * 400 + (*m <= 2));
}

int weekday(int64_t days) { return (int)((days % 7 + 11) % 7); }  // 1970-01-01 was a Thursday

int daysInMonth(int y, int m) {
  static const int n[] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
  if (m == 2) return (y % 4 == 0 && (y % 100 != 0 || y % 400 == 0)) ? 29 : 28;
  return n[(m - 1) % 12];
}

// --- POSIX TZ -----------------------------------------------------------

static bool parseName(const char** p) {
  const char* s = *p;
  if (*s == '<') {
    while (*s && *s != '>') s++;
    if (*s != '>') return false;
    *p = s + 1;
    return true;
  }
  int n = 0;
  while (isalpha((unsigned char)*s)) { s++; n++; }
  *p = s;
  return n >= 3;
}

// "[+-]hh[:mm[:ss]]" -> seconds. POSIX counts west as positive.
static bool parseOffset(const char** p, int32_t* out) {
  const char* s = *p;
  int sign = 1;
  if (*s == '+' || *s == '-') { if (*s == '-') sign = -1; s++; }
  if (!isdigit((unsigned char)*s)) return false;
  int32_t parts[3] = {0, 0, 0};
  for (int i = 0; i < 3; i++) {
    parts[i] = (int32_t)strtol(s, (char**)&s, 10);
    if (*s != ':' || i == 2) break;
    s++;
  }
  *out = sign * (parts[0] * 3600 + parts[1] * 60 + parts[2]);
  *p = s;
  return true;
}

static bool parseRule(const char** p, TimeZone::Rule* r) {
  const char* s = *p;
  if (*s != 'M') return false;  // only the Mm.w.d form; Jn and n are rare
  s++;
  r->month = (int)strtol(s, (char**)&s, 10);
  if (*s++ != '.') return false;
  r->week = (int)strtol(s, (char**)&s, 10);
  if (*s++ != '.') return false;
  r->wday = (int)strtol(s, (char**)&s, 10);
  r->time = 7200;
  if (*s == '/') {
    s++;
    if (!parseOffset(&s, &r->time)) return false;
  }
  *p = s;
  return r->month >= 1 && r->month <= 12 && r->week >= 1 && r->week <= 5 && r->wday >= 0 && r->wday <= 6;
}

bool parsePosixTz(const char* s, TimeZone* tz) {
  TimeZone z;
  int32_t west;
  if (!parseName(&s) || !parseOffset(&s, &west)) return false;
  z.stdOffset = -west;
  z.dstOffset = z.stdOffset + 3600;
  if (*s) {
    if (!parseName(&s)) return false;
    if (*s && *s != ',') {
      if (!parseOffset(&s, &west)) return false;
      z.dstOffset = -west;
    }
    if (*s++ != ',' || !parseRule(&s, &z.start) || *s++ != ',' || !parseRule(&s, &z.end)) return false;
    z.hasDst = true;
  }
  *tz = z;
  return true;
}

// Local midnight (in days) of the rule's day in a given year.
static int64_t ruleDay(const TimeZone::Rule& r, int year) {
  const int64_t first = daysFromCivil(year, r.month, 1);
  int64_t day = first + (r.wday - weekday(first) + 7) % 7 + (r.week - 1) * 7;
  while (day >= first + daysInMonth(year, r.month)) day -= 7;
  return day;
}

int32_t utcOffsetAt(const TimeZone& tz, Instant utc) {
  if (!tz.hasDst) return tz.stdOffset;
  int y, m, d;
  civilFromDays(floorDiv(utc + tz.stdOffset, 86400), &y, &m, &d);
  // The start rule is in standard time, the end rule in daylight time.
  const Instant start = ruleDay(tz.start, y) * 86400 + tz.start.time - tz.stdOffset;
  const Instant end = ruleDay(tz.end, y) * 86400 + tz.end.time - tz.dstOffset;
  const bool dst = start < end ? (utc >= start && utc < end) : (utc < end || utc >= start);
  return dst ? tz.dstOffset : tz.stdOffset;
}

Instant localToUtc(const TimeZone& tz, int64_t local) {
  const Instant asStd = local - tz.stdOffset;
  if (utcOffsetAt(tz, asStd) == tz.stdOffset) return asStd;
  return local - tz.dstOffset;
}

// --- Zone names ----------------------------------------------------------

struct ZoneEntry {
  const char* name;
  const char* posix;
};

// The zones families ask for most. Add a line for yours, or put the POSIX
// string straight into config.txt. Windows names come from Outlook feeds.
static const ZoneEntry ZONES[] = {
    {"America/New_York", "EST5EDT,M3.2.0,M11.1.0"},
    {"America/Detroit", "EST5EDT,M3.2.0,M11.1.0"},
    {"America/Toronto", "EST5EDT,M3.2.0,M11.1.0"},
    {"America/Chicago", "CST6CDT,M3.2.0,M11.1.0"},
    {"America/Winnipeg", "CST6CDT,M3.2.0,M11.1.0"},
    {"America/Mexico_City", "CST6"},
    {"America/Denver", "MST7MDT,M3.2.0,M11.1.0"},
    {"America/Edmonton", "MST7MDT,M3.2.0,M11.1.0"},
    {"America/Phoenix", "MST7"},
    {"America/Los_Angeles", "PST8PDT,M3.2.0,M11.1.0"},
    {"America/Vancouver", "PST8PDT,M3.2.0,M11.1.0"},
    {"America/Anchorage", "AKST9AKDT,M3.2.0,M11.1.0"},
    {"Pacific/Honolulu", "HST10"},
    {"America/Halifax", "AST4ADT,M3.2.0,M11.1.0"},
    {"America/Sao_Paulo", "<-03>3"},
    {"Europe/London", "GMT0BST,M3.5.0/1,M10.5.0"},
    {"Europe/Dublin", "IST-1GMT0,M10.5.0,M3.5.0/1"},
    {"Europe/Lisbon", "WET0WEST,M3.5.0/1,M10.5.0"},
    {"Europe/Paris", "CET-1CEST,M3.5.0,M10.5.0/3"},
    {"Europe/Berlin", "CET-1CEST,M3.5.0,M10.5.0/3"},
    {"Europe/Madrid", "CET-1CEST,M3.5.0,M10.5.0/3"},
    {"Europe/Rome", "CET-1CEST,M3.5.0,M10.5.0/3"},
    {"Europe/Amsterdam", "CET-1CEST,M3.5.0,M10.5.0/3"},
    {"Europe/Stockholm", "CET-1CEST,M3.5.0,M10.5.0/3"},
    {"Europe/Warsaw", "CET-1CEST,M3.5.0,M10.5.0/3"},
    {"Europe/Athens", "EET-2EEST,M3.5.0/3,M10.5.0/4"},
    {"Europe/Helsinki", "EET-2EEST,M3.5.0/3,M10.5.0/4"},
    {"Europe/Istanbul", "<+03>-3"},
    {"Asia/Dubai", "<+04>-4"},
    {"Asia/Kolkata", "IST-5:30"},
    {"Asia/Singapore", "<+08>-8"},
    {"Asia/Shanghai", "CST-8"},
    {"Asia/Hong_Kong", "HKT-8"},
    {"Asia/Taipei", "CST-8"},
    {"Asia/Seoul", "KST-9"},
    {"Asia/Tokyo", "JST-9"},
    {"Australia/Perth", "AWST-8"},
    {"Australia/Brisbane", "AEST-10"},
    {"Australia/Sydney", "AEST-10AEDT,M10.1.0,M4.1.0/3"},
    {"Australia/Melbourne", "AEST-10AEDT,M10.1.0,M4.1.0/3"},
    {"Pacific/Auckland", "NZST-12NZDT,M9.5.0,M4.1.0/3"},
    {"UTC", "UTC0"},
    {"Etc/UTC", "UTC0"},
    {"Eastern Standard Time", "EST5EDT,M3.2.0,M11.1.0"},
    {"Central Standard Time", "CST6CDT,M3.2.0,M11.1.0"},
    {"Mountain Standard Time", "MST7MDT,M3.2.0,M11.1.0"},
    {"Pacific Standard Time", "PST8PDT,M3.2.0,M11.1.0"},
    {"GMT Standard Time", "GMT0BST,M3.5.0/1,M10.5.0"},
    {"W. Europe Standard Time", "CET-1CEST,M3.5.0,M10.5.0/3"},
    {"Tokyo Standard Time", "JST-9"},
    {"AUS Eastern Standard Time", "AEST-10AEDT,M10.1.0,M4.1.0/3"},
};

const char* posixForZoneName(const char* name) {
  for (const ZoneEntry& z : ZONES)
    if (strcmp(z.name, name) == 0) return z.posix;
  return nullptr;
}

bool resolveTimeZone(const char* name, TimeZone* out) {
  if (!name || !*name) return false;
  const char* posix = posixForZoneName(name);
  return parsePosixTz(posix ? posix : name, out);
}
