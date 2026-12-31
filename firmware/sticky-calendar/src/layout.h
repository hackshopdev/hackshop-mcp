// Sticky Calendar - MIT licence, see LICENSE.
// Draws the agenda and the error screens into a Canvas. Shared with the host
// render tool, so the PNG on the guide page comes from this exact code.
#pragma once
#include "caltime.h"
#include "gfx.h"
#include "ics.h"

struct View {
  const char* title = "Family calendar";
  TimeZone zone;
  Instant now = 0;
  int64_t today = 0;      // display-local day number
  int days = 4;           // today plus the next days-1
  bool clock24 = false;
  bool japanese = false;
  const Event* events = nullptr;
  int count = 0;
  Instant updated = 0;    // when the calendar was last downloaded, 0 = never
  Instant nextUpdate = 0;
  int battery = -1;       // percent, -1 = unknown
  const char* warning = nullptr;  // shown at the bottom right
};

void renderCalendar(Canvas& c, const View& v);
// A full-screen message: what happened, and what to do about it.
void renderMessage(Canvas& c, const View& v, const char* headline, const char* body);

// "5:30 pm" or "17:30" for local seconds since 1970.
void formatClock(char* out, size_t cap, int64_t localSeconds, bool clock24, bool japanese = false);
