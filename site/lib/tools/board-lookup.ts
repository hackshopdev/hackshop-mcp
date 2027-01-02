// "Does my board run Muse?" data. The detailed ESP32 entries and their
// features come from the Muse Gadgets SDK board tables (esp32/README.md,
// esp32/devices/README.md and the per-board pages, esp32/AGENTS.md); the
// Linux entries come from linux/README.md, the Bluetooth gadgets from
// beken/README.md and zephyr/README.md. Re-read 2026-12-21 from
// meta/muse-gadget-sdk at dfff3ea. The SDK's full ESP32 board list lives in
// platforms.json (`muse-esp32.sdk_boards`); sdkIndexEntries() turns the rows
// without a detailed entry here into search results.

import type { SdkBoard } from "../platform-types";
import { cardputerFamily, earlierStickC, lessonOrderLabel } from "../core/directory-terms";

const SDK_BLOB = "https://github.com/meta/muse-gadget-sdk/blob/main";
export const SDK_REPO_URL = "https://github.com/meta/muse-gadget-sdk";
export const SDK_ESP32_README_URL = `${SDK_BLOB}/esp32/README.md`;
export const SDK_ESP32_AGENTS_URL = `${SDK_BLOB}/esp32/AGENTS.md`;
export const SDK_DEVICES_README_URL = `${SDK_BLOB}/esp32/devices/README.md`;
export const SDK_LINUX_README_URL = `${SDK_BLOB}/linux/README.md`;
export const SDK_BEKEN_README_URL = `${SDK_BLOB}/beken/README.md`;
export const SDK_ZEPHYR_README_URL = `${SDK_BLOB}/zephyr/README.md`;
/** Meta's browser installer (platforms.json `muse-esp32.web_flasher_url`). */
export const MUSE_WEB_FLASHER_URL = "https://meta.github.io/muse-gadget-sdk/";

export type SupportStatus = "supported" | "experimental" | "not-listed";
export type PortKind = "native" | "ch340" | "ch342" | "ch9102" | "cp2104-or-ch9102";
export type ShowsOn =
  | "full-ui"
  | "light"
  | "screen"
  | "e-paper"
  | "led-ring"
  | "rgb-led"
  | "eyes"
  | "linux"
  | "unknown";
export type VoiceSupport =
  | "push-to-talk"
  | "buzzer"
  | "text-replies"
  | "app-replies"
  | "spoken-replies"
  | "needs-mic"
  | "none"
  | "unknown";
export type CameraSupport = "on" | "off-by-default" | "add-on" | "unused" | "none" | "unknown";

export interface BoardEntry {
  /** URL key for ?board= */
  id: string;
  name: string;
  aliases: string[];
  /** "ble": the Bluetooth gadgets on Meta's Beken and Zephyr SDKs. */
  family: "esp32" | "linux" | "ble" | "other";
  status: SupportStatus;
  /**
   * A row of the SDK's board list that hackshop hasn't written up: the
   * result shows the SDK's own words and links to its board page.
   */
  indexOnly?: boolean;
  /** How the board reaches Muse, when it isn't Wi-Fi (the Bluetooth gadgets). */
  connection?: string;
  /** One plain sentence that answers "does it run Muse?" */
  verdict: string;
  chip?: string;
  display?: string;
  memory?: string;
  shows: ShowsOn;
  voice: VoiceSupport;
  /** "Color", "Black and white", "Six colours", or null for no images. */
  images: string | null;
  touch: boolean | null;
  camera: CameraSupport;
  /** Home-network tunnel (needs PSRAM). */
  tunnel: boolean | null;
  build: string | null;
  buildNote?: string;
  /** The SDK's command to back up the stock flash before the first Muse flash. */
  backup?: string;
  port: PortKind | null;
  flashNotes: string[];
  /** hackshop device ids that may have a /muse or /build page for this board. */
  deviceIds: string[];
  sdkUrl: string;
}

/** The chips the SDK's ESP32 board list uses (esp32/devices/README.md). */
const LISTED_CHIPS =
  "Listed ESP32 boards use an ESP32, ESP32-S3, ESP32-C3, ESP32-C5, ESP32-C6, ESP32-C61, ESP32-P4 (with an ESP32-C6 for Wi-Fi) or ESP32-S31 chip.";
/** How Muse answers (esp32/README.md, esp32/AGENTS.md, main/Kconfig.projbuild). */
export const REPLIES_TEXT =
  "Replies from Muse are text by default. Spoken replies need a text-to-speech service you add (the SDK's start_tts hook), live voice calls are an opt-in build setting (CONFIG_MUSE_REALTIME_VOICE), and on boards with PSRAM and a speaker Muse can play a short MP3 (sound.play, up to 512 KB, cut at 30 seconds).";
/** The opt-in wake word (esp32/README.md, components/muse_wakeword). */
export const WAKE_WORD_TEXT =
  "Yes, as an opt-in build: MUSE_WAKEWORD=1 adds \"Hey Muse\" on boards with PSRAM and the full screen UI (not e-paper). It has run on the SenseCAP Watcher and the ESP32-S3-BOX-3, and the reSpeaker XVF3800 and Satellite1 profiles compile it in. The web flasher's images don't include it, and listening keeps the mic on, so battery life is much shorter.";

const BACKUP_FIRST = "Back up the stock firmware before the first flash so you can go back.";
/** For boards in Meta's web flasher (platforms.json `web_flasher: true`). */
export const WEB_FLASHER_NOTE = `Install from your browser: Meta's web flasher (${MUSE_WEB_FLASHER_URL}) has this board, in Chrome or Edge on a computer. Its images don't include the "Hey Muse" wake word.`;
const CH340_PORT = "It uses a CH340 USB bridge, so the port name says usbserial, not usbmodem.";
const CH343_PORT = "It flashes through a CH343 USB bridge (1a86:55d3), not the chip's own USB.";

// Linux support and interactive token input rechecked 2026-12-31 against
// linux/README.md and linux/install.sh in meta/muse-gadget-sdk.
const LINUX_DEFAULTS = {
  family: "linux",
  status: "supported",
  shows: "linux",
  voice: "none",
  images: null,
  touch: null,
  camera: "none",
  tunnel: null,
  build: "bash install.sh --run-as USER",
  port: null,
  sdkUrl: SDK_LINUX_README_URL,
} as const;

export const BOARDS: readonly BoardEntry[] = [
  // ---- Status light boards ----
  {
    id: "esp32-c5-devkitc-1",
    name: "Espressif ESP32-C5 DevKitC-1",
    aliases: ["esp32-c5", "c5 devkitc", "c5 devkit", "esp32c5"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. It's the SDK's default board and Muse's suggested quickest start.",
    chip: "ESP32-C5",
    display: "None (RGB status light)",
    memory: "8 MB flash, 8 MB PSRAM",
    shows: "light",
    voice: "none",
    images: null,
    touch: false,
    camera: "none",
    tunnel: true,
    build: "idf.py build",
    port: "native",
    flashNotes: [
      "If the light shows green as red, its LED takes green first. Turn off the RGB order option in idf.py menuconfig and rebuild.",
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["espressif-esp32-c5-devkitc-1"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "esp32-c6-devkit",
    name: "ESP32-C6 devkit (no PSRAM)",
    aliases: ["esp32-c6", "c6 devkitc", "c6 devkit", "esp32c6", "esp32-c6-devkitc-1"],
    family: "esp32",
    status: "supported",
    verdict: "Yes, with a status light. It has no PSRAM, so there's no home-network tunnel.",
    chip: "ESP32-C6",
    display: "None (RGB status light)",
    memory: "8 MB flash or more, no PSRAM",
    shows: "light",
    voice: "none",
    images: null,
    touch: false,
    camera: "none",
    tunnel: false,
    build: "tools/board.sh c6-nopsram build",
    port: "native",
    flashNotes: [],
    deviceIds: ["espressif-esp32-c6-devkitc-1"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "esp32-s3-devkitc-1",
    name: "Espressif ESP32-S3-DevKitC-1 (N8R8)",
    aliases: ["esp32-s3", "s3 devkitc", "s3 devkit", "esp32s3", "n8r8"],
    family: "esp32",
    status: "supported",
    verdict: "Yes, with a status light and a button.",
    chip: "ESP32-S3",
    display: "None (RGB status light)",
    memory: "8 MB flash, 8 MB PSRAM",
    shows: "light",
    voice: "none",
    images: null,
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/board.sh espressif-s3-devkitc-1 build",
    port: "native",
    flashNotes: [WEB_FLASHER_NOTE],
    deviceIds: ["espressif-esp32-s3-devkitc-1"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  // ---- Status screen and e-paper boards ----
  {
    id: "ideaspark-1-9",
    name: "ideaspark ESP32 with 1.9\" display",
    aliases: ["ideaspark", "st7789", "1.9 inch", "esp32 1.9"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. It shows status and images on its screen. No PSRAM, so no home-network tunnel.",
    chip: "ESP32 (classic)",
    display: "1.9\" 170x320 LCD",
    memory: "16 MB flash, no PSRAM",
    shows: "screen",
    voice: "none",
    images: "Color",
    touch: false,
    camera: "none",
    tunnel: false,
    build: "tools/board.sh ideaspark build",
    port: "ch340",
    flashNotes: ["It uses a CH340 USB bridge, so the port name says usbserial, not usbmodem.", WEB_FLASHER_NOTE],
    deviceIds: ["ideaspark-esp32-1-9-lcd"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "waveshare-c6-lcd-1-47",
    name: "Waveshare ESP32-C6-LCD-1.47",
    aliases: ["waveshare c6 lcd", "c6 lcd 1.47", "1.47"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. It shows status and images on its screen. No PSRAM, so no home-network tunnel.",
    chip: "ESP32-C6",
    display: "1.47\" 172x320 LCD",
    memory: "4 MB flash, no PSRAM",
    shows: "screen",
    voice: "none",
    images: "Color",
    touch: false,
    camera: "none",
    tunnel: false,
    build: "tools/board.sh waveshare-c6-lcd-147 build",
    port: "native",
    flashNotes: [],
    deviceIds: ["waveshare-esp32-c6-lcd-1-47"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "esp32-2432s028-cyd",
    name: "ESP32-2432S028 Cheap Yellow Display (CYD)",
    aliases: ["cyd", "cheap yellow display", "2432s028", "2432s028r", "esp32-2432s028r", "sunton", "2.8 inch cyd"],
    family: "esp32",
    status: "experimental",
    verdict:
      "Experimental. It runs the status screen only: status and images on its 2.8\" screen. Touch isn't used, and with no PSRAM there's no home-network tunnel.",
    chip: "ESP32 (classic)",
    display: "2.8\" 240x320 LCD",
    memory: "4 MB flash, no PSRAM",
    shows: "screen",
    voice: "none",
    images: "Color",
    touch: false,
    camera: "none",
    tunnel: false,
    build: "tools/board.sh esp32-2432s028 build",
    port: "ch340",
    flashNotes: [
      CH340_PORT,
      "Its 4 MB of flash holds one app slot, so there are no over-the-air updates.",
      "Its contributor reports a band of noise along the bottom of the screen, so the bottom status bar and the bottom of large images may not show.",
    ],
    deviceIds: ["sunton-esp32-2432s028r"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "sensecap-indicator",
    name: "Seeed SenseCAP Indicator",
    aliases: ["indicator", "sensecap d1", "d1s", "d1pro", "d1 pro"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Status and images on a 4\" screen. The D1S and D1Pro also read air sensors.",
    chip: "ESP32-S3",
    display: "4\" 480x480 LCD",
    memory: "8 MB flash, 8 MB PSRAM",
    shows: "screen",
    voice: "none",
    images: "Color",
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/board.sh sensecap-indicator build",
    port: "ch340",
    flashNotes: [
      "It uses a CH340 USB bridge, so the port name says usbserial, not usbmodem.",
      "The air sensors need Seeed's stock RP2040 firmware. Temperature and humidity come from the Grove AHT20 in the box; plug it in.",
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["seeed-sensecap-indicator"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "reterminal-e1001",
    name: "Seeed reTerminal E1001",
    aliases: ["e1001", "reterminal", "7.5 e-paper", "epaper", "e-ink"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Status and black-and-white images on a 7.5\" e-paper screen.",
    chip: "ESP32-S3",
    display: "7.5\" 800x480 black and white e-paper",
    memory: "32 MB flash, 8 MB PSRAM",
    shows: "e-paper",
    voice: "none",
    images: "Black and white",
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/board.sh reterminal-e1001 build",
    port: "ch340",
    flashNotes: [
      "It uses a CH340 USB bridge, so the port name says usbserial, not usbmodem.",
      "Each screen refresh takes a second or two.",
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["seeed-reterminal-e1001"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "reterminal-e1002",
    name: "Seeed reTerminal E1002",
    aliases: ["e1002", "reterminal color", "spectra 6", "7.3 e-paper", "color e-paper"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Status and six-colour images on a 7.3\" e-paper screen.",
    chip: "ESP32-S3",
    display: "7.3\" 800x480 six-colour e-paper (E Ink Spectra 6)",
    memory: "32 MB flash, 8 MB PSRAM",
    shows: "e-paper",
    voice: "none",
    images: "Six colours",
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/board.sh reterminal-e1002 build",
    port: "ch340",
    flashNotes: [
      "It uses a CH340 USB bridge, so the port name says usbserial, not usbmodem.",
      "Each screen refresh takes about 30 seconds and flashes. That's normal.",
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["seeed-reterminal-e1002"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "reterminal-e1003",
    name: "Seeed reTerminal E1003",
    aliases: ["e1003", "reterminal e1003", "10.3 e-paper", "10.3 inch e-paper", "it8951"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Status and images on a 10.3\" e-paper screen, in black and white or 16 grays.",
    chip: "ESP32-S3",
    display: "10.3\" 1872x1404 e-paper (IT8951), black and white or 16 gray levels",
    memory: "32 MB flash, 8 MB PSRAM",
    shows: "e-paper",
    voice: "none",
    images: "Black and white, or 16 grays",
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/board.sh reterminal-e1003 build",
    port: "ch340",
    flashNotes: [
      "It uses a CH340K USB bridge, so the port name says usbserial, not usbmodem.",
      "Press the green button to confirm pairing.",
      "The SDK marks its home-network tunnel and battery percent as unverified.",
    ],
    deviceIds: ["seeed-reterminal-e1003"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "reterminal-sticky",
    name: "Seeed reTerminal Sticky",
    aliases: ["sticky", "reterminal sticky", "3.97 e-paper", "3.97 inch e-paper"],
    family: "esp32",
    status: "experimental",
    verdict:
      "Experimental. An e-paper UI with touch and voice notes on the AI button, checked on one unit. It has no speaker, so replies are text.",
    chip: "ESP32-S3",
    display: "3.97\" e-paper (SSD1677 or SSD2677), portrait 480x800, touch",
    memory: "32 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Four grays",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/board.sh reterminal-sticky build",
    port: null,
    flashNotes: [
      "Back up the factory firmware and any device-specific data before flashing.",
      CH343_PORT,
      "It also reads temperature and humidity (SHT40). The SDK marks its home-network tunnel as unverified.",
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["seeed-reterminal-sticky"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  // ---- Voice boards without a screen ----
  {
    id: "home-assistant-voice-pe",
    name: "Home Assistant Voice Preview Edition",
    aliases: ["voice pe", "ha voice", "home assistant voice", "voice preview"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Status on the LED ring, push-to-talk on the centre button, and the dial sets the volume.",
    chip: "ESP32-S3 (plus an XMOS audio chip)",
    display: "None (12-LED ring)",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "led-ring",
    voice: "app-replies",
    images: null,
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/board.sh home-assistant-voice build",
    port: "native",
    flashNotes: [
      "Flash the ESP32-S3 only, through its own USB port (/dev/cu.usbmodem* on a Mac). Never reflash the XMOS audio chip.",
      "The centre button is push-to-talk. Turn the mute switch on to get its setup role back (pairing and the 5-second reset).",
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["home-assistant-voice-pe"],
    sdkUrl: SDK_ESP32_AGENTS_URL,
  },
  {
    id: "respeaker-lite",
    name: "Seeed reSpeaker Lite with XIAO ESP32-S3",
    aliases: ["respeaker", "xiao esp32-s3", "xiao s3", "respeaker lite"],
    family: "esp32",
    status: "experimental",
    verdict: "Experimental. A single RGB LED and push-to-talk on the XIAO's BOOT button.",
    chip: "ESP32-S3 (XIAO)",
    display: "None (single RGB LED)",
    memory: "8 MB flash, 8 MB PSRAM",
    shows: "rgb-led",
    voice: "app-replies",
    images: null,
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/board.sh seeed-respeaker-lite build",
    buildNote: "Follow the SDK's reSpeaker Lite setup page first.",
    port: "native",
    flashNotes: [
      "The XMOS chip needs Seeed's 16 kHz I2S firmware v1.0.9. The SDK's setup page covers it.",
      "Speaker playback, the mute toggle and setup reset aren't verified on hardware yet.",
    ],
    deviceIds: ["seeed-respeaker-lite-xiao-esp32s3", "seeed-respeaker-lite"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  // ---- Full on-screen UI ----
  {
    id: "waveshare-amoled-1-75c",
    name: "Waveshare ESP32-S3-Touch-AMOLED-1.75C",
    aliases: ["waveshare 1.75c", "amoled 1.75c", "round amoled", "1.75c"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. It runs the full UI: avatar, push-to-talk and settings on a round touch screen.",
    chip: "ESP32-S3",
    display: "1.75\" 466x466 round AMOLED, touch",
    memory: "32 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build s3",
    port: "native",
    flashNotes: [WEB_FLASHER_NOTE],
    deviceIds: ["waveshare-esp32-s3-touch-amoled-1-75c"],
    sdkUrl: SDK_ESP32_AGENTS_URL,
  },
  {
    id: "waveshare-amoled-1-75",
    name: "Waveshare ESP32-S3-Touch-AMOLED-1.75",
    aliases: ["waveshare 1.75", "amoled 1.75"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. It runs the full UI on a round touch screen.",
    chip: "ESP32-S3",
    display: "1.75\" 466x466 round AMOLED, touch",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build s3n",
    port: "native",
    flashNotes: ["Not the same as the 1.75C. Check the model name on the box before you build.", WEB_FLASHER_NOTE],
    deviceIds: ["waveshare-esp32-s3-touch-amoled-1-75"],
    sdkUrl: SDK_ESP32_AGENTS_URL,
  },
  {
    id: "esp32-s3-box-3",
    name: "Espressif ESP32-S3-BOX-3",
    aliases: ["box-3", "box3", "s3 box", "esp box"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Full UI with touch, push-to-talk on BOOT/CONFIG and settings.",
    chip: "ESP32-S3",
    display: "2.4\" 320x240 LCD, touch",
    memory: "16 MB flash, 16 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build box3",
    buildNote: "The SDK's BOX-3 setup page also has PowerShell build and flash commands.",
    port: "native",
    flashNotes: [WEB_FLASHER_NOTE],
    deviceIds: ["espressif-esp32-s3-box-3"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "aipi-lite",
    name: "AIPI Lite",
    aliases: ["aipi", "ai pi", "aipi lite"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Full UI with push-to-talk and a two-button menu.",
    chip: "ESP32-S3",
    display: "128x128 LCD",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build aipi",
    port: "native",
    flashNotes: [WEB_FLASHER_NOTE],
    deviceIds: ["aipi-lite"],
    sdkUrl: SDK_ESP32_AGENTS_URL,
  },
  {
    id: "waveshare-c6-amoled-1-8",
    name: "Waveshare ESP32-C6-Touch-AMOLED-1.8",
    aliases: ["waveshare c6 1.8", "c6 amoled", "amoled 1.8", "1.8"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Full UI, but with no PSRAM its voice notes go over the control session and replies scroll past as text.",
    chip: "ESP32-C6",
    display: "1.8\" 368x448 AMOLED, touch",
    memory: "16 MB flash, no PSRAM",
    shows: "full-ui",
    voice: "text-replies",
    images: null,
    touch: true,
    camera: "none",
    tunnel: false,
    build: "tools/muse/board.sh build c6",
    port: "native",
    flashNotes: [],
    deviceIds: ["waveshare-esp32-c6-touch-amoled-1-8"],
    sdkUrl: SDK_ESP32_AGENTS_URL,
  },
  {
    id: "sensecap-watcher",
    name: "Seeed SenseCAP Watcher",
    aliases: ["watcher", "sensecap watcher", "w1-a", "himax"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Full UI on a round touch screen, and Muse can use its camera once you turn it on.",
    chip: "ESP32-S3",
    display: "1.45\" 412x412 round LCD, touch",
    memory: "32 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "off-by-default",
    tunnel: true,
    build: "tools/muse/board.sh build watcher",
    backup: "tools/flash_backup.py watcher-nvsfactory --paced --chip esp32s3 -p PORT 0x9000 0x32000",
    buildNote: "Flash it only with tools/muse/board.sh flash watcher. Plain esptool fails on its USB bridge.",
    port: "ch342",
    flashNotes: [
      "Back up its factory data first. Muse overwrites the nvsfactory partition at 0x9000, and it's unique to each Watcher.",
      "Its USB-C port shows up as two ports. Use the second one, whose name ends in 3. The first is the Himax camera chip.",
      "A flash shows nothing for about three minutes. Don't interrupt it, or the board won't boot until a flash succeeds.",
      "If plain esptool already failed with 0107 or 0105, it erased the bootloader. The board is not bricked: flash again with the SDK's paced tool.",
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["seeed-sensecap-watcher"],
    sdkUrl: SDK_ESP32_AGENTS_URL,
  },
  {
    id: "cardputer-adv",
    name: "M5Stack Cardputer ADV",
    aliases: ["cardputer adv", "m5 cardputer adv"],
    family: "esp32",
    status: "experimental",
    verdict: "Experimental. Full UI with keyboard controls; voice notes get text replies. No images or home-network tunnel.",
    chip: "ESP32-S3",
    display: "1.14\" 240x135 LCD",
    memory: "8 MB flash, no PSRAM",
    shows: "full-ui",
    voice: "text-replies",
    images: null,
    touch: false,
    camera: "none",
    tunnel: false,
    build: "tools/muse/board.sh build cardputer-adv",
    backup: "tools/flash_backup.py cardputer-adv --chip esp32s3 -p PORT 0 0x800000",
    port: "native",
    flashNotes: [
      "To enter download mode: switch it off, hold GO while you plug in USB, then let go.",
      `${BACKUP_FIRST} It has 8 MB of flash.`,
    ],
    deviceIds: ["m5stack-cardputer-adv"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "sticks3",
    name: "M5Stack StickS3",
    aliases: ["sticks3", "stick s3", "m5stick s3", "m5sticks3"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Full UI with push-to-talk on the front button and a menu on the side button.",
    chip: "ESP32-S3",
    display: "1.14\" 135x240 LCD",
    memory: "8 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build sticks3",
    backup: "tools/flash_backup.py sticks3 --chip esp32s3 -p PORT --after no-reset 0 0x800000",
    port: "native",
    flashNotes: [
      "First flash only: it ships with UiFlow2, which turns off the chip's USB serial port, and it has no BOOT button. Paste the SDK's REPL snippet to turn USB serial back on.",
      "Pass --after no-reset to esptool until Muse is on, and back up the full 8 MB first (the backup command here does both).",
      "Later flashes need none of this.",
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["m5stack-sticks3"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "stopwatch",
    name: "M5Stack StopWatch",
    aliases: ["stopwatch", "m5 stopwatch"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. The round touch AMOLED supports the full Muse UI. Hold blue to talk on the standard Wi-Fi build, or yellow on a live-call or BLE build.",
    chip: "ESP32-S3",
    display: "1.75\" 466x466 round AMOLED, touch",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build stopwatch",
    port: "native",
    flashNotes: ["It uses the chip's own USB port, so flashing needs nothing special.", WEB_FLASHER_NOTE],
    deviceIds: ["m5stack-stopwatch"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "cores3",
    name: "M5Stack CoreS3",
    aliases: ["cores3", "core s3", "m5 cores3"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Full UI with touch, and push-to-talk on the PWR button.",
    chip: "ESP32-S3",
    display: "2\" 320x240 LCD, touch",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "unused",
    tunnel: true,
    build: "tools/muse/board.sh build cores3",
    port: "native",
    flashNotes: ["If esptool can't connect, hold RST for 3 seconds until the green LED lights. That enters the bootloader.", WEB_FLASHER_NOTE],
    deviceIds: ["m5stack-cores3"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "m5stack-stackchan",
    name: "M5Stack Stack-Chan",
    aliases: ["stack-chan", "stackchan", "stack chan", "m5 stack-chan", "stackchan robot"],
    family: "esp32",
    status: "supported",
    verdict:
      "Yes. Full UI with touch and PWR push-to-talk, and the robot head nods and turns as Muse listens, thinks and speaks.",
    chip: "ESP32-S3 (M5Stack CoreS3)",
    display: "2\" 320x240 LCD, touch, on a pan/tilt base",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "unused",
    tunnel: true,
    build: "tools/muse/board.sh build stackchan",
    port: "native",
    flashNotes: [
      "Plug the cable into the base's USB-C port, so it doesn't pull against the head's motors.",
      "If it doesn't restart into the bootloader, hold RST (next to the microSD slot) for 3 seconds until the green LED lights.",
    ],
    deviceIds: ["m5stack-stackchan"],
    sdkUrl: `${SDK_BLOB}/esp32/devices/m5stack-stackchan.md`,
  },
  {
    id: "jc3248w535",
    name: "Guition JC3248W535",
    aliases: ["guition", "jc3248", "jc3248w535c", "3.5 inch"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Full UI with touch and a speaker. Push-to-talk needs a PDM or I2S microphone you add.",
    chip: "ESP32-S3",
    display: "3.5\" 320x480 IPS LCD, touch",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "needs-mic",
    images: "Color",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build jc3248w535",
    backup: "tools/flash_backup.py jc3248w535 --chip esp32s3 -p PORT 0 0x1000000",
    port: "native",
    flashNotes: [
      "It has no microphone. Push-to-talk records silence until you wire in a PDM mic (such as an MP34DT05) or an I2S mic (such as an INMP441) and pick it in menuconfig.",
      BACKUP_FIRST,
    ],
    deviceIds: ["guition-jc3248w535"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "waveshare-s3-touch-lcd-7",
    name: "Waveshare ESP32-S3-Touch-LCD-7",
    aliases: ["lcd7", "lcd-7", "waveshare lcd 7", "waveshare 7 inch", "s3 touch lcd 7", "esp32-s3-touch-lcd-7"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. The full UI and images on a 7\" touch screen. It has no built-in audio, so there's no push-to-talk.",
    chip: "ESP32-S3",
    display: "7\" 800x480 RGB LCD, touch",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "none",
    images: "Color",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build lcd7",
    port: null,
    flashNotes: [CH343_PORT, "BOOT is for flashing only. Settings open on the touch screen."],
    deviceIds: ["waveshare-esp32-s3-touch-lcd-7"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "waveshare-p4-touch-lcd-3-5",
    name: "Waveshare ESP32-P4-WIFI6-Touch-LCD-3.5",
    aliases: ["p4 lcd 3.5", "p4lcd35", "p4 3.5", "esp32-p4 3.5", "esp32-p4-wifi6-touch-lcd-3.5"],
    family: "esp32",
    status: "supported",
    verdict:
      "Yes. Full UI on a 3.5\" touch screen with push-to-talk on BOOT. Wi-Fi and Bluetooth run on its ESP32-C6, and an add-on camera module can take photos.",
    chip: "ESP32-P4 (plus an ESP32-C6 for Wi-Fi and Bluetooth)",
    display: "3.5\" 320x480 LCD, touch",
    memory: "16 MB flash, 32 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "add-on",
    tunnel: true,
    build: "tools/muse/board.sh build p4lcd35",
    buildNote: "For photos, add an OV5647 module on the MIPI-CSI connector and build with the SDK's camera overlay.",
    port: null,
    flashNotes: [
      "The ESP32-C6 has to run ESP-Hosted 2.12 (the SDK tested 2.12.13). One that shipped older failed Bluetooth pairing until it was updated once from the P4, as the SDK's setup page shows.",
      "The build targets P4 silicon v3.x. Boards with v1.x silicon need other build settings, which the SDK hasn't tested.",
      CH343_PORT,
    ],
    deviceIds: ["waveshare-esp32-p4-wifi6-touch-lcd-3-5"],
    sdkUrl: `${SDK_BLOB}/esp32/devices/waveshare-p4-lcd35.md`,
  },
  {
    id: "waveshare-p4-touch-lcd-4-3",
    name: "Waveshare ESP32-P4-WIFI6-Touch-LCD-4.3",
    aliases: ["p4 lcd 4.3", "p4lcd43", "p4 4.3", "esp32-p4 4.3", "esp32-p4-wifi6-touch-lcd-4.3"],
    family: "esp32",
    status: "experimental",
    verdict:
      "Experimental. Full UI on a 4.3\" portrait touch screen, with push-to-talk on BOOT or the on-screen mic. Images and over-the-air updates are unverified.",
    chip: "ESP32-P4 (plus an ESP32-C6 for Wi-Fi and Bluetooth)",
    display: "4.3\" 480x800 MIPI-DSI LCD (ST7701), touch",
    memory: "32 MB flash (Muse uses 16 MB), 32 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color (unverified)",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build p4lcd43",
    port: null,
    flashNotes: [
      "As on the 3.5, the ESP32-C6 needs ESP-Hosted 2.12.13 before Wi-Fi and Bluetooth work.",
      "Its POWER button isn't wired to the chip, so Muse can't switch the board off, and on USB the battery percentage reads near 100%.",
      CH343_PORT,
    ],
    deviceIds: ["waveshare-esp32-p4-wifi6-touch-lcd-4-3"],
    sdkUrl: `${SDK_BLOB}/esp32/devices/waveshare-p4-lcd43.md`,
  },
  {
    id: "stickc-plus2",
    name: "M5Stack StickC Plus2",
    aliases: ["stickc plus2", "m5stickc plus2", "m5stickc+2", "stickc+2", "plus2"],
    family: "esp32",
    status: "supported",
    verdict: "Yes, with the full UI. M5Stack lists it as end of life, and it speaks through a small buzzer.",
    chip: "ESP32 (classic)",
    display: "1.14\" 135x240 LCD",
    memory: "8 MB flash, 2 MB PSRAM",
    shows: "full-ui",
    voice: "buzzer",
    images: "Color",
    touch: false,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build plus2",
    backup: "tools/flash_backup.py plus2 --chip esp32 -p PORT -b 230400 0 0x800000",
    port: "ch9102",
    flashNotes: [
      "Its CH9102 USB bridge drops out above 230400 baud. The SDK's flash script uses 230400.",
      `${BACKUP_FIRST} It ships with M5Stack's factory firmware.`,
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["m5stack-stickc-plus2"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "core2",
    name: "M5Stack Core2 (v1.0)",
    aliases: ["core2", "core 2", "m5 core2"],
    family: "esp32",
    status: "supported",
    verdict: "Yes, v1.0 only. Full UI with push-to-talk on the touch strip. The v1.1 (AXP2101) isn't supported.",
    chip: "ESP32 (classic)",
    display: "2.0\" 320x240 touch LCD",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build core2",
    backup: "tools/flash_backup.py core2 --chip esp32 -p PORT -b 230400 0 0x1000000",
    port: "cp2104-or-ch9102",
    flashNotes: [
      "Check the revision on the back sticker or the board. Only v1.0 (AXP192) works.",
      "Its USB bridge is a CP2104 or CH9102F, so the SDK flashes it at 230400 baud.",
      BACKUP_FIRST,
      WEB_FLASHER_NOTE,
    ],
    deviceIds: ["m5stack-core2-v1-0", "m5stack-core2"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "freenove-fnk0104b",
    name: "Freenove FNK0104B",
    aliases: ["freenove", "fnk0104b", "fnk0104"],
    family: "esp32",
    status: "supported",
    verdict: "Yes. Full UI with touch and push-to-talk on BOOT.",
    chip: "ESP32-S3",
    display: "2.8\" 240x320 LCD, touch",
    memory: "16 MB flash, 8 MB PSRAM",
    shows: "full-ui",
    voice: "push-to-talk",
    images: "Color",
    touch: true,
    camera: "none",
    tunnel: true,
    build: "tools/muse/board.sh build fnk0104b",
    port: null,
    flashNotes: [],
    deviceIds: ["freenove-fnk0104b"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  // ---- Bluetooth gadgets: Meta's Beken and Zephyr SDKs ----
  {
    id: "beken-bk7258-ai-toy",
    name: "Beken BK7258 AI Toy dev board",
    aliases: ["bk7258", "beken", "beken ai toy", "ai toy dev board", "aidk ai toy", "bk7258-dev-board"],
    family: "ble",
    status: "experimental",
    verdict:
      "Experimental, on Meta's separate Beken SDK. Hold a key and talk: Muse answers out loud over Bluetooth while two round screens act as its eyes, and it can take photos.",
    connection: "The Muse app over Bluetooth LE. On Wi-Fi it also holds its own Muse session",
    chip: "Beken BK7258",
    display: "Two 160x160 round LCDs (the avatar's eyes)",
    memory: "8 MB flash, 16 MB PSRAM",
    shows: "eyes",
    voice: "spoken-replies",
    images: null,
    touch: false,
    camera: "on",
    tunnel: null,
    build: "cd beken && tools/fetch_sdk.sh ~/beken-sdk && export BEKEN_SDK_ROOT=~/beken-sdk && tools/build.sh",
    buildNote: "It builds on a Linux x86_64 computer only and flashes with Beken's own closed tool, BKFIL.",
    backup: "python3 tools/bkflash.py --port /dev/ttyUSB0 dump stock.bin",
    port: null,
    flashNotes: [
      "Bluetooth gadget support is experimental while the Muse apps gate it. Turn on Allow community devices in the Muse app (Settings > Devices, under Developer mode).",
      "Copy the SD card's files off first: the first boot formats the board's 128 MB SD NAND, and the flash backup doesn't cover it.",
      "Flash, back up and set the token on the USB TO UART port, a CH340 bridge. Press RST when a tool waits for the chip.",
    ],
    deviceIds: ["beken-bk7258-ai-toy-dev-board"],
    sdkUrl: SDK_BEKEN_README_URL,
  },
  {
    id: "seeed-xiao-nrf54l15-sense",
    name: "Seeed XIAO nRF54L15 Sense",
    aliases: ["nrf54l15", "xiao nrf54l15", "xiao nrf54", "nrf54", "zephyr"],
    family: "ble",
    status: "experimental",
    verdict:
      "Experimental, on Meta's separate Zephyr SDK. A thumb-size push-to-talk Bluetooth gadget: hold the button and it streams your voice to the Muse app. No Wi-Fi, screen or speaker.",
    connection: "The Muse app over Bluetooth LE. No Wi-Fi",
    chip: "Nordic nRF54L15",
    display: "None (one LED)",
    shows: "light",
    voice: "app-replies",
    images: null,
    touch: false,
    camera: "none",
    tunnel: null,
    build:
      "west build --sysbuild -b xiao_nrf54l15/nrf54l15/cpuapp path/to/muse-gadget-sdk/zephyr -d build-xiao -- -DEXTRA_CONF_FILE=$HOME/.config/muse-gadgets/zephyr-sdk-token.conf -DSB_EXTRA_CONF_FILE=sysbuild-dev.conf",
    buildNote:
      "Set up Zephyr v4.4.2 and Zephyr SDK 1.0.1 first, and keep your token in that conf file, never on the command line. Then flash with tools/flash_hex.py and pyocd flash -t nrf54l.",
    port: null,
    flashNotes: [
      "Bluetooth gadget support is experimental while the Muse apps gate it. Turn on Allow community devices in the Muse app (Settings > Devices, under Developer mode).",
      "Get the Sense variant: it has the microphone. The plain XIAO nRF54L15 builds too, but sends a test tone.",
      "With no phone around it can keep about 90 seconds of clips. A firmware update drops them, so let the app download them first.",
    ],
    deviceIds: ["seeed-xiao-nrf54l15-sense"],
    sdkUrl: SDK_ZEPHYR_README_URL,
  },
  // ---- Linux SDK ----
  {
    ...LINUX_DEFAULTS,
    id: "raspberry-pi-5",
    name: "Raspberry Pi 5",
    aliases: ["pi 5", "pi5", "rpi 5", "rpi5"],
    verdict: "Yes, through the Linux SDK. Muse can run commands and move files on it.",
    chip: "Broadcom BCM2712, Bluetooth 5.0",
    flashNotes: [],
    deviceIds: ["raspberry-pi-5"],
  },
  {
    ...LINUX_DEFAULTS,
    id: "raspberry-pi-4",
    name: "Raspberry Pi 4 Model B",
    aliases: ["pi 4", "pi4", "rpi 4", "rpi4", "raspberry pi 4b"],
    verdict: "Yes, through the Linux SDK.",
    flashNotes: [],
    deviceIds: ["raspberry-pi-4b"],
  },
  {
    ...LINUX_DEFAULTS,
    id: "raspberry-pi-3b-plus",
    name: "Raspberry Pi 3 Model B+",
    aliases: ["pi 3b+", "pi 3b plus", "pi 3 model b plus", "3b+", "3b plus"],
    verdict: "Yes, the 3B+ is on the Linux SDK's list.",
    flashNotes: [],
    deviceIds: [],
  },
  {
    ...LINUX_DEFAULTS,
    id: "raspberry-pi-zero-2w",
    name: "Raspberry Pi Zero 2 W",
    aliases: ["zero 2 w", "zero 2w", "zero2w"],
    verdict: "Yes, through the Linux SDK. Check that the board says Zero 2 W.",
    chip: "RP3A0, Bluetooth 4.2/BLE",
    flashNotes: [],
    deviceIds: ["raspberry-pi-zero-2w"],
  },
  {
    ...LINUX_DEFAULTS,
    id: "raspberry-pi-zero-w",
    name: "Raspberry Pi Zero W",
    aliases: ["zero w", "original zero w", "original raspberry pi zero w", "pi zero w original", "pi zero w 初代", "初代 raspberry pi zero w"],
    verdict: "Yes. The original Zero W requires 32-bit Raspberry Pi OS.",
    chip: "ARMv6",
    flashNotes: [],
    deviceIds: [],
  },
  {
    ...LINUX_DEFAULTS,
    id: "linux-computer",
    name: "Other Linux computer (mini PC, thin client, NUC)",
    aliases: [
      "linux",
      "mini pc",
      "thin client",
      "nuc",
      "intel nuc",
      "dell wyse",
      "wyse 5070",
      "hp t620",
      "thinkcentre",
      "ubuntu",
      "debian",
      "server",
      "homelab",
    ],
    verdict: "Check that your machine has Bluetooth LE and a supported Linux distribution.",
    flashNotes: [
      "No Bluetooth LE? A USB Bluetooth LE adapter adds it. Pairing happens over Bluetooth.",
    ],
    deviceIds: ["dell-wyse-5070", "hp-t620-plus", "intel-nuc", "lenovo-thinkcentre-tiny"],
  },
  // ---- Popular boards that are not on the list ----
  {
    id: "esp32-devkitc-wroom",
    name: "ESP32 DevKitC (ESP32-WROOM-32E) and other classic ESP32 boards",
    aliases: ["esp32 devkit", "wroom", "wroom-32", "esp32-wroom-32e", "nodemcu-32s", "esp32 dev module", "devkit v1"],
    family: "other",
    status: "not-listed",
    verdict:
      "Not on the list. The SDK does run on other classic ESP32 boards (the ideaspark, the CYD, the StickC Plus2 and the Core2 among them), and its devices README shows how to add a board.",
    chip: "ESP32 (classic)",
    shows: "unknown",
    voice: "unknown",
    images: null,
    touch: null,
    camera: "unknown",
    tunnel: null,
    build: null,
    port: null,
    flashNotes: [],
    deviceIds: ["esp32-devkit-c"],
    sdkUrl: SDK_DEVICES_README_URL,
  },
  {
    id: "other-esp32-chips",
    name: "ESP32-S2, ESP32-H2 or ESP32-C2 boards, or an unlisted ESP32-C3 board",
    aliases: ["esp32-s2", "s2", "esp32-h2", "h2", "esp32-c2", "c2", "supermini", "xiao esp32c3"],
    family: "other",
    status: "not-listed",
    verdict:
      `Not on the list. ${LISTED_CHIPS} Two ESP32-C3 boards are listed (the one with a 0.42" OLED and the FoloToy AI Passport), but not the SuperMini or the XIAO ESP32C3.`,
    shows: "unknown",
    voice: "unknown",
    images: null,
    touch: null,
    camera: "unknown",
    tunnel: null,
    build: null,
    port: null,
    flashNotes: [],
    deviceIds: [],
    sdkUrl: SDK_ESP32_README_URL,
  },
];

export const UNKNOWN_BOARD_CHECKS: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: "The chip",
    body: `${LISTED_CHIPS} Meta's separate Beken and Zephyr SDKs add the BK7258 and the nRF54L15. The chip name is printed on the metal shield or in the seller's specs.`,
  },
  {
    title: "PSRAM",
    body: "Boards without PSRAM can't run the home-network tunnel, and the full UI holds images in PSRAM. Look for \"R8\" or \"8 MB PSRAM\" in the specs.",
  },
  {
    title: "Flash size",
    body: "Boards with the full UI usually have 16 MB of flash or more. A few 8 MB boards, such as the StickS3, StickC Plus2 and Cardputer ADV, use a special 8 MB layout.",
  },
  {
    title: "Screen and audio",
    body: `A new kind of display, or running the full avatar UI, needs code as well as settings. Push-to-talk needs a microphone. ${REPLIES_TEXT}`,
  },
  {
    title: "A Linux computer instead?",
    body: "Any Linux computer with Bluetooth LE can run the Linux SDK: Raspberry Pi OS Bullseye+, Debian 11+ or Ubuntu 22.04+.",
  },
];

export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ラズ(?:ベリー)?パイ|らず(?:べりー)?ぱい/g, " raspberry pi ")
    .replace(/ゼロ/g, " zero ")
    .replace(/エムファイブスタック|m5スタック/g, " m5stack ")
    .replace(/スタック[・ -]?(?:チャン|ちゃん)|すたっくちゃん/g, " stackchan ")
    .replace(/ストップウ[ォオ]ッチ/g, " stopwatch ")
    .replace(/["'′″”]/g, "")
    // Leave unrecognized Japanese in the query. Dropping it made an
    // unknown search indistinguishable from pressing Browse all.
    .replace(/[^a-z0-9.+ぁ-ヿ一-鿿]+/g, " ")
    .trim()
    .replace(/^(?:raspberry\s*pi|rpi|pi)(?=$|\s|\d|zero)\s*/, "raspberry pi ")
    .trim();
}

function compact(text: string): string {
  // Preserve the decimal point. A 17.5 display must not match a 1.75.
  return normalize(text).replace(/\s+/g, "");
}

function haystacks(entry: BoardEntry): string[] {
  return [entry.name, entry.id, ...entry.aliases].map(normalize);
}

// Manufacturer codes are complete labels, never fuzzy aliases. In particular
// K016-P is a StickC Plus and K132 is the original Cardputer.
// https://docs.m5stack.com/en/core/StickC-Plus
// https://docs.m5stack.com/en/core/Cardputer
const printedCodes = new Map([
  ["sticks3", "K150"],
  ["stickc-plus2", "K016-P2"],
  ["stopwatch", "C152"],
  ["cardputer-adv", "K132-ADV"],
  ["sdk-m5stack-cardputer-v1-1", "K132-V11"],
  ["m5stack-stackchan", "K151"],
]);

export function boardMarking(entry: BoardEntry): string | undefined {
  return printedCodes.get(entry.id);
}

const packageEntries = new Map([
  ["m5stack-cardputer-adv", "cardputer-adv"],
  ["m5stack-cardputer-v1-1", "sdk-m5stack-cardputer-v1-1"],
  ["m5stack-stopwatch", "stopwatch"],
  ["m5stack-stackchan", "m5stack-stackchan"],
]);

function markedBoard(query: string): string | null | undefined {
  const id = lessonOrderLabel(query);
  if (id !== undefined) return id === null ? null : packageEntries.get(id);
  const k = normalize(query).replace(/\s+/g, "").replace(/^m5stack/, "");
  if (/^(?:(?:m5)?sticks3)?k150$|^k150(?:m5)?sticks3$/.test(k)) return "sticks3";
  if (/^(?:(?:m5)?stickc(?:plus|\+)2)?k016p2$|^k016p2(?:m5)?stickc(?:plus|\+)2$/.test(k)) return "stickc-plus2";
  if (/k016|k150/.test(k) || earlierStickC(query)) return null;
}

function requiresExactModel(entry: BoardEntry, query: string): boolean {
  return printedCodes.has(entry.id) || entry.id.startsWith("raspberry-pi-")
    || /[ぁ-ヿ一-鿿]|\d\.\d|\b(?:lcd|oled|amoled|epaper|e\d{4})\b/.test(normalize(query));
}

/** Score how well a query matches a board. 0 means no match. */
export function matchScore(entry: BoardEntry, query: string): number {
  const q = normalize(query);
  if (!q) return 0;
  const marked = markedBoard(query);
  if (marked !== undefined) return marked === entry.id ? 100 : 0;
  if (cardputerFamily(query) || q === "m5 cardputer") {
    return entry.id === "cardputer-adv" || entry.id === "sdk-m5stack-cardputer-v1-1" ? 70 : 0;
  }
  const qc = compact(query);
  const hay = haystacks(entry);
  let score = 0;
  for (const text of hay) {
    if (text === q) return 100;
    if (compact(text) === qc) score = Math.max(score, 95);
  }
  if (score) return score;
  if (q.startsWith("raspberry pi")) {
    // Keep incomplete names useful for suggestions without dropping a
    // one-digit model number or matching another family.
    return hay.some(text => compact(text).startsWith(qc)) ? 70 : 0;
  }
  // An ESP32-S3 chip match cannot substitute for a panel. A partial
  // measurement may suggest both 1.85B and 1.85C until the suffix is typed.
  const panel = q.match(/\b(?:lcd|oled|amoled|epaper)\b/)?.[0];
  const size = q.match(/\d+\.\d+[a-z]?(?=\b|inch)/)?.[0];
  if (panel || size) {
    const specs = normalize(entry.name + " " + (entry.display ?? ""));
    if (panel && !specs.split(" ").includes(panel)) return 0;
    if (size && !specs.includes(size)) return 0;
  }
  // A known name or alias inside a longer query ("seeed sensecap watcher w1-a").
  // Longer aliases are more specific, so they score higher.
  const padded = ` ${q} `;
  for (const text of [entry.name, ...entry.aliases].map(normalize)) {
    if (text && padded.includes(` ${text} `)) score = Math.max(score, 60 + Math.min(text.length, 34));
  }
  if (hay.some((text) => text.startsWith(q))) score = Math.max(score, 70);
  if (hay.some((text) => text.includes(q))) score = Math.max(score, 60);
  if (qc.length >= 3 && hay.some((text) => compact(text).includes(qc))) score = Math.max(score, 55);
  if (score > 0) return score;
  const tokens = q.split(" ").filter((token) => token.length > 1);
  if (tokens.length === 0) return 0;
  const joined = hay.join(" ");
  const hits = tokens.filter((token) => joined.includes(token)).length;
  return hits === tokens.length ? 40 + Math.min(tokens.length, 5) : 0;
}

/** Boards that match the query, best first. Empty query returns every board. */
export function searchBoards(query: string, boards: readonly BoardEntry[] = BOARDS): BoardEntry[] {
  if (!query.trim()) return [...boards];
  if (!normalize(query)) return [];
  // On a tie, a board on the SDK's lists beats a "not listed" catch-all.
  const unlisted = (entry: BoardEntry) => (entry.status === "not-listed" ? 1 : 0);
  return boards
    .map((entry, index) => ({ entry, index, score: matchScore(entry, query) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || unlisted(a.entry) - unlisted(b.entry) || a.index - b.index)
    .map((row) => row.entry);
}

/**
 * The board a query names for certain, or null when the person should choose.
 * "raspberry pi 2" must not answer for the Pi 5, nor "esp32" for one of the
 * many ESP32 boards.
 */
export function sureMatch(query: string, boards: readonly BoardEntry[] = BOARDS): BoardEntry | null {
  const [top, next] = searchBoards(query, boards);
  if (!top) return null;
  const score = matchScore(top, query);
  if (score >= 95) return next && matchScore(next, query) === score ? null : top;
  // An incomplete Pi revision or a different panel must never select a
  // nearby board automatically. The user can still choose a suggestion.
  if (requiresExactModel(top, query)) return null;
  // The words were only found scattered, or another board fits as well.
  if (score < 55 || (next && matchScore(next, query) === score)) return null;
  // A model number the board doesn't have means it is a different board.
  const known = haystacks(top);
  const words = new Set(known.flatMap((text) => text.split(" ")));
  const joined = known.map((text) => text.replace(/[\s.]+/g, ""));
  const strange = normalize(query).split(" ").some((token) =>
    (/\d/.test(token) || token.length === 1) && !words.has(token) &&
    !(token.length > 2 && joined.some((text) => text.includes(token.replace(/\./g, "")))));
  if (strange) return null;
  // Keep missing numeric revisions out of other fuzzy matches too.
  const asked = new Set(normalize(query).split(" "));
  const extra = [...asked].some((token) => token.length === 1);
  const lacksNumber = normalize(top.name).split(" ").some((token) => /^\d+$/.test(token) && !asked.has(token));
  return extra && lacksNumber ? null : top;
}

export function boardById(id: string | null | undefined, boards: readonly BoardEntry[] = BOARDS): BoardEntry | null {
  if (!id) return null;
  return boards.find((entry) => entry.id === id) ?? null;
}

/** The answer for a free-text board name: the best match, or null for "not listed". */
export function lookupBoard(query: string, boards: readonly BoardEntry[] = BOARDS): BoardEntry | null {
  if (!normalize(query)) return null;
  const byId = boardById(query.trim(), boards);
  if (byId) return byId;
  const first = searchBoards(query, boards)[0];
  return first && requiresExactModel(first, query) ? sureMatch(query, boards) : first ?? null;
}

export const STATUS_LABEL: Record<SupportStatus, string> = {
  supported: "Supported",
  experimental: "Experimental",
  "not-listed": "Not listed",
};

export interface WorksRow {
  label: string;
  value: string;
  ok: boolean | null;
}

const SHOWS_TEXT: Record<ShowsOn, string> = {
  "full-ui": "Full on-screen UI: animated avatar, push-to-talk and settings",
  light: "Status light only",
  screen: "Status on the screen",
  "e-paper": "Status on e-paper",
  "led-ring": "Status on the LED ring",
  "rgb-led": "Status on a single RGB LED",
  eyes: "The avatar's eyes on two round screens",
  linux: "No screen needed. Muse runs commands on the machine",
  unknown: "Unknown until someone ports it",
};

const VOICE_TEXT: Record<VoiceSupport, string> = {
  "push-to-talk": "Push-to-talk. Replies show as text on the screen by default",
  buzzer: "Push-to-talk. Replies show as text; the speaker is a small buzzer",
  "text-replies": "Push-to-talk over the control session. Replies scroll past as text",
  "app-replies": "Push-to-talk. Replies show up in the Muse app",
  "spoken-replies": "Push-to-talk. Muse answers out loud on the speaker",
  "needs-mic": "Push-to-talk once you add a PDM or I2S microphone",
  none: "No",
  unknown: "Unknown",
};

const CAMERA_TEXT: Record<CameraSupport, string> = {
  on: "Yes. Ask Muse to take a picture",
  "off-by-default": "Yes. Turn on camera capture in the build settings (off by default)",
  "add-on": "With an add-on camera module and the camera build settings (off by default)",
  unused: "It has a camera, but the SDK doesn't use it yet",
  none: "No",
  unknown: "Unknown",
};

/** Plain "what works" rows for the result card. */
export function whatWorks(entry: BoardEntry): WorksRow[] {
  if (entry.family === "linux") {
    return [
      { label: "Operating system", value: entry.id === "raspberry-pi-zero-w"
        ? "32-bit Raspberry Pi OS (Bullseye or later) for ARMv6. The 64-bit image and Debian armhf are incompatible."
        : "Use a supported distribution such as Raspberry Pi OS Bullseye+, Debian 11+ or Ubuntu 22.04+ on compatible hardware.", ok: null },
      { label: "Setup", value: "Bluetooth LE, a trusted network, Python 3.9+, administrator access for installation and the Muse app for pairing.", ok: null },
      { label: "Default functions", value: "Run commands, manage files and check device health.", ok: true },
      { label: "Optional voice calls", value: "After pairing, voice-call needs a leased VM ID. Live microphone and speaker use also requires musegadget[voice] and PortAudio.", ok: null },
    ];
  }
  if (entry.status === "not-listed") {
    return [{ label: "What works", value: "Unknown. Nobody has added this board to the SDK yet", ok: null }];
  }
  if (entry.indexOnly) {
    return [
      {
        label: "What works",
        value: "It's on the SDK's board list. hackshop hasn't written it up yet, so check the SDK's board page for its features",
        ok: null,
      },
    ];
  }
  const camera = ["on", "off-by-default", "add-on"].includes(entry.camera);
  return [
    ...(entry.connection ? [{ label: "Connects through", value: entry.connection, ok: null }] : []),
    { label: "Shows", value: SHOWS_TEXT[entry.shows], ok: entry.shows === "full-ui" ? true : null },
    { label: "Voice", value: VOICE_TEXT[entry.voice], ok: entry.voice === "none" ? false : true },
    {
      label: "Images from Muse",
      value: entry.images ?? "No",
      ok: entry.images !== null,
    },
    { label: "Touch", value: entry.touch ? "Yes" : "No", ok: entry.touch === true },
    { label: "Camera", value: CAMERA_TEXT[entry.camera], ok: camera },
    ...(entry.tunnel === null
      ? []
      : [
          {
            label: "Home-network tunnel",
            value: entry.tunnel ? "Yes" : "No (needs PSRAM). Muse can still reach and control it",
            ok: entry.tunnel,
          },
        ]),
  ];
}

export interface HackshopLinks {
  boardPage: string | null;
  buildPage: string | null;
  deviceId: string | null;
}

/**
 * hackshop pages for a board, if any: /muse/<slug> when the board has a
 * board page, /build/<id> when it has a build plan.
 */
export function resolveLinks(
  entry: BoardEntry,
  ctx: { boardPath: (deviceId: string) => string | null; buildDeviceIds: ReadonlySet<string> },
): HackshopLinks {
  for (const deviceId of entry.deviceIds) {
    const boardPage = ctx.boardPath(deviceId);
    const buildPage = ctx.buildDeviceIds.has(deviceId) ? `/build/${deviceId}` : null;
    if (boardPage || buildPage) return { boardPage, buildPage, deviceId };
  }
  return { boardPage: null, buildPage: null, deviceId: null };
}

/** Every hackshop page for a board (the generic Linux entry has several). */
export function resolveAllLinks(
  entry: BoardEntry,
  ctx: { boardPath: (deviceId: string) => string | null; buildDeviceIds: ReadonlySet<string> },
): HackshopLinks[] {
  return entry.deviceIds
    .map((deviceId) => ({
      boardPage: ctx.boardPath(deviceId),
      buildPage: ctx.buildDeviceIds.has(deviceId) ? `/build/${deviceId}` : null,
      deviceId,
    }))
    .filter((links) => links.boardPage !== null || links.buildPage !== null);
}

/** The bits of a platforms.json platform the board list needs. */
export interface SdkPlatformLike {
  id: string;
  sdk_boards?: ReadonlyArray<Pick<SdkBoard, "name" | "caveat" | "chip" | "display" | "build" | "doc_url" | "web_flasher" | "device_id"> & { status: string }>;
}
export type SdkBoardRow = NonNullable<SdkPlatformLike["sdk_boards"]>[number];

/** The SDK's own ESP32 board list (platforms.json `muse-esp32.sdk_boards`). */
export function sdkBoardRows(platforms: readonly SdkPlatformLike[], platformId = "muse-esp32"): SdkBoardRow[] {
  return [...(platforms.find((platform) => platform.id === platformId)?.sdk_boards ?? [])];
}

/** How many boards the SDK's ESP32 list names, and how many it marks experimental. */
export function sdkBoardCounts(platforms: readonly SdkPlatformLike[]): { esp32: number; experimental: number } {
  const rows = sdkBoardRows(platforms);
  return { esp32: rows.length, experimental: rows.filter((row) => row.status === "experimental").length };
}

/** The detailed entry for a row of the SDK's list, if hackshop has one. */
export function entryForSdkRow(row: SdkBoardRow, boards: readonly BoardEntry[] = BOARDS): BoardEntry | null {
  if (row.device_id) {
    const byDevice = boards.find((entry) => entry.deviceIds.includes(row.device_id!));
    if (byDevice) return byDevice;
  }
  return null;
}

function slug(text: string): string {
  return normalize(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/**
 * Search entries for the rows of the SDK's ESP32 list that have no detailed
 * entry here, in the SDK's words: name, chip, display, build command, caveat.
 */
export function sdkIndexEntries(platforms: readonly SdkPlatformLike[], boards: readonly BoardEntry[] = BOARDS): BoardEntry[] {
  return sdkBoardRows(platforms)
    .filter((row) => entryForSdkRow(row, boards) === null)
    .map((row) => {
      const experimental = row.status === "experimental";
      // The board.sh profile ("185c", "lcd128") is how the SDK's docs name a board.
      const profile = row.build?.match(/board\.sh (?:build (\S+)|(\S+) build)/);
      const caveat = row.caveat ? ` ${row.caveat}` : "";
      const aliases = [
        ...(profile ? [profile[1] ?? profile[2]!] : []),
        ...(row.name.includes(" with ") ? [row.name.replace(" with ", " ")] : []),
        // The name without its maker ("reSpeaker XVF3800 ..."), so it beats a shorter sibling's alias.
        ...(row.name.includes(" ") ? [row.name.slice(row.name.indexOf(" ") + 1)] : []),
        // Rarer chips ("ESP32-C61", "ESP32-S31"); the plain ESP32 and ESP32-S3 would match half the list.
        ...(/^ESP32-(?!S3\b)[A-Z]\d+$/.test(row.chip) ? [row.chip] : []),
      ];
      return {
        id: `sdk-${slug(row.name)}`,
        name: row.name,
        aliases,
        family: "esp32" as const,
        status: experimental ? ("experimental" as const) : ("supported" as const),
        indexOnly: true,
        verdict: experimental
          ? `Experimental. It's on the SDK's board list.${caveat}`
          : `Yes. It's on the SDK's board list.${caveat}`,
        chip: row.chip,
        display: row.display,
        shows: "unknown" as const,
        voice: "unknown" as const,
        images: null,
        touch: null,
        camera: "unknown" as const,
        tunnel: null,
        build: row.build,
        port: null,
        flashNotes: row.web_flasher ? [WEB_FLASHER_NOTE] : [],
        deviceIds: [],
        sdkUrl: row.doc_url,
      };
    });
}
