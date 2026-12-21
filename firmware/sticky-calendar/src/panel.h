// Sticky Calendar - MIT licence, see LICENSE.
// The Sticky ships with one of two e-paper controllers (Seeed PCN20261111-001,
// 11 Nov 2026: SSD1677 changed to SSD2677). Both drive the same 800 x 480
// mono glass. This file finds out which one is fitted and drives it.
#pragma once
#include <stdint.h>

enum class PanelType : uint8_t { Unknown, SSD1677, SSD2677 };

struct PanelProbe {
  PanelType guess = PanelType::Unknown;
  uint8_t misoId = 0;   // command 0x70 read on MISO (Seeed's method)
  uint8_t sdaId = 0;    // command 0x70 read back on the data line (CrossNext's method)
  bool fromBusy = false;  // decided by BUSY polarity because both reads floated
  bool fromMemory = false;  // kept from before deep sleep
};

namespace panel {

// Powers the panel rail and identifies the controller. Call before SPI.begin().
PanelProbe probe();
// Initialises the given controller. False if it never became ready, which is
// what happens when the driver does not match the glass.
bool begin(PanelType type);
// Full refresh with a 1-bit, 800 x 480, MSB-first, 1 = white framebuffer.
bool show(const uint8_t* framebuffer);
// Puts the controller into deep sleep and cuts the panel rail.
void sleep();
const char* name(PanelType type);

}  // namespace panel
