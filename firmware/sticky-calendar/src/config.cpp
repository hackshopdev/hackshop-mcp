// Sticky Calendar - MIT licence, see LICENSE.
#include "config.h"

#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void trim(char* s) {
  size_t n = strlen(s);
  while (n && isspace((unsigned char)s[n - 1])) s[--n] = 0;
  size_t i = 0;
  while (s[i] && isspace((unsigned char)s[i])) i++;
  if (i) memmove(s, s + i, n - i + 1);
  // Allow values in quotes, for passwords that start or end with a space.
  n = strlen(s);
  if (n >= 2 && s[0] == '"' && s[n - 1] == '"') {
    memmove(s, s + 1, n - 2);
    s[n - 2] = 0;
  }
}

static bool copyValue(char* dst, size_t cap, const char* src, const char* key, char* error, size_t errorSize) {
  if (strlen(src) >= cap) {
    snprintf(error, errorSize, "The %s value in config.txt is too long (at most %u characters).", key,
             (unsigned)(cap - 1));
    return false;
  }
  strcpy(dst, src);
  return true;
}

bool parseConfig(const char* text, Config* c, char* error, size_t errorSize) {
  *c = Config();
  error[0] = 0;
  char line[640];
  int lineNo = 0;
  bool customTitle = false;
  while (*text) {
    size_t n = strcspn(text, "\r\n");
    lineNo++;
    if (n >= sizeof(line)) n = sizeof(line) - 1;
    memcpy(line, text, n);
    line[n] = 0;
    text += strcspn(text, "\r\n");
    while (*text == '\r' || *text == '\n') text++;

    trim(line);
    if (!line[0] || line[0] == '#') continue;
    char* eq = strchr(line, '=');
    if (!eq) {
      snprintf(error, errorSize, "Line %d of config.txt has no \"=\". Each setting looks like: name = value", lineNo);
      return false;
    }
    *eq = 0;
    char* key = line;
    char* val = eq + 1;
    trim(key);
    trim(val);
    for (char* p = key; *p; p++) *p = (char)tolower((unsigned char)*p);

    bool ok = true;
    if (!strcmp(key, "wifi_ssid")) {
      ok = copyValue(c->wifiSsid, sizeof(c->wifiSsid), val, key, error, errorSize);
    } else if (!strcmp(key, "wifi_password")) {
      ok = copyValue(c->wifiPassword, sizeof(c->wifiPassword), val, key, error, errorSize);
    } else if (!strncmp(key, "ics_url", 7)) {
      if (!*val) continue;
      if (c->calendars >= Config::MAX_CALENDARS) {
        snprintf(error, errorSize, "config.txt lists more than %d calendars.", Config::MAX_CALENDARS);
        return false;
      }
      char* dst = c->icsUrl[c->calendars];
      if (!strncmp(val, "webcal://", 9)) {
        // webcal:// is https:// for our purposes.
        char tmp[512];
        snprintf(tmp, sizeof(tmp), "https://%s", val + 9);
        ok = copyValue(dst, sizeof(c->icsUrl[0]), tmp, key, error, errorSize);
      } else {
        ok = copyValue(dst, sizeof(c->icsUrl[0]), val, key, error, errorSize);
      }
      if (ok && strncmp(dst, "https://", 8)) {
        snprintf(error, errorSize, "%s must start with https:// (or webcal://). Plain http would send the secret link unencrypted.", key);
        return false;
      }
      c->calendars += ok;
    } else if (!strcmp(key, "timezone")) {
      ok = copyValue(c->timezone, sizeof(c->timezone), val, key, error, errorSize);
    } else if (!strcmp(key, "language")) {
      if (strcmp(val, "ja") && strcmp(val, "en")) {
        snprintf(error, errorSize, "language must be en or ja.");
        return false;
      }
      c->japanese = !strcmp(val, "ja");
    } else if (!strcmp(key, "title")) {
      ok = copyValue(c->title, sizeof(c->title), val, key, error, errorSize);
      customTitle = true;
    } else if (!strcmp(key, "days")) {
      c->days = atoi(val);
      if (c->days < 1 || c->days > 7) {
        snprintf(error, errorSize, "days must be between 1 and 7.");
        return false;
      }
    } else if (!strcmp(key, "refresh_minutes")) {
      c->refreshMinutes = atoi(val);
      if (c->refreshMinutes < 10 || c->refreshMinutes > 1440) {
        snprintf(error, errorSize, "refresh_minutes must be between 10 and 1440.");
        return false;
      }
    } else if (!strcmp(key, "clock")) {
      c->clock24 = !strcmp(val, "24h") || !strcmp(val, "24");
    } else if (!strcmp(key, "rotate")) {
      c->rotate180 = atoi(val) == 180;
    } else if (!strcmp(key, "panel")) {
      if (!strcmp(val, "ssd1677") || !strcmp(val, "SSD1677")) c->panel = Config::SSD1677;
      else if (!strcmp(val, "ssd2677") || !strcmp(val, "SSD2677")) c->panel = Config::SSD2677;
      else c->panel = Config::AUTO;
    } else {
      snprintf(error, errorSize, "config.txt has a setting this firmware does not know: %s", key);
      return false;
    }
    if (!ok) return false;
  }

  if (c->japanese && !customTitle) strcpy(c->title, "家族の予定");
  if (!c->wifiSsid[0]) {
    snprintf(error, errorSize, "config.txt needs wifi_ssid, the name of your 2.4 GHz Wi-Fi network.");
    return false;
  }
  if (!c->calendars) {
    snprintf(error, errorSize, "config.txt needs ics_url, the secret iCal address of your calendar.");
    return false;
  }
  if (!c->timezone[0]) {
    snprintf(error, errorSize, "config.txt needs timezone, for example America/Chicago or Europe/London.");
    return false;
  }
  if (!resolveTimeZone(c->timezone, &c->zone)) {
    snprintf(error, errorSize,
             "This firmware does not know the time zone \"%s\". Use a name from the list in the README, or a POSIX "
             "string such as CET-1CEST,M3.5.0,M10.5.0/3.",
             c->timezone);
    return false;
  }
  return true;
}

void hostOf(const char* url, char* out, size_t cap) {
  const char* p = strstr(url, "://");
  p = p ? p + 3 : url;
  size_t n = strcspn(p, "/?#:");
  if (n >= cap) n = cap - 1;
  memcpy(out, p, n);
  out[n] = 0;
}
