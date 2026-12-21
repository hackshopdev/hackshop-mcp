// Sticky Calendar - MIT licence, see LICENSE.
// Seeed reTerminal Sticky pin map. Sources, checked 2026-12-19:
//  - Seeed hardware overview:
//    https://www.seeedstudio.com/sticky/docs/en/device-guide/hardware-overview
//  - Seeed_GFX2 board config (MIT), commit 12f48b9:
//    src/board/configs/reTerminal_ePaper_Board_Configs.h
//  - CrossNext for Sticky v2.1.0-sticky.2 (MIT), BoardConfig.h STICKY profile,
//    which was brought up on real units.
#pragma once

namespace board {

// E-paper panel on SPI. The microSD card shares SCK/MOSI/MISO.
constexpr int EPD_SCK = 13;
constexpr int EPD_MOSI = 14;  // "SDI"; also the half-duplex data line for reads
constexpr int EPD_CS = 15;
constexpr int EPD_DC = 16;
constexpr int EPD_RST = 17;
constexpr int EPD_BUSY = 18;
constexpr int EPD_POWER = 47;  // EP_PWR_EN, HIGH = panel rail on
constexpr int SPI_MISO = 12;
constexpr unsigned EPD_SPI_HZ = 10000000;  // Seeed's 10 MHz; 40 MHz froze the shared bus

// microSD (SPI, shared bus).
constexpr int SD_CS = 8;
constexpr int SD_POWER = 10;  // SD_EN, HIGH = card powered

// Buttons: active low, external 10k pull-ups. OK is also the power button.
constexpr int BTN_OK = 4;
constexpr int BTN_UP = 5;
constexpr int BTN_DOWN = 6;

// Power. PWR_HOLD and PWR_LOCK keep the board on when it runs from the battery;
// driving them LOW turns the Sticky off. EN_BAT_CHGn enables the charger (LOW).
constexpr int PWR_HOLD = 45;
constexpr int PWR_LOCK = 46;
constexpr int CHARGE_ENABLE_N = 39;

// Other rails we switch off before sleeping.
constexpr int TOUCH_POWER = 42;  // GT911 enable, HIGH = on
constexpr int MIC_POWER = 38;    // PDM mic enable, HIGH = on

// BQ27220 fuel gauge on the sensor I2C bus.
constexpr int I2C_SDA = 1;
constexpr int I2C_SCL = 0;
constexpr int FUEL_GAUGE_ADDR = 0x55;
constexpr int FUEL_GAUGE_SOC_REG = 0x2C;  // state of charge, percent, 16-bit LE

constexpr int BUZZER = 48;

}  // namespace board
