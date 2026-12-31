// Sticky Calendar - MIT licence, see LICENSE.
// Settings come from sticky-calendar/config.txt on the microSD card, never
// from the source code, so nobody's Wi-Fi password or calendar link ends up
// in a firmware image or a git repository.
#pragma once
#include <stddef.h>

#include "caltime.h"

struct Config {
  static const int MAX_CALENDARS = 3;
  char wifiSsid[33] = "";
  char wifiPassword[65] = "";
  char icsUrl[MAX_CALENDARS][512] = {};
  int calendars = 0;
  char timezone[64] = "";
  TimeZone zone;
  char title[48] = "Family calendar";
  int days = 4;             // today plus 3
  int refreshMinutes = 30;
  bool clock24 = false;
  bool japanese = false;  // language = ja
  bool rotate180 = false;
  enum Panel { AUTO, SSD1677, SSD2677 } panel = AUTO;
};

// Parses config.txt. On failure returns false and writes a sentence for the
// screen into `error`.
bool parseConfig(const char* text, Config* out, char* error, size_t errorSize);
// "https://calendar.google.com/..." -> "calendar.google.com", for messages
// that must not show the secret part of the link.
void hostOf(const char* url, char* out, size_t cap);
