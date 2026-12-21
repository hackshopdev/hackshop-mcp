// Sticky Calendar - MIT licence, see LICENSE.
//
// Controller sequences and detection follow two MIT-licensed sources that
// were run on real Stickies; see README "Credits":
//  - CrossNext for Sticky v2.1.0-sticky.2 (CrossPoint Reader contributors,
//    Mario Ruiz, Jahir Fiquitiva): Ssd1677Driver.cpp (Sticky config),
//    XteinkDetect.cpp (0x70 read on the data line), EpdBus.cpp.
//  - The SSD2677 driver by Loi Tran (loitq07), shipped in CrossNext.
//  - Seeed_GFX2 (Seeed Studio), Driver_Sticky_Auto.cpp: 0x70 read on MISO,
//    then BUSY polarity when the read floats.
#include "panel.h"

#include <Arduino.h>
#include <SPI.h>
#include <driver/gpio.h>
#include <esp_attr.h>

#include "board.h"

using namespace board;

namespace {

PanelType active = PanelType::Unknown;
RTC_DATA_ATTR PanelType lastWorking = PanelType::Unknown;  // survives deep sleep, not power loss
const SPISettings spiSettings(EPD_SPI_HZ, MSBFIRST, SPI_MODE0);
constexpr uint8_t SSD2677_CHIP_ID = 0x07;

// --- Bit-banged probe (before the SPI peripheral owns the pins) -------------

void clockDelay() { delayMicroseconds(1); }

void bbWrite(uint8_t b) {
  for (int i = 0; i < 8; i++) {
    digitalWrite(EPD_MOSI, (b & 0x80) ? HIGH : LOW);
    clockDelay();
    digitalWrite(EPD_SCK, HIGH);
    clockDelay();
    digitalWrite(EPD_SCK, LOW);
    b <<= 1;
  }
}

uint8_t bbRead(int pin) {
  uint8_t b = 0;
  for (int i = 0; i < 8; i++) {
    clockDelay();  // the controller shifts out on the falling edge; sample while low
    b = (uint8_t)((b << 1) | (digitalRead(pin) == HIGH ? 1 : 0));
    digitalWrite(EPD_SCK, HIGH);
    clockDelay();
    digitalWrite(EPD_SCK, LOW);
  }
  return b;
}

void probeReset() {
  gpio_hold_dis((gpio_num_t)EPD_RST);
  pinMode(EPD_RST, OUTPUT);
  digitalWrite(EPD_RST, LOW);
  delay(20);
  digitalWrite(EPD_RST, HIGH);
  delay(10);
}

// Command 0x70, then one byte read back. `threeWire` reads on the data line
// (MOSI released), otherwise on MISO.
uint8_t readChipId(bool threeWire) {
  probeReset();
  pinMode(EPD_MOSI, OUTPUT);
  digitalWrite(EPD_DC, LOW);
  digitalWrite(EPD_CS, LOW);
  clockDelay();
  bbWrite(0x70);
  digitalWrite(EPD_DC, HIGH);
  if (threeWire) pinMode(EPD_MOSI, INPUT_PULLUP);
  clockDelay();
  const uint8_t id = bbRead(threeWire ? EPD_MOSI : SPI_MISO);
  digitalWrite(EPD_CS, HIGH);
  pinMode(EPD_MOSI, OUTPUT);
  return id;
}

bool floating(uint8_t id) { return id == 0x00 || id == 0xFF; }

// After a reset each controller is busy in its own polarity and then settles
// at its ready level: SSD2677 ready HIGH, SSD1677 ready LOW. True = SSD2677.
bool busyLooksLikeSsd2677() {
  pinMode(EPD_BUSY, INPUT);
  probeReset();
  bool level = digitalRead(EPD_BUSY);
  int stable = 1;
  const uint32_t start = millis();
  for (;;) {
    delay(2);
    const bool now = digitalRead(EPD_BUSY);
    if (now != level) return now;  // the level it settled to is the ready level
    if (++stable >= 100) break;    // steady for 200 ms
    if (millis() - start >= 1500) break;
  }
  return level;
}

// --- SPI transport ---------------------------------------------------------

void cmd(uint8_t c) {
  SPI.beginTransaction(spiSettings);
  digitalWrite(EPD_DC, LOW);
  digitalWrite(EPD_CS, LOW);
  SPI.transfer(c);
  digitalWrite(EPD_CS, HIGH);
  SPI.endTransaction();
}

void data(const uint8_t* d, size_t n) {
  SPI.beginTransaction(spiSettings);
  digitalWrite(EPD_DC, HIGH);
  digitalWrite(EPD_CS, LOW);
  SPI.writeBytes(d, n);
  digitalWrite(EPD_CS, HIGH);
  SPI.endTransaction();
}

void data(uint8_t d) { data(&d, 1); }

void cmdData(uint8_t c, std::initializer_list<uint8_t> bytes) {
  cmd(c);
  for (uint8_t b : bytes) data(b);
}

// Waits while BUSY sits at `busyLevel`. False on timeout: the controller never
// became ready, which is what a driver/glass mismatch looks like.
bool waitWhile(int busyLevel, uint32_t timeoutMs) {
  const uint32_t start = millis();
  delay(1);
  while (digitalRead(EPD_BUSY) == busyLevel) {
    if (millis() - start > timeoutMs) {
      Serial.printf("[panel] BUSY stuck %s for %lu ms\n", busyLevel ? "HIGH" : "LOW", (unsigned long)timeoutMs);
      return false;
    }
    delay(2);
  }
  return true;
}

void resetPulse(uint32_t lowMs, uint32_t highMs) {
  gpio_hold_dis((gpio_num_t)EPD_RST);
  pinMode(EPD_RST, OUTPUT);
  digitalWrite(EPD_RST, HIGH);
  delay(10);
  digitalWrite(EPD_RST, LOW);
  delay(lowMs);
  digitalWrite(EPD_RST, HIGH);
  delay(highMs);
}

// --- SSD1677: BUSY high while busy ------------------------------------------

constexpr int W = 800, H = 480;

bool ssd1677Begin() {
  resetPulse(10, 10);
  cmd(0x12);  // soft reset
  delay(10);
  if (!waitWhile(HIGH, 3000)) return false;
  cmdData(0x18, {0x80});                          // internal temperature sensor
  cmdData(0x0C, {0xAE, 0xC7, 0xC3, 0xC0, 0x80});  // booster soft start
  cmdData(0x01, {(H - 1) % 256, (H - 1) / 256, 0x02});  // gates, interlaced scan
  cmdData(0x3C, {0x01});                          // border waveform
  // RAM window: X increments, Y decrements (the gates are reversed on this glass).
  cmdData(0x11, {0x01});
  cmdData(0x44, {0, 0, (W - 1) % 256, (W - 1) / 256});
  cmdData(0x45, {(H - 1) % 256, (H - 1) / 256, 0, 0});
  cmdData(0x4E, {0, 0});
  cmdData(0x4F, {(H - 1) % 256, (H - 1) / 256});
  cmdData(0x46, {0xF7});  // clear BW RAM to white
  if (!waitWhile(HIGH, 3000)) return false;
  cmdData(0x47, {0xF7});  // clear RED (previous-frame) RAM
  return waitWhile(HIGH, 3000);
}

bool ssd1677Show(const uint8_t* fb) {
  cmdData(0x4E, {0, 0});
  cmdData(0x4F, {(H - 1) % 256, (H - 1) / 256});
  cmd(0x24);
  data(fb, W / 8 * H);
  cmdData(0x4E, {0, 0});
  cmdData(0x4F, {(H - 1) % 256, (H - 1) / 256});
  cmd(0x26);
  data(fb, W / 8 * H);
  cmdData(0x21, {0x40});  // ignore the previous-frame RAM: full refresh
  cmdData(0x3C, {0x01});
  cmdData(0x22, {0xF7});  // Seeed's full update: load temperature, refresh, power off
  cmd(0x20);
  delay(20);
  return waitWhile(HIGH, 30000);
}

void ssd1677Sleep() { cmdData(0x10, {0x03}); }

// --- SSD2677: BUSY low while busy -------------------------------------------

bool ssd2677Begin() {
  resetPulse(20, 10);
  if (!waitWhile(LOW, 3000)) return false;
  cmdData(0x00, {0x2F, 0x0E});
  if (!waitWhile(LOW, 3000)) return false;
  cmdData(0x06, {0x0F, 0x8B, 0x93, 0xC1});
  cmdData(0xE7, {0xC1});
  cmdData(0x30, {0x08});
  cmdData(0x50, {0x77});
  cmdData(0x62, {0x76, 0x76, 0x76, 0x5A, 0x9D, 0x8A, 0x76, 0x62});
  cmdData(0x61, {0x03, 0x20, 0x02, 0xA8});
  cmdData(0xE0, {0x10});
  cmdData(0x65, {0x00, 0x00, 0x00, 0x00});
  cmdData(0xE9, {0x01});
  return waitWhile(LOW, 3000);
}

bool ssd2677Show(const uint8_t* fb) {
  // Latch the full mono waveform. The panel temperature is not read; 25 C
  // selects the 21-30 C waveform, as CrossNext does by default.
  cmdData(0xE0, {0x12});
  cmdData(0xE6, {0xEE});
  cmd(0xA5);
  if (!waitWhile(LOW, 3000)) return false;
  delay(10);
  // Two bits per pixel (11 = white, 00 = black), bottom row first so both
  // controllers show the same picture.
  cmd(0x10);
  uint8_t row[W / 4];
  for (int y = H - 1; y >= 0; y--) {
    const uint8_t* src = fb + y * (W / 8);
    for (int i = 0; i < W / 8; i++) {
      uint16_t out = 0;
      for (int b = 0; b < 8; b++)
        if (src[i] & (0x80 >> b)) out |= 0x3 << (14 - 2 * b);
      row[2 * i] = out >> 8;
      row[2 * i + 1] = out & 0xFF;
    }
    data(row, sizeof(row));
  }
  cmd(0x04);  // power on
  if (!waitWhile(LOW, 3000)) return false;
  cmdData(0x12, {0x00});  // refresh
  delay(20);
  if (!waitWhile(LOW, 30000)) return false;
  cmdData(0x02, {0x00});  // power off
  return waitWhile(LOW, 3000);
}

void ssd2677Sleep() { cmdData(0x07, {0xA5}); }

}  // namespace

namespace panel {

const char* name(PanelType t) {
  switch (t) {
    case PanelType::SSD1677: return "SSD1677";
    case PanelType::SSD2677: return "SSD2677";
    default: return "unknown";
  }
}

PanelProbe probe() {
  PanelProbe p;
  // Panel rail on. Release the hold that deep sleep left, or the write is ignored.
  gpio_hold_dis((gpio_num_t)EPD_POWER);
  pinMode(EPD_POWER, OUTPUT);
  digitalWrite(EPD_POWER, HIGH);
  // The SD card shares the bus: power it and deselect it so it does not hold
  // the lines, as Seeed's probe expects.
  gpio_hold_dis((gpio_num_t)SD_POWER);
  pinMode(SD_POWER, OUTPUT);
  digitalWrite(SD_POWER, HIGH);
  pinMode(SD_CS, OUTPUT);
  digitalWrite(SD_CS, HIGH);
  delay(100);

  pinMode(EPD_CS, OUTPUT);
  digitalWrite(EPD_CS, HIGH);
  pinMode(EPD_SCK, OUTPUT);
  digitalWrite(EPD_SCK, LOW);
  pinMode(EPD_DC, OUTPUT);
  digitalWrite(EPD_DC, HIGH);
  pinMode(EPD_MOSI, OUTPUT);
  pinMode(SPI_MISO, INPUT_PULLUP);
  pinMode(EPD_BUSY, INPUT);

  p.misoId = readChipId(false);
  p.sdaId = readChipId(true);
  Serial.printf("[panel] 0x70 read: MISO 0x%02X, data line 0x%02X\n", p.misoId, p.sdaId);
  if (p.misoId == SSD2677_CHIP_ID || p.sdaId == SSD2677_CHIP_ID) {
    p.guess = PanelType::SSD2677;
  } else if (!floating(p.misoId) || !floating(p.sdaId)) {
    p.guess = PanelType::SSD1677;  // something answered, and it was not an SSD2677
  } else if (lastWorking != PanelType::Unknown) {
    p.guess = lastWorking;  // the panel sometimes stays quiet just after a wake
    p.fromMemory = true;
  } else {
    p.guess = busyLooksLikeSsd2677() ? PanelType::SSD2677 : PanelType::SSD1677;
    p.fromBusy = true;
  }
  return p;
}

bool begin(PanelType type) {
  pinMode(EPD_CS, OUTPUT);
  digitalWrite(EPD_CS, HIGH);
  pinMode(EPD_DC, OUTPUT);
  pinMode(EPD_BUSY, INPUT);
  const bool ok = type == PanelType::SSD2677 ? ssd2677Begin() : ssd1677Begin();
  active = ok ? type : PanelType::Unknown;
  if (ok) lastWorking = type;
  return ok;
}

bool show(const uint8_t* fb) {
  if (active == PanelType::SSD2677) return ssd2677Show(fb);
  if (active == PanelType::SSD1677) return ssd1677Show(fb);
  return false;
}

void sleep() {
  if (active == PanelType::SSD2677) ssd2677Sleep();
  else if (active == PanelType::SSD1677) ssd1677Sleep();
  delay(10);
}

}  // namespace panel
