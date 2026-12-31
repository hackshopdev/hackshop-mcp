// Sticky Calendar - MIT licence, see LICENSE.
#include "ics.h"

#include <ctype.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

// --- Small helpers ----------------------------------------------------------

uint32_t hashString(const char* s) {  // FNV-1a
  uint32_t h = 2166136261u;
  while (*s) h = (h ^ (uint8_t)*s++) * 16777619u;
  return h;
}

void unescapeText(char* s) {
  char* w = s;
  for (const char* r = s; *r; r++) {
    if (*r == '\\' && r[1]) {
      r++;
      *w++ = (*r == 'n' || *r == 'N') ? ' ' : *r;
    } else {
      *w++ = *r;
    }
  }
  *w = 0;
}

static void copyString(char* dst, size_t cap, const char* src) {
  size_t n = strlen(src);
  if (n >= cap) {
    n = cap - 1;
    while (n > 0 && ((uint8_t)src[n] & 0xC0) == 0x80) n--;  // don't split a UTF-8 sequence
  }
  memcpy(dst, src, n);
  dst[n] = 0;
}

template <size_t N>
static void maskTitle(char (&title)[N]) {
  memset(title, 0, N);
  copyString(title, N, "Busy");
}

static int digits(const char* s, int n) {
  int v = 0;
  for (int i = 0; i < n; i++) {
    if (!isdigit((unsigned char)s[i])) return -1;
    v = v * 10 + (s[i] - '0');
  }
  return v;
}

// "YYYYMMDD" or "YYYYMMDDTHHMMSS[Z]".
struct DateTime {
  int64_t day = 0;
  int32_t seconds = 0;
  bool isDate = true;
  bool utc = false;
};

static bool parseDateTime(const char* s, DateTime* dt) {
  // EXDATE values can be followed by a comma or our internal record separator.
  // Validate the token before fixed-position reads or normalising to a day.
  const size_t len = strcspn(s, ",\x1e");
  if (len != 8 && len != 15 && len != 16) return false;
  const int y = digits(s, 4), m = digits(s + 4, 2), d = digits(s + 6, 2);
  if (y < 0 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return false;
  dt->day = daysFromCivil(y, m, d);
  dt->isDate = len == 8;
  dt->utc = false;
  dt->seconds = 0;
  if (!dt->isDate) {
    if (s[8] != 'T' && s[8] != 't') return false;
    if (len == 16 && s[15] != 'Z' && s[15] != 'z') return false;
    const int hh = digits(s + 9, 2), mm = digits(s + 11, 2), ss = digits(s + 13, 2);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 60) return false;
    dt->seconds = hh * 3600 + mm * 60 + ss;
    dt->utc = len == 16;
  }
  return true;
}

// "P1D", "PT1H30M", "P1W", "-PT15M" -> seconds.
static bool parseDuration(const char* s, int64_t* out) {
  int sign = 1;
  if (*s == '+' || *s == '-') sign = *s++ == '-' ? -1 : 1;
  if (*s++ != 'P') return false;
  int64_t total = 0;
  while (*s) {
    if (*s == 'T') { s++; continue; }
    char* end;
    const long n = strtol(s, &end, 10);
    if (end == s) return false;
    switch (*end) {
      case 'W': total += n * 604800LL; break;
      case 'D': total += n * 86400LL; break;
      case 'H': total += n * 3600LL; break;
      case 'M': total += n * 60LL; break;
      case 'S': total += n; break;
      default: return false;
    }
    s = end + 1;
  }
  *out = sign * total;
  return true;
}

// --- Per-event scratch ----------------------------------------------------

struct Rule {
  int freq = 0;  // 0 none, 1 daily, 2 weekly, 3 monthly, 4 yearly
  int interval = 1;
  int count = -1;
  bool hasUntil = false;
  DateTime until;
  int byDay[14], byDayOrd[14], nByDay = 0;
  int byMonthDay[31], nByMonthDay = 0;
  int byMonth[12], nByMonth = 0;
  int wkst = 1;  // Monday
  bool unsupported = false;
};

struct Stamp {
  char value[24] = "";
  char tzid[48] = "";
  bool present = false;
};

struct IcsParser::Pending {
  char summary[80];
  uint32_t uid;
  Stamp start, end, recurrenceId;
  char duration[24];
  char rrule[256];
  char exdates[640];  // "tzid\x1fvalue,value\x1e" per EXDATE line
  bool cancelled, hasUid, privateTitle;
  void reset() { *this = Pending(); }
};

static bool parseWeekday(const char* s, int* wday) {
  static const char* names[] = {"SU", "MO", "TU", "WE", "TH", "FR", "SA"};
  for (int i = 0; i < 7; i++)
    if (s[0] == names[i][0] && s[1] == names[i][1]) { *wday = i; return true; }
  return false;
}

static void parseRule(const char* text, Rule* r) {
  char buf[256];
  copyString(buf, sizeof(buf), text);
  // RRULE keywords and weekday tokens are case-insensitive. Fold the local
  // copy only: the rest of the feed can contain case-sensitive IDs and UTF-8.
  for (char* p = buf; *p; p++) *p = (char)toupper((unsigned char)*p);
  for (char* part = strtok(buf, ";"); part; part = strtok(nullptr, ";")) {
    char* eq = strchr(part, '=');
    if (!eq) continue;
    *eq = 0;
    const char* key = part;
    char* val = eq + 1;
    if (!strcmp(key, "FREQ")) {
      if (!strcmp(val, "DAILY")) r->freq = 1;
      else if (!strcmp(val, "WEEKLY")) r->freq = 2;
      else if (!strcmp(val, "MONTHLY")) r->freq = 3;
      else if (!strcmp(val, "YEARLY")) r->freq = 4;
      else r->unsupported = true;
    } else if (!strcmp(key, "INTERVAL")) {
      r->interval = atoi(val) > 0 ? atoi(val) : 1;
    } else if (!strcmp(key, "COUNT")) {
      r->count = atoi(val);
    } else if (!strcmp(key, "UNTIL")) {
      r->hasUntil = parseDateTime(val, &r->until);
    } else if (!strcmp(key, "WKST")) {
      parseWeekday(val, &r->wkst);
    } else if (!strcmp(key, "BYDAY") || !strcmp(key, "BYMONTHDAY") || !strcmp(key, "BYMONTH")) {
      char* save = nullptr;
      for (char* item = strtok_r(val, ",", &save); item; item = strtok_r(nullptr, ",", &save)) {
        if (!strcmp(key, "BYDAY")) {
          char* end;
          const long ord = strtol(item, &end, 10);
          int wday;
          if (r->nByDay < 14 && parseWeekday(end, &wday)) {
            r->byDay[r->nByDay] = wday;
            r->byDayOrd[r->nByDay++] = (int)ord;
          }
        } else if (!strcmp(key, "BYMONTHDAY")) {
          if (r->nByMonthDay < 31) r->byMonthDay[r->nByMonthDay++] = atoi(item);
        } else if (r->nByMonth < 12) {
          r->byMonth[r->nByMonth++] = atoi(item);
        }
      }
    } else {
      r->unsupported = true;  // BYSETPOS, BYWEEKNO, BYYEARDAY, BYHOUR...
    }
  }
}

// --- Parser -------------------------------------------------------------------

IcsParser::IcsParser(const TimeZone& display, int64_t firstDay, int days, Event* out, int capacity)
    : _display(display), _firstDay(firstDay), _days(days), _out(out), _capacity(capacity) {
  _windowStart = localToUtc(display, firstDay * 86400);
  _windowEnd = localToUtc(display, (firstDay + days) * 86400);
  _ev = new Pending();
  _ev->reset();
}

IcsParser::~IcsParser() { delete _ev; }

void IcsParser::beginCalendar(uint8_t index) {
  endCalendar();
  _calendar = index;
  _feedSawCalendar = false;
  _hasCalendarZone = false;
  _inEvent = false;
  _nested = 0;
}

void IcsParser::feed(const char* data, size_t len) {
  for (size_t i = 0; i < len; i++) {
    const char c = data[i];
    if (c == '\n' && _skipLF) { _skipLF = false; continue; }
    _skipLF = c == '\r';
    if (c == '\r' || c == '\n') {
      endOfPhysicalLine();
    } else if (_physLen < sizeof(_phys) - 1) {
      _phys[_physLen++] = c;
    }
  }
}

void IcsParser::endOfPhysicalLine() {
  _phys[_physLen] = 0;
  if (_physLen > 0 && (_phys[0] == ' ' || _phys[0] == '\t')) {
    // A folded continuation of the previous line.
    const size_t add = _physLen - 1;
    const size_t room = sizeof(_line) - 1 - _lineLen;
    const size_t n = add < room ? add : room;
    memcpy(_line + _lineLen, _phys + 1, n);
    _lineLen += n;
    _line[_lineLen] = 0;
  } else {
    if (_havePending) handleLine(_line);
    memcpy(_line, _phys, _physLen + 1);
    _lineLen = _physLen;
    _havePending = _physLen > 0;
  }
  _physLen = 0;
}

bool IcsParser::privateMaster(uint32_t uid) const {
  if (_maskAllOverrides) return true;
  for (int i = 0; i < _privateCount; i++)
    if (_privateMasters[i] == uid) return true;
  return false;
}

void IcsParser::endCalendar() {
  if (_physLen) endOfPhysicalLine();
  if (_havePending) handleLine(_line);
  _havePending = false;
  _lineLen = 0;

  // Apply exceptions after the whole feed: a cancellation can come before
  // its master. Independent feeds can share UIDs and the same start time.
  if (!_overrideCount && !_privateCount) return;
  int w = 0;
  for (int i = 0; i < _count; i++) {
    Event& ev = _out[i];
    if (ev.calendar == _calendar && ev.isOverride && privateMaster(ev.uid)) maskTitle(ev.title);
    bool replaced = false;
    if (ev.calendar == _calendar && ev.fromRule) {
      for (int j = 0; j < _overrideCount; j++) {
        if (_overrides[j].uid == ev.uid && _overrides[j].key == ev.recurrenceKey) {
          replaced = true;
          break;
        }
      }
    }
    if (!replaced) {
      if (w != i) _out[w] = ev;
      w++;
    }
  }
  _count = w;
  _overrideCount = 0;  // reuse the fixed buffer for the next feed
  _privateCount = 0;
  _maskAllOverrides = false;
}

bool IcsParser::zoneFor(const char* tzid, TimeZone* out) {
  if (tzid && *tzid && resolveTimeZone(tzid, out)) return true;
  // Unknown or missing TZID: the calendar's own zone, then the display's.
  *out = _hasCalendarZone ? _calendarZone : _display;
  return true;
}

// Splits "NAME;P=V;TZID=X:value" in place.
static void splitLine(char* line, char** name, char** params, char** value) {
  *name = line;
  *params = nullptr;
  *value = nullptr;
  bool quoted = false;
  for (char* p = line; *p; p++) {
    if (*p == '"') quoted = !quoted;
    if (quoted) continue;
    if (*p == ';' && !*params) { *p = 0; *params = p + 1; }
    else if (*p == ':') { *p = 0; *value = p + 1; return; }
  }
}

static void paramValue(const char* params, const char* key, char* out, size_t cap) {
  out[0] = 0;
  if (!params) return;
  const size_t keyLen = strlen(key);
  for (const char* p = params; *p;) {
    if (!strncasecmp(p, key, keyLen) && p[keyLen] == '=') {
      p += keyLen + 1;
      const bool quoted = *p == '"';
      if (quoted) p++;
      size_t n = 0;
      while (p[n] && (quoted ? p[n] != '"' : p[n] != ';') && n < cap - 1) n++;
      memcpy(out, p, n);
      out[n] = 0;
      return;
    }
    const char* next = strchr(p, ';');
    if (!next) return;
    p = next + 1;
  }
}

static void readStamp(Stamp* s, const char* params, const char* value) {
  copyString(s->value, sizeof(s->value), value);
  paramValue(params, "TZID", s->tzid, sizeof(s->tzid));
  s->present = true;
}

void IcsParser::handleLine(char* line) {
  char *name, *params, *value;
  splitLine(line, &name, &params, &value);
  if (!value) return;
  for (char* p = name; *p; p++) *p = (char)toupper((unsigned char)*p);

  if (!strcmp(name, "BEGIN")) {
    if (!strcmp(value, "VCALENDAR")) _stats.sawCalendar = _feedSawCalendar = true;
    if (_inEvent) _nested++;
    else if (!strcmp(value, "VEVENT")) { _inEvent = true; _nested = 0; _ev->reset(); }
    return;
  }
  if (!strcmp(name, "END")) {
    if (_inEvent && _nested > 0) _nested--;
    else if (_inEvent && !strcmp(value, "VEVENT")) { _inEvent = false; handleEventEnd(); }
    return;
  }
  if (!_inEvent) {
    if (!strcmp(name, "X-WR-TIMEZONE")) _hasCalendarZone = resolveTimeZone(value, &_calendarZone);
    return;
  }
  if (_nested > 0) return;  // properties of a VALARM

  Pending& e = *_ev;
  if (!strcmp(name, "CLASS")) {
    value += strspn(value, " \t");
    size_t n = strlen(value);
    while (n && (value[n - 1] == ' ' || value[n - 1] == '\t')) value[--n] = 0;
    if (!strcasecmp(value, "PRIVATE") || !strcasecmp(value, "CONFIDENTIAL")) {
      e.privateTitle = true;
      maskTitle(e.summary);
    }
  } else if (!strcmp(name, "SUMMARY") && !e.privateTitle) {
    copyString(e.summary, sizeof(e.summary), value);
    unescapeText(e.summary);
  } else if (!strcmp(name, "UID")) {
    e.uid = hashString(value);
    e.hasUid = value[0] != 0;
  } else if (!strcmp(name, "DTSTART")) {
    readStamp(&e.start, params, value);
  } else if (!strcmp(name, "DTEND")) {
    readStamp(&e.end, params, value);
  } else if (!strcmp(name, "DURATION")) {
    copyString(e.duration, sizeof(e.duration), value);
  } else if (!strcmp(name, "RRULE")) {
    copyString(e.rrule, sizeof(e.rrule), value);
  } else if (!strcmp(name, "RECURRENCE-ID")) {
    readStamp(&e.recurrenceId, params, value);
  } else if (!strcmp(name, "STATUS")) {
    e.cancelled = !strcasecmp(value, "CANCELLED");
  } else if (!strcmp(name, "EXDATE")) {
    char tz[48];
    paramValue(params, "TZID", tz, sizeof(tz));
    const size_t used = strlen(e.exdates);
    const size_t need = strlen(tz) + strlen(value) + 2;
    if (used + need < sizeof(e.exdates)) {
      char* w = e.exdates + used;
      strcpy(w, tz);
      w += strlen(tz);
      *w++ = 0x1f;
      strcpy(w, value);
      w += strlen(value);
      *w++ = 0x1e;
      *w = 0;
    }
  }
}

// Converts a DTSTART-style value to a key: UTC seconds for times, day*86400
// for dates. `zone` is used for floating and TZID times.
static Instant stampInstant(const DateTime& dt, const TimeZone& zone) {
  if (dt.isDate) return dt.day * 86400;
  const int64_t local = dt.day * 86400 + dt.seconds;
  return dt.utc ? local : localToUtc(zone, local);
}

void IcsParser::emit(const Pending& p, Instant start, Instant end, int64_t startDay, int64_t endDay, Instant key,
                     bool fromRule, bool allDay) {
  _stats.kept++;
  Event ev{};
  ev.start = start;
  ev.end = end;
  ev.startDay = startDay;
  ev.endDay = endDay;
  ev.allDay = allDay;
  ev.fromRule = fromRule;
  ev.calendar = _calendar;
  ev.isOverride = p.recurrenceId.present;
  ev.uid = p.uid;
  ev.recurrenceKey = key;
  copyString(ev.title, sizeof(ev.title), p.summary[0] ? p.summary : "(No title)");
  int slot = _count;
  if (_count >= _capacity) {
    // Full: keep the earliest events, they are the ones on screen.
    slot = 0;
    for (int i = 1; i < _count; i++)
      if (_out[i].start > _out[slot].start) slot = i;
    _stats.dropped++;
    if (_out[slot].start <= start) return;
  } else {
    _count++;
  }
  _out[slot] = ev;
}

void IcsParser::handleEventEnd() {
  Pending& p = *_ev;
  _stats.vevents++;
  if (p.privateTitle && p.hasUid && !p.recurrenceId.present && !privateMaster(p.uid)) {
    // A private exception alone must not mask its public siblings. If we
    // run out of master slots, conceal every exception in this feed.
    if (_privateCount < MAX_OVERRIDES) _privateMasters[_privateCount++] = p.uid;
    else _maskAllOverrides = true;
  }
  // A cancelled instance can identify the original with RECURRENCE-ID
  // alone. A replacement still needs its own DTSTART.
  if (!p.start.present && !p.cancelled) return;
  if (p.recurrenceId.present) {
    // This VEVENT replaces one instance of a repeating event.
    DateTime stamp;
    if (!p.cancelled && !parseDateTime(p.start.value, &stamp)) return;
    TimeZone z;
    if (p.hasUid && parseDateTime(p.recurrenceId.value, &stamp)) {
      zoneFor(p.recurrenceId.tzid, &z);
      if (_overrideCount < MAX_OVERRIDES) _overrides[_overrideCount++] = {p.uid, stampInstant(stamp, z)};
      else _stats.dropped++;
    }
    p.rrule[0] = 0;  // an override never repeats on its own
  }
  if (p.cancelled) return;
  expand(p);
}

static bool inList(const int* list, int n, int v) {
  for (int i = 0; i < n; i++)
    if (list[i] == v) return true;
  return false;
}

// Dates in one month that match BYMONTHDAY / BYDAY, ascending. Returns count.
static int monthCandidates(const Rule& r, int y, int m, int fallbackDay, int64_t* out) {
  const int dim = daysInMonth(y, m);
  const int64_t first = daysFromCivil(y, m, 1);
  bool hit[32] = {false};
  if (r.nByMonthDay) {
    for (int i = 0; i < r.nByMonthDay; i++) {
      int d = r.byMonthDay[i];
      if (d < 0) d = dim + 1 + d;
      if (d >= 1 && d <= dim) hit[d] = true;
    }
  }
  if (r.nByDay) {
    bool dayHit[32] = {false};
    for (int i = 0; i < r.nByDay; i++) {
      const int wd = r.byDay[i], ord = r.byDayOrd[i];
      const int firstMatch = 1 + (wd - weekday(first) + 7) % 7;
      if (ord == 0) {
        for (int d = firstMatch; d <= dim; d += 7) dayHit[d] = true;
      } else if (ord > 0) {
        const int d = firstMatch + (ord - 1) * 7;
        if (d <= dim) dayHit[d] = true;
      } else {
        int last = firstMatch;
        while (last + 7 <= dim) last += 7;
        const int d = last + (ord + 1) * 7;
        if (d >= 1) dayHit[d] = true;
      }
    }
    for (int d = 1; d <= dim; d++) hit[d] = r.nByMonthDay ? (hit[d] && dayHit[d]) : dayHit[d];
  }
  if (!r.nByMonthDay && !r.nByDay && fallbackDay <= dim) hit[fallbackDay] = true;
  int n = 0;
  for (int d = 1; d <= dim; d++)
    if (hit[d]) out[n++] = first + d - 1;
  return n;
}

void IcsParser::expand(const Pending& p) {
  DateTime start;
  if (!parseDateTime(p.start.value, &start)) return;
  TimeZone zone;  // the zone the event repeats in
  if (start.utc) parsePosixTz("UTC0", &zone);
  else zoneFor(p.start.tzid, &zone);

  // Length of each occurrence.
  int64_t length = start.isDate ? 86400 : 0;
  DateTime end;
  if (p.end.present && parseDateTime(p.end.value, &end)) {
    TimeZone endZone;
    if (end.utc) parsePosixTz("UTC0", &endZone);
    else zoneFor(p.end.tzid, &endZone);
    length = start.isDate ? (end.day - start.day) * 86400 : stampInstant(end, endZone) - stampInstant(start, zone);
  } else if (p.duration[0]) {
    parseDuration(p.duration, &length);
  }
  if (length < 0) length = 0;
  const int64_t lengthDays = (length + 86399) / 86400;

  // Excluded instances.
  Instant ex[48];
  int nEx = 0;
  for (const char* rec = p.exdates; *rec && nEx < 48;) {
    const char* sep = strchr(rec, 0x1f);
    const char* stop = strchr(rec, 0x1e);
    if (!sep || !stop) break;
    char tz[48];
    const size_t tzLen = (size_t)(sep - rec) < sizeof(tz) - 1 ? (size_t)(sep - rec) : sizeof(tz) - 1;
    memcpy(tz, rec, tzLen);
    tz[tzLen] = 0;
    TimeZone exZone;
    zoneFor(tz, &exZone);
    for (const char* v = sep + 1; v < stop && nEx < 48;) {
      DateTime dt;
      if (parseDateTime(v, &dt)) ex[nEx++] = stampInstant(dt, dt.utc ? zone : exZone);
      while (v < stop && *v != ',') v++;
      v++;
    }
    rec = stop + 1;
  }

  const int64_t lastDay = _firstDay + _days;
  auto occurrence = [&](int64_t day, bool fromRule) {
    const Instant key = start.isDate ? day * 86400 : localToUtc(zone, day * 86400 + start.seconds);
    for (int i = 0; i < nEx; i++)
      if (ex[i] == key) return;
    if (start.isDate) {
      const int64_t endDay = day + (lengthDays > 0 ? lengthDays : 1);
      if (day < lastDay && endDay > _firstDay)
        emit(p, localToUtc(_display, day * 86400), localToUtc(_display, endDay * 86400), day, endDay, key, fromRule,
             true);
      return;
    }
    const Instant s = key, e = key + length;
    const bool overlaps = s < _windowEnd && (e > _windowStart || (e == s && s >= _windowStart));
    if (!overlaps) return;
    const int64_t sd = floorDiv(utcToLocal(_display, s), 86400);
    const int64_t ed = e > s ? floorDiv(utcToLocal(_display, e) - 1, 86400) + 1 : sd + 1;
    emit(p, s, e, sd, ed, key, fromRule, false);
  };

  if (!p.rrule[0]) {
    occurrence(start.day, false);
    return;
  }
  Rule r;
  parseRule(p.rrule, &r);
  if (!r.freq || r.unsupported || (r.freq == 4 && !r.nByMonth && r.nByDay)) {
    _stats.unsupportedRules++;
    occurrence(start.day, true);
    return;
  }

  int sy, sm, sd;
  civilFromDays(start.day, &sy, &sm, &sd);
  int64_t untilUtc = 0;
  if (r.hasUntil && !r.until.isDate) untilUtc = stampInstant(r.until, zone);  // UTC, or floating in the event's zone
  // Periods before the window can be skipped when nothing counts them.
  const int64_t margin = lengthDays + 2;
  int64_t firstPeriod = 0;
  if (r.count < 0) {
    const int64_t gapDays = _firstDay - margin - start.day;
    if (gapDays > 0) {
      if (r.freq == 1) firstPeriod = gapDays / r.interval;
      else if (r.freq == 2) firstPeriod = gapDays / 7 / r.interval;
      else if (r.freq == 3) firstPeriod = gapDays / 31 / r.interval;
      else firstPeriod = gapDays / 366 / r.interval;
    }
  }
  int produced = 0;
  const int64_t weekStart = start.day - (weekday(start.day) - r.wkst + 7) % 7;
  for (int64_t k = firstPeriod; k < firstPeriod + 5000; k++) {
    static int64_t cand[12 * 31];  // static: too big for the loop task's stack
    int n = 0;
    if (r.freq == 1) {
      cand[n++] = start.day + k * r.interval;
    } else if (r.freq == 2) {
      const int64_t ws = weekStart + 7 * k * r.interval;
      for (int i = 0; i < 7; i++) {
        const int wd = weekday(ws + i);
        if (r.nByDay ? inList(r.byDay, r.nByDay, wd) : wd == weekday(start.day)) cand[n++] = ws + i;
      }
    } else if (r.freq == 3) {
      const int64_t months = (int64_t)(sm - 1) + k * r.interval;
      n = monthCandidates(r, sy + (int)(months / 12), (int)(months % 12) + 1, sd, cand);
    } else {
      const int y = sy + (int)(k * r.interval);
      if (r.nByMonth) {
        for (int m = 1; m <= 12; m++)
          if (inList(r.byMonth, r.nByMonth, m)) n += monthCandidates(r, y, m, sd, cand + n);
      } else {
        n = monthCandidates(r, y, sm, sd, cand);
      }
    }
    if (n > 0 && cand[0] >= lastDay + 2) break;  // past the window
    for (int i = 0; i < n; i++) {
      const int64_t day = cand[i];
      if (day < start.day) continue;
      if (r.freq != 4 && r.nByMonth) {
        int y, m, d;
        civilFromDays(day, &y, &m, &d);
        if (!inList(r.byMonth, r.nByMonth, m)) continue;
      }
      if (r.freq == 1 && r.nByDay && !inList(r.byDay, r.nByDay, weekday(day))) continue;
      if (r.freq == 1 && r.nByMonthDay) {
        int y, m, d;
        civilFromDays(day, &y, &m, &d);
        const int fromEnd = d - daysInMonth(y, m) - 1;  // -1 is the last day
        if (!inList(r.byMonthDay, r.nByMonthDay, d) && !inList(r.byMonthDay, r.nByMonthDay, fromEnd)) continue;
      }
      if (r.hasUntil) {
        if (r.until.isDate || start.isDate) {
          if (day > r.until.day) goto done;
        } else if (localToUtc(zone, day * 86400 + start.seconds) > untilUtc) {
          goto done;
        }
      }
      if (r.count >= 0 && produced >= r.count) goto done;
      produced++;
      if (day >= lastDay + 2) goto done;
      occurrence(day, true);
    }
  }
done:
  return;
}

void IcsParser::finish() {
  endCalendar();
  // Sort: by first day, all-day first, then start time, then title.
  for (int i = 1; i < _count; i++) {
    Event key = _out[i];
    int j = i - 1;
    auto before = [](const Event& a, const Event& b) {
      if (a.startDay != b.startDay) return a.startDay < b.startDay;
      if (a.allDay != b.allDay) return a.allDay;
      if (a.start != b.start) return a.start < b.start;
      return strcmp(a.title, b.title) < 0;
    };
    while (j >= 0 && before(key, _out[j])) {
      _out[j + 1] = _out[j];
      j--;
    }
    _out[j + 1] = key;
  }
}
