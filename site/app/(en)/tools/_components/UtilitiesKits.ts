import type { HardwareKitItem } from "./HardwareKitStrip";

export const PORT_FIX_KIT: HardwareKitItem[] = [
  {
    name: "USB-C Data Sync Cable",
    estPrice: "~$8",
    why: "Fixes charge-only cables — the #1 cause of an ESP32 lighting up with no COM or /dev/cu port.",
    amazonQuery: "USB-C data sync cable braided 3ft",
    ebayQuery: "USB C data cable sync",
  },
  {
    name: "CP2102 USB-to-TTL Adapter",
    estPrice: "~$9",
    why: "Reliable Silicon Labs UART bridge for classic ESP32 boards and serial recovery without CH340 driver hassles.",
    amazonQuery: "CP2102 USB to TTL UART serial adapter 3.3V",
    ebayQuery: "CP2102 USB TTL UART 3.3V",
  },
  {
    name: "ESP32-S3 Native USB Dev Board",
    estPrice: "~$12",
    why: "Built-in native USB (303a:1001) with zero external bridge drivers required on macOS, Linux, or Windows.",
    amazonQuery: "ESP32-S3 DevKitC-1 N16R8",
    ebayQuery: "ESP32-S3 DevKitC N16R8",
    buildHref: "/muse",
    buildLabel: "Muse boards",
  },
  {
    name: "Seeed SenseCAP Watcher",
    estPrice: "~$69",
    why: "All-in-one ESP32-S3 board with screen, mic, speaker, and camera — ready for full-UI Muse gadget builds.",
    amazonQuery: "Seeed Studio SenseCAP Watcher",
    ebayQuery: "SenseCAP Watcher Seeed",
    buildHref: "/build/seeed-sensecap-watcher",
    buildLabel: "Full build plan",
  },
];

export const MUSE_STARTER_KIT: HardwareKitItem[] = [
  {
    name: "Seeed SenseCAP Watcher",
    estPrice: "~$69",
    why: "Flagship full-UI Muse gadget board with animated avatar screen, mic, speaker, camera, and PSRAM tunnel.",
    amazonQuery: "Seeed Studio SenseCAP Watcher",
    ebayQuery: "SenseCAP Watcher Seeed",
    buildHref: "/build/seeed-sensecap-watcher",
    buildLabel: "Build plan",
  },
  {
    name: "M5Stack StickC Plus2 / StickS3",
    estPrice: "~$20",
    why: "Pocket-sized Muse ESP32 board with built-in screen, battery, and push-to-talk button.",
    amazonQuery: "M5Stack StickC Plus2 ESP32",
    ebayQuery: "M5Stack StickC Plus2",
    buildHref: "/muse",
    buildLabel: "Compare boards",
  },
  {
    name: "Waveshare ESP32-S3 AMOLED",
    estPrice: "~$35",
    why: "High-contrast round AMOLED display with PSRAM — ideal for custom desk orb and voice assistant enclosures.",
    amazonQuery: "Waveshare ESP32-S3 Touch AMOLED 1.75",
    ebayQuery: "Waveshare ESP32-S3 AMOLED",
    buildHref: "/muse",
    buildLabel: "Compare boards",
  },
  {
    name: "USB-C Data Cable for Flashing",
    estPrice: "~$8",
    why: "Required for ESP-IDF 6.0.1 flashing — many phone charging cords omit the USB data lines.",
    amazonQuery: "USB-C data sync cable braided 3ft",
    ebayQuery: "USB C data cable sync",
    buildHref: "/tools/esp32-port-finder",
    buildLabel: "Port finder",
  },
];
