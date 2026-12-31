// Sticky Calendar - MIT licence, see LICENSE.
#include "layout.h"

#include <stdio.h>
#include <string.h>

#include "fonts.h"

static const char* WEEKDAYS[] = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};
static const char* WEEKDAYS_JA[] = {"日", "月", "火", "水", "木", "金", "土"};
static const char* MONTHS[] = {"January", "February", "March",     "April",   "May",      "June",
                               "July",    "August",   "September", "October", "November", "December"};

static const int HEADER = 64, FOOTER_TOP = 448, SPLIT = 430;

void formatClock(char* out, size_t cap, int64_t local, bool clock24, bool japanese) {
  const int64_t s = ((local % 86400) + 86400) % 86400;
  const int h = (int)(s / 3600), m = (int)(s / 60 % 60);
  if (clock24) {
    snprintf(out, cap, "%d:%02d", h, m);
  } else if (japanese) {
    snprintf(out, cap, "%s%d:%02d", h < 12 ? "午前" : "午後", h % 12, m);
  } else {
    const int h12 = h % 12 == 0 ? 12 : h % 12;
    if (m) snprintf(out, cap, "%d:%02d %s", h12, m, h < 12 ? "am" : "pm");
    else snprintf(out, cap, "%d %s", h12, h < 12 ? "am" : "pm");
  }
}

static void header(Canvas& c, const View& v) {
  c.fillRect(0, 0, Canvas::W, HEADER, BLACK);
  char right[64] = "";
  char clock[16];
  if (v.updated) {
    formatClock(clock, sizeof(clock), utcToLocal(v.zone, v.updated), v.clock24, v.japanese);
    snprintf(right, sizeof(right), v.japanese ? "最終更新 %s" : "Updated %s", clock);
  }
  int x = Canvas::W - 24;
  if (v.battery >= 0) {
    char pct[16];
    snprintf(pct, sizeof(pct), "%d%%", v.battery);
    x -= c.textRight(FONT_SMALL, x, 38, pct, WHITE) + 8;
    // A small battery outline, filled to the charge level.
    c.fillRect(x - 30, 25, 28, 16, WHITE);
    c.fillRect(x - 28, 27, 24, 12, BLACK);
    c.fillRect(x - 2, 29, 3, 8, WHITE);
    c.fillRect(x - 27, 28, 22 * v.battery / 100, 10, WHITE);
    x -= 46;
  }
  if (right[0]) x -= c.textRight(FONT_SMALL, x, 38, right, WHITE);
  // Leave a 24px gutter before the update time or battery.
  c.textFit(FONT_TITLE, 24, v.japanese ? 44 : 42, x - 48, v.title, WHITE, true);
}

static void footer(Canvas& c, const View& v, const char* left) {
  c.hline(0, FOOTER_TOP, Canvas::W, BLACK, 2);
  int available = Canvas::W - 48;
  if (v.warning) {
    const int width = c.textWidth(FONT_SMALL, v.warning);
    const int reserved = width < available - 200 ? width : available - 200;
    c.textFit(FONT_SMALL, Canvas::W - 24 - reserved, 472, reserved, v.warning);
    available -= reserved + 16;
  }
  c.textFit(FONT_SMALL, 24, 472, available, left);
}

static void nextUpdateText(char* out, size_t cap, const View& v) {
  char clock[16];
  if (v.nextUpdate) {
    formatClock(clock, sizeof(clock), utcToLocal(v.zone, v.nextUpdate), v.clock24, v.japanese);
    snprintf(out, cap, v.japanese ? "ボタンを押して更新　次回 %s" : "Press any button to refresh \xC2\xB7 next update %s", clock);
  } else {
    snprintf(out, cap, "%s", v.japanese ? "ボタンを押して更新" : "Press any button to refresh");
  }
}

static bool onDay(const Event& e, int64_t day) { return e.startDay <= day && day < e.endDay; }

// One agenda row. Returns nothing; the caller advances y.
static void row(Canvas& c, const View& v, const Event& e, int64_t day, int x, int baseline, int width, int timeWidth) {
  if (e.allDay) {
    c.fillRect(x, baseline - 21, width, 28, BLACK);
    c.textFit(FONT_BODY_BOLD, x + 8, baseline, width - 16, e.title, WHITE);
    return;
  }
  char when[16];
  if (e.startDay < day) snprintf(when, sizeof(when), "%s", v.japanese ? "前日から" : "cont.");
  else formatClock(when, sizeof(when), utcToLocal(v.zone, e.start), v.clock24, v.japanese);
  c.text(FONT_BODY_BOLD, x, baseline, when);
  c.textFit(FONT_BODY, x + timeWidth, baseline, width - timeWidth, e.title);
}

static void dateParts(int64_t day, int* y, int* m, int* d) { civilFromDays(day, y, m, d); }

void renderCalendar(Canvas& c, const View& v) {
  c.clear();
  header(c, v);
  const int timeWidth = v.clock24 ? 72 : 110;

  // Today, on the left.
  int y, m, d;
  dateParts(v.today, &y, &m, &d);
  char num[4];
  snprintf(num, sizeof(num), "%d", d);
  const int numWidth = c.text(FONT_BIG, 20, 142, num);
  char monthYear[24];
  if (v.japanese) {
    char dayName[12];
    snprintf(dayName, sizeof(dayName), "%s曜日", WEEKDAYS_JA[weekday(v.today)]);
    c.text(FONT_HEAD, 20 + numWidth + 16, 106, dayName);
    snprintf(monthYear, sizeof(monthYear), "%d年%d月", y, m);
  } else {
    c.text(FONT_HEAD, 20 + numWidth + 16, 106, WEEKDAYS[weekday(v.today)]);
    snprintf(monthYear, sizeof(monthYear), "%s %d", MONTHS[m - 1], y);
  }
  c.text(FONT_BODY, 20 + numWidth + 16, 134, monthYear);
  c.hline(24, 158, SPLIT - 48, BLACK, 2);

  const int todayRows = (FOOTER_TOP - 8 - 166) / 34;
  int shown = 0, waiting = 0;
  for (int i = 0; i < v.count; i++) {
    const Event& e = v.events[i];
    if (!onDay(e, v.today)) continue;
    if (!e.allDay && e.end <= v.now && e.end > e.start) continue;  // already over
    waiting++;
  }
  int baseline = 192;
  for (int i = 0; i < v.count && shown < todayRows; i++) {
    const Event& e = v.events[i];
    if (!onDay(e, v.today) || (!e.allDay && e.end <= v.now && e.end > e.start)) continue;
    if (shown == todayRows - 1 && waiting > todayRows) {
      char more[24];
      snprintf(more, sizeof(more), v.japanese ? "ほか%d件" : "+%d more", waiting - shown);
      c.text(FONT_BODY, 24, baseline, more);
      shown++;
      break;
    }
    row(c, v, e, v.today, 24, baseline, SPLIT - 48, timeWidth);
    baseline += 34;
    shown++;
  }
  if (!waiting) c.text(FONT_BODY, 24, baseline, v.japanese ? "このあとの予定はありません" : "Nothing else today");

  c.vline(SPLIT, HEADER + 16, FOOTER_TOP - HEADER - 32, BLACK, 2);

  // The next days, on the right, sharing the rows fairly.
  const int x = SPLIT + 22, width = Canvas::W - 24 - x;
  const int later = v.days - 1;
  if (later > 0) {
    int need[8] = {0}, give[8] = {0};
    for (int k = 0; k < later && k < 8; k++)
      for (int i = 0; i < v.count; i++)
        if (onDay(v.events[i], v.today + 1 + k)) need[k]++;
    // Reserve one row per day first. Six future days need 34-pixel headings
    // instead of 38 to keep the last agenda row clear of the footer.
    const int rowHeight = 28, available = FOOTER_TOP - HEADER - 12;
    const int maxHeading = available / later - rowHeight;
    const int dayHeader = maxHeading < 38 ? maxHeading : 38;
    int rows = (available - later * dayHeader) / rowHeight;
    for (int k = 0; k < later; k++) {  // every day gets one row, for an event or "Nothing planned"
      give[k] = 1;
      rows--;
    }
    for (bool more = true; more && rows > 0;) {
      more = false;
      for (int k = 0; k < later && rows > 0; k++)
        if (give[k] < need[k]) { give[k]++; rows--; more = true; }
    }
    int top = HEADER + 12;
    for (int k = 0; k < later; k++) {
      const int64_t day = v.today + 1 + k;
      int dy, dm, dd;
      dateParts(day, &dy, &dm, &dd);
      char title[32];
      if (v.japanese) snprintf(title, sizeof(title), "%d月%d日（%s）", dm, dd, WEEKDAYS_JA[weekday(day)]);
      else snprintf(title, sizeof(title), "%s %d", WEEKDAYS[weekday(day)], dd);
      c.text(FONT_HEAD, x, top + dayHeader - 12, title);
      c.hline(x, top + dayHeader - 5, width, BLACK);
      int b = top + dayHeader + 20;
      int drawn = 0;
      for (int i = 0; i < v.count && drawn < give[k]; i++) {
        const Event& e = v.events[i];
        if (!onDay(e, day)) continue;
        if (drawn == give[k] - 1 && need[k] > give[k]) {
          char more[24];
          const char* label = v.japanese ? (drawn ? "ほか%d件" : "予定%d件") : "+%d more";
          snprintf(more, sizeof(more), label, need[k] - drawn);
          c.text(FONT_BODY, x, b, more);
        } else {
          row(c, v, e, day, x, b, width, timeWidth);
        }
        b += rowHeight;
        drawn++;
      }
      if (!need[k]) c.text(FONT_BODY, x, b, v.japanese ? "予定なし" : "Nothing planned");
      top += dayHeader + give[k] * rowHeight;
    }
  }

  char left[96];
  nextUpdateText(left, sizeof(left), v);
  footer(c, v, left);
}

void renderMessage(Canvas& c, const View& v, const char* headline, const char* body) {
  c.clear();
  header(c, v);
  c.text(FONT_TITLE, 48, 150, headline);
  c.paragraph(FONT_BODY, 48, 196, Canvas::W - 96, body);
  char left[96];
  nextUpdateText(left, sizeof(left), v);
  footer(c, v, left);
}
