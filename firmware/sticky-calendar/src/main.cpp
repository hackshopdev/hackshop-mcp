// Sticky Calendar - MIT licence, see LICENSE.
// A family calendar for the Seeed reTerminal Sticky: every wake it joins
// Wi-Fi, downloads one to three private iCal feeds, draws today and the next
// days, and deep-sleeps until the next refresh or a button press.
//
// Buttons: any press refreshes. Hold OK (the power button) for 3 seconds to
// turn the calendar off.
#include <Arduino.h>
#include <HTTPClient.h>
#include <SD.h>
#include <SPI.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <Wire.h>
#include <driver/gpio.h>
#include <esp_sleep.h>
#include <mbedtls/sha256.h>
#include <sys/time.h>
#include <time.h>

#include "board.h"
#include "caltime.h"
#include "config.h"
#include "feed_cache.h"
#include "gfx.h"
#include "ics.h"
#include "layout.h"
#include "panel.h"
#include "roots.h"

using namespace board;

static const char* CONFIG_PATH = "/sticky-calendar/config.txt";
static const char* STATUS_PATH = "/sticky-calendar/status.txt";
static const char* CACHE_DIR = "/sticky-calendar";
static const int MAX_EVENTS = 96;
static const Instant TIME_VALID_AFTER = 1767225600;  // 2026-01-01

static Canvas canvas;
static Event events[MAX_EVENTS];
static Config config;
static bool sdReady = false;

// --- Power -------------------------------------------------------------------

static void holdOn(int pin, int level) {
  gpio_hold_dis((gpio_num_t)pin);
  pinMode(pin, OUTPUT);
  digitalWrite(pin, level);
  gpio_hold_en((gpio_num_t)pin);
}

// First thing at boot: keep the board powered when it runs from the battery,
// and enable the charger (Seeed's demo and CrossNext do the same).
static void latchPower() {
  holdOn(PWR_HOLD, HIGH);
  holdOn(PWR_LOCK, HIGH);
  holdOn(CHARGE_ENABLE_N, LOW);
}

static void beep(int times) {
  for (int i = 0; i < times; i++) {
    tone(BUZZER, 2000, 120);
    delay(250);
  }
  noTone(BUZZER);
}

static int batteryPercent() {
  Wire.begin(I2C_SDA, I2C_SCL);
  Wire.beginTransmission(FUEL_GAUGE_ADDR);
  Wire.write(FUEL_GAUGE_SOC_REG);
  if (Wire.endTransmission(false) != 0) return -1;
  if (Wire.requestFrom(FUEL_GAUGE_ADDR, 2) != 2) return -1;
  const int lo = Wire.read(), hi = Wire.read();
  const int soc = lo | (hi << 8);
  Wire.end();
  return soc >= 0 && soc <= 100 ? soc : -1;
}

// Rails off and held off, wake on any button or the timer.
static void deepSleep(uint64_t seconds) {
  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);
  SD.end();
  SPI.end();
  holdOn(EPD_RST, LOW);  // never drive a powered-down panel's input HIGH
  holdOn(EPD_POWER, LOW);
  holdOn(SD_POWER, LOW);
  holdOn(TOUCH_POWER, LOW);
  holdOn(MIC_POWER, LOW);
  holdOn(PWR_HOLD, HIGH);
  holdOn(PWR_LOCK, HIGH);
  holdOn(CHARGE_ENABLE_N, LOW);
  for (int pin : {BTN_OK, BTN_UP, BTN_DOWN}) pinMode(pin, INPUT_PULLUP);
  // Wait for buttons to be released, or the wake would fire at once.
  const uint32_t start = millis();
  while ((!digitalRead(BTN_OK) || !digitalRead(BTN_UP) || !digitalRead(BTN_DOWN)) && millis() - start < 10000) delay(20);
  esp_sleep_enable_ext1_wakeup((1ULL << BTN_OK) | (1ULL << BTN_UP) | (1ULL << BTN_DOWN), ESP_EXT1_WAKEUP_ANY_LOW);
  if (seconds) esp_sleep_enable_timer_wakeup(seconds * 1000000ULL);
  Serial.printf("[sleep] %llu s\n", (unsigned long long)seconds);
  Serial.flush();
  esp_sleep_config_gpio_isolate();
  gpio_deep_sleep_hold_en();
  esp_deep_sleep_start();
}

// --- Screen ------------------------------------------------------------------

static PanelType panelType = PanelType::Unknown;

static bool startPanel(bool forced, PanelType wanted) {
  if (panel::begin(wanted)) {
    panelType = wanted;
    return true;
  }
  if (forced) return false;  // config.txt said which one; do not second-guess it
  const PanelType other = wanted == PanelType::SSD1677 ? PanelType::SSD2677 : PanelType::SSD1677;
  Serial.printf("[panel] %s did not answer, trying %s\n", panel::name(wanted), panel::name(other));
  if (panel::begin(other)) {
    panelType = other;
    return true;
  }
  return false;
}

static void writeStatus(const char* text) {
  Serial.println(text);
  if (!sdReady) return;
  File f = SD.open(STATUS_PATH, FILE_WRITE);
  if (!f) return;
  f.println(text);
  f.close();
}

static void present() {
  if (config.rotate180) canvas.rotate180();
  if (!panel::show(canvas.buf)) writeStatus("The screen did not finish its refresh (BUSY timeout).");
  panel::sleep();
}

// --- Files -------------------------------------------------------------------

static bool readConfig(char* error, size_t errorSize) {
  File f = SD.open(CONFIG_PATH, FILE_READ);
  if (!f) {
    snprintf(error, errorSize,
             "Put a file called config.txt in a folder called sticky-calendar on the microSD card. The README has a "
             "template with wifi_ssid, wifi_password, ics_url and timezone.");
    return false;
  }
  static char text[4096];
  const size_t n = f.readBytes(text, sizeof(text) - 1);
  text[n] = 0;
  f.close();
  return parseConfig(text, &config, error, errorSize);
}

// --- Network -----------------------------------------------------------------

static volatile uint8_t disconnectReason = 0;

static bool joinWifi(char* headline, size_t hs, char* body, size_t bs) {
  WiFi.mode(WIFI_STA);
  WiFi.onEvent([](WiFiEvent_t, WiFiEventInfo_t info) { disconnectReason = info.wifi_sta_disconnected.reason; },
               ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  WiFi.begin(config.wifiSsid, config.wifiPassword);
  const uint32_t start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) delay(100);
  if (WiFi.status() == WL_CONNECTED) return true;

  const uint8_t r = disconnectReason;
  Serial.printf("[wifi] failed, reason %u, status %d\n", r, WiFi.status());
  if (r == WIFI_REASON_NO_AP_FOUND || WiFi.status() == WL_NO_SSID_AVAIL) {
    snprintf(headline, hs, "Can't find the Wi-Fi network");
    snprintf(body, bs,
             "No network called \"%s\" is in range. The Sticky only joins 2.4 GHz networks. Check wifi_ssid in "
             "config.txt, then press any button to try again.",
             config.wifiSsid);
  } else if (r == WIFI_REASON_AUTH_FAIL || r == WIFI_REASON_4WAY_HANDSHAKE_TIMEOUT ||
             r == WIFI_REASON_HANDSHAKE_TIMEOUT || r == WIFI_REASON_AUTH_EXPIRE) {
    snprintf(headline, hs, "Wi-Fi password not accepted");
    snprintf(body, bs, "\"%s\" refused the password. Check wifi_password in config.txt.", config.wifiSsid);
  } else {
    snprintf(headline, hs, "No Wi-Fi connection");
    snprintf(body, bs, "Could not join \"%s\" (reason %u). Press any button to try again.", config.wifiSsid, r);
  }
  return false;
}

static bool syncClock() {
  configTime(0, 0, "pool.ntp.org", "time.google.com", "time.cloudflare.com");
  const uint32_t start = millis();
  while (time(nullptr) < TIME_VALID_AFTER && millis() - start < 15000) delay(100);
  return time(nullptr) >= TIME_VALID_AFTER;
}

// Downloads one feed into its cache file. On failure, fills `why` and keeps
// the previous cache.
static bool download(int index, const feed_cache::Key& key, char* why, size_t cap) {
  WiFiClientSecure tls;
  tls.setCACert(ROOT_CERTS);
  tls.setTimeout(20);
  HTTPClient http;
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  http.setUserAgent("sticky-calendar/1.0");
  http.setTimeout(20000);
  if (!http.begin(tls, config.icsUrl[index])) {
    snprintf(why, cap, "Calendar %d: the link in config.txt is not a valid address.", index + 1);
    return false;
  }
  const int code = http.GET();
  if (code != HTTP_CODE_OK) {
    char tlsError[64] = "";
    tls.lastError(tlsError, sizeof(tlsError));
    Serial.printf("[http] calendar %d, result %d\n", index + 1, code);
    if (code == 401 || code == 403 || code == 404 || code == 410) {
      snprintf(why, cap,
               "Calendar %d: HTTP %d. The secret link may have been reset. Copy the current secret iCal "
               "address into config.txt.",
               index + 1, code);
    } else if (code > 0) {
      snprintf(why, cap, "Calendar %d: HTTP %d.", index + 1, code);
    } else if (tlsError[0]) {
      snprintf(why, cap,
               "Calendar %d: secure connection failed. If the host uses a root certificate this firmware "
               "does not carry, add it to src/roots.h.",
               index + 1);
    } else {
      snprintf(why, cap, "Calendar %d: could not reach the server.", index + 1);
    }
    http.end();
    return false;
  }
  const feed_cache::Save result = feed_cache::save(SD, index, key, http.getSize(), [&](File& out) {
    return http.writeToStream(&out);  // HTTPClient handles chunked replies
  });
  http.end();
  if (result == feed_cache::Save::Committed) return true;
  if (result == feed_cache::Save::Invalid) {
    snprintf(why, cap, "Calendar %d: no complete iCal data. Use the private iCal address, not a sharing or sign-in page.",
             index + 1);
  } else if (result == feed_cache::Save::Interrupted) {
    snprintf(why, cap, "Calendar %d: the download was interrupted. Check the connection and try again.", index + 1);
  } else {
    snprintf(why, cap, "Calendar %d: could not save the calendar. Check the microSD card and free space.", index + 1);
  }
  return false;
}

// --- Main ----------------------------------------------------------------------

static void showMessageAndSleep(View& v, const char* headline, const char* body, uint64_t sleepSeconds) {
  renderMessage(canvas, v, headline, body);
  present();
  deepSleep(sleepSeconds);
}

void setup() {
  latchPower();
  Serial.begin(115200);
  delay(50);
  Serial.println("\n[sticky-calendar] start");

  // Hold OK for three seconds to turn off.
  pinMode(BTN_OK, INPUT_PULLUP);
  bool turnOff = false;
  if (esp_sleep_get_wakeup_cause() == ESP_SLEEP_WAKEUP_EXT1 && !digitalRead(BTN_OK)) {
    const uint32_t start = millis();
    while (!digitalRead(BTN_OK) && millis() - start < 3000) delay(20);
    turnOff = millis() - start >= 3000;
  }

  // Which screen is fitted? Probe before the SPI peripheral takes the pins.
  const PanelProbe probe = panel::probe();
  Serial.printf("[panel] guess %s%s%s\n", panel::name(probe.guess), probe.fromBusy ? " (from BUSY)" : "",
                probe.fromMemory ? " (from before sleep)" : "");

  SPI.begin(EPD_SCK, SPI_MISO, EPD_MOSI, -1);
  sdReady = SD.begin(SD_CS, SPI, 4000000);
  if (sdReady) SD.mkdir(CACHE_DIR);

  char error[320] = "";
  const bool configOk = sdReady && readConfig(error, sizeof(error));

  bool forced = configOk && config.panel != Config::AUTO;
  const PanelType wanted = forced ? (config.panel == Config::SSD2677 ? PanelType::SSD2677 : PanelType::SSD1677)
                                  : probe.guess;
  if (!startPanel(forced, wanted)) {
    // Nothing to draw on: say it with the buzzer and in status.txt.
    char text[200];
    snprintf(text, sizeof(text),
             "Screen not recognised. Probe read 0x%02X/0x%02X; neither the SSD1677 nor the SSD2677 sequence got "
             "the panel ready.%s",
             probe.misoId, probe.sdaId, forced ? " config.txt forces the panel type: try panel = auto." : "");
    writeStatus(text);
    beep(3);
    deepSleep(0);  // until a button press
  }
  Serial.printf("[panel] using %s\n", panel::name(panelType));

  View v;
  v.battery = batteryPercent();
  if (!sdReady) {
    resolveTimeZone("UTC0", &v.zone);
    showMessageAndSleep(v, "No microSD card", "Insert the microSD card with sticky-calendar/config.txt, then press "
                        "any button.", 0);
  }
  if (!configOk) {
    resolveTimeZone("UTC0", &v.zone);
    showMessageAndSleep(v, "Calendar settings needed", error, 0);
  }
  v.title = config.title;
  v.zone = config.zone;
  v.days = config.days;
  v.clock24 = config.clock24;
  v.japanese = config.japanese;

  if (turnOff) {
    renderMessage(canvas, v, "Calendar is off", "Press the power button to turn it back on.");
    present();
    holdOn(PWR_HOLD, LOW);  // on battery the Sticky switches off here
    holdOn(PWR_LOCK, LOW);
    delay(500);
    deepSleep(0);  // on USB power it stays up, so sleep until a button press
  }

  char headline[64] = "", body[320] = "";
  bool online = joinWifi(headline, sizeof(headline), body, sizeof(body));
  bool clockOk = online ? syncClock() : time(nullptr) >= TIME_VALID_AFTER;
  if (online && !clockOk) clockOk = time(nullptr) >= TIME_VALID_AFTER;
  const uint64_t retrySeconds = 10 * 60;
  if (!clockOk) {
    // Without the date nothing can be placed on the calendar.
    if (online) {
      snprintf(headline, sizeof(headline), "Can't get the time");
      snprintf(body, sizeof(body), "Joined Wi-Fi but no time server answered. Trying again in 10 minutes.");
    }
    showMessageAndSleep(v, headline, body, retrySeconds);
  }

  // Download every feed; keep going with cached copies if some fail.
  char warning[96] = "";
  char why[320] = "";
  feed_cache::Key keys[Config::MAX_CALENDARS];
  bool committed[Config::MAX_CALENDARS] = {};
  feed_cache::Refresh refresh(config.calendars);
  for (int i = 0; i < config.calendars; i++) {
    const char* url = config.icsUrl[i];
    if (mbedtls_sha256_ret((const unsigned char*)url, strlen(url), keys[i].bytes, 0) != 0) {
      showMessageAndSleep(v, "Can't check saved calendars", "Press any button to retry.", retrySeconds);
      return;
    }
    if (online) {
      char one[320];
      committed[i] = download(i, keys[i], one, sizeof(one));
      if (!committed[i] && !why[0]) strcpy(why, one);
    }
  }
  const Instant now = time(nullptr);

  // Parse the cached feeds.
  v.now = now;
  v.today = floorDiv(utcToLocal(config.zone, now), 86400);
  // On the heap: the parser's line buffers are too big for the loop task's stack.
  IcsParser& parser = *new IcsParser(config.zone, v.today, config.days, events, MAX_EVENTS);
  for (int i = 0; i < config.calendars; i++) {
    File f = feed_cache::openFeed(SD, i, keys[i]);
    if (!f) {
      if (online && !why[0]) snprintf(why, sizeof(why), "Calendar %d: could not read the saved copy.", i + 1);
      continue;
    }
    parser.beginCalendar(i);
    const bool read = feed_cache::stream(f, [&](const char* data, size_t n) {
      parser.feed(data, n);
      return true;
    });
    f.close();
    parser.endCalendar();
    if (!read || !parser.feedWasCalendar()) {
      // A card error midway through parsing could leave half a feed in events.
      showMessageAndSleep(v, "Can't read the calendar", "Check the microSD card and try again.", retrySeconds);
      return;
    }
    refresh.loaded(committed[i]);
  }
  parser.finish();

  if (!refresh.parsed) {
    if (online && why[0]) showMessageAndSleep(v, "Can't load the calendar", why, retrySeconds);
    showMessageAndSleep(v, headline[0] ? headline : "Can't load the calendar", body[0] ? body : why, retrySeconds);
    return;
  }

  // Footer note: the most useful one wins.
  if (!refresh.complete()) {
    refresh.warning(warning, sizeof(warning));
    writeStatus(why[0] ? why : "Wi-Fi offline. Showing available saved calendars.");
  } else if (parser.stats().unsupportedRules) {
    snprintf(warning, sizeof(warning), "%d repeat rule(s) shown once only", parser.stats().unsupportedRules);
  } else if (parser.stats().dropped) {
    snprintf(warning, sizeof(warning), "Too many events: some left out");
  }

  // Wake for the next refresh, or just after midnight so the day turns over.
  const int64_t local = utcToLocal(config.zone, now);
  const Instant midnight = localToUtc(config.zone, (floorDiv(local, 86400) + 1) * 86400) + 60;
  Instant next = now + (refresh.complete() ? config.refreshMinutes * 60 : (Instant)retrySeconds);
  if (midnight < next) next = midnight;

  v.events = events;
  v.count = parser.count();
  v.updated = refresh.complete() ? now : 0;
  v.nextUpdate = next;
  v.warning = warning[0] ? warning : nullptr;
  renderCalendar(canvas, v);
  present();
  Serial.printf("[calendar] %d events from %d feed(s), %d fresh\n", v.count, refresh.parsed, refresh.fresh);
  deepSleep(next > now ? (uint64_t)(next - now) : 60);
}

void loop() {}
