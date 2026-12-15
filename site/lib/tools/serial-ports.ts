// ESP32 port finder: list-ports commands, port name patterns and a
// "not showing up" checklist per computer and board. Port names come from the
// Muse ESP32 SDK (esp32/AGENTS.md, esp32/README.md); the general checks come
// from Espressif's serial guide, esptool's troubleshooting page and Arduino's
// "board not detected" article. All read 2026-10-05.

import { BOARDS, type BoardEntry, type PortKind } from "./board-lookup";
import {
  ARDUINO_NOT_DETECTED_URL,
  ESPRESSIF_SERIAL_GUIDE_URL,
  ESPTOOL_TROUBLESHOOTING_URL,
  FTDI_VCP_DRIVER_URL,
  SDK_DEVICES_README_URL,
  SDK_ESP32_AGENTS_URL,
  SDK_ESP32_README_URL,
  SILABS_CP210X_DRIVER_URL,
  WCH_CH340_WINDOWS_DRIVER_URL,
  WCH_CH343_LINUX_DRIVER_URL,
  WCH_DOWNLOADS_URL,
} from "./sources";

export type OsId = "mac" | "linux" | "windows";
export type PortFamily = PortKind | "unknown";

export const OPERATING_SYSTEMS: ReadonlyArray<{ id: OsId; label: string }> = [
  { id: "mac", label: "macOS" },
  { id: "linux", label: "Linux" },
  { id: "windows", label: "Windows" },
];

export const FAMILY_LABEL: Record<PortFamily, string> = {
  native: "Native USB (the chip's own USB port)",
  ch340: "CH340 USB bridge chip",
  ch342: "CH342 USB bridge chip (two ports)",
  ch9102: "CH9102 USB bridge chip",
  "cp2104-or-ch9102": "CP2104 or CH9102F USB bridge chip",
  unknown: "Not sure",
};

export interface PortBoardChoice {
  id: string;
  name: string;
  family: PortFamily;
}

/** Board choices for the port finder: every listed ESP32 board with a known port type. */
export function portBoardChoices(boards: readonly BoardEntry[] = BOARDS): PortBoardChoice[] {
  return boards
    .filter((entry) => entry.family === "esp32" && entry.port !== null)
    .map((entry) => ({ id: entry.id, name: entry.name, family: entry.port as PortFamily }));
}

export function familyForBoard(boardId: string | null | undefined): PortFamily {
  if (!boardId) return "unknown";
  return portBoardChoices().find((choice) => choice.id === boardId)?.family ?? "unknown";
}

export interface CommandBlock {
  label: string;
  command: string;
}

export interface PortGuide {
  commands: CommandBlock[];
  /** Port names to look for, most likely first. */
  looksLike: string[];
  /** One plain sentence about what you should see. */
  summary: string;
}

const MAC_NAMES: Record<PortFamily, string[]> = {
  native: ["/dev/cu.usbmodem*"],
  ch340: ["/dev/cu.usbserial-*", "/dev/cu.wchusbserial*"],
  ch342: ["/dev/cu.usbmodem* (two of them; use the one ending in 3)"],
  ch9102: ["/dev/cu.usbserial-*"],
  "cp2104-or-ch9102": ["A new /dev/cu.usbserial or /dev/cu.usbmodem name"],
  unknown: ["/dev/cu.usbmodem*", "/dev/cu.usbserial-*", "/dev/cu.wchusbserial*"],
};

const LINUX_NAMES: Record<PortFamily, string[]> = {
  native: ["/dev/ttyACM*"],
  ch340: ["/dev/ttyUSB*"],
  ch342: ["Two new ports. Use the second one; the first is the camera chip."],
  ch9102: ["/dev/ttyACM*"],
  "cp2104-or-ch9102": ["/dev/ttyUSB* or /dev/ttyACM*"],
  unknown: ["/dev/ttyACM*", "/dev/ttyUSB*"],
};

export function portGuide(os: OsId, family: PortFamily): PortGuide {
  if (os === "mac") {
    return {
      commands: [{ label: "List serial ports", command: "ls /dev/cu.*" }],
      looksLike: MAC_NAMES[family],
      summary:
        family === "ch342"
          ? "The Watcher shows up as two usbmodem ports. The ESP32-S3 is the second one, whose name ends in 3."
          : family === "native"
            ? "Native USB boards show up as /dev/cu.usbmodem followed by a number, like /dev/cu.usbmodem1101."
            : family === "unknown"
              ? "Look for a name with usbmodem (native USB) or usbserial (a USB bridge chip)."
              : "Boards with a USB bridge chip show up as /dev/cu.usbserial followed by a number, like /dev/cu.usbserial-110.",
    };
  }
  if (os === "linux") {
    return {
      commands: [
        { label: "List likely ports", command: "ls /dev/ttyACM* /dev/ttyUSB* 2>/dev/null" },
        { label: "See which chip is plugged in", command: "lsusb" },
      ],
      looksLike: LINUX_NAMES[family],
      summary:
        family === "native"
          ? "Native USB boards show up as /dev/ttyACM0. In lsusb they show as 303a:1001 (Espressif USB JTAG/serial)."
          : family === "ch340"
            ? "CH340 boards show up as /dev/ttyUSB0. In lsusb the bridge shows as 1a86:7523."
            : family === "ch342"
              ? "The Watcher's CH342 bridge adds two ports. The ESP32-S3 console is the second one."
              : family === "unknown"
                ? "Unplug the board, list the ports, plug it back in and list them again. The new name is your board."
                : "Bridge chips show up as a new /dev/ttyUSB or /dev/ttyACM port when you plug in.",
    };
  }
  return {
    commands: [
      { label: "List COM ports (PowerShell)", command: "Get-PnpDevice -Class Ports -PresentOnly" },
    ],
    looksLike: ["COM3, COM4 and so on. The number changes from computer to computer."],
    summary:
      "Open Device Manager and look under Ports (COM & LPT). Unplug the board and see which COM port disappears; that one is your board.",
  };
}

export interface ChecklistItem {
  id: string;
  title: string;
  body: string;
  command?: string;
  source: string;
}

/** The "not showing up" checklist, most common fix first. */
export function notShowingUpChecklist(os: OsId, family: PortFamily, boardId?: string | null): ChecklistItem[] {
  const items: ChecklistItem[] = [
    {
      id: "cable",
      title: "Use a USB cable that carries data",
      body:
        "A charge-only cable powers the board but carries no data, so no port appears. Swap in a cable you know moves files, or test yours on another device. Muse's SDK lists a data cable as a requirement.",
      source: ARDUINO_NOT_DETECTED_URL,
    },
    {
      id: "which-port",
      title: "Find the port by unplugging",
      body:
        os === "windows"
          ? "In Device Manager, unplug the board and watch which COM port disappears under Ports (COM & LPT)."
          : os === "linux"
            ? "Run ls /dev/tty* with the board unplugged, plug it in, and run it again. The new name is your board."
            : "Run ls /dev/cu.* with the board unplugged, plug it in, and run it again. The new name is your board.",
      command: os === "windows" ? undefined : os === "linux" ? "ls /dev/tty*" : "ls /dev/cu.*",
      source: ESPRESSIF_SERIAL_GUIDE_URL,
    },
  ];

  if (family === "ch342") {
    items.push({
      id: "watcher-port",
      title: "Watcher: use the port ending in 3",
      body:
        "The SenseCAP Watcher's bottom USB-C port has a CH342 bridge that shows up as two ports. The ESP32-S3 console is the second one, ending in 3. The first is the Himax camera chip.",
      source: SDK_ESP32_AGENTS_URL,
    });
    items.push({
      id: "watcher-flash",
      title: "Watcher: flash with the SDK script and wait",
      body:
        "Plain esptool fails on this bridge with 0107 or 0105 errors. Use tools/muse/board.sh flash watcher, which sends small chunks at 115200 baud. It shows nothing for about three minutes; don't interrupt it. A lower baud or another USB port doesn't help, and macOS doesn't need WCH's driver.",
      command: "tools/muse/board.sh flash watcher",
      source: SDK_ESP32_AGENTS_URL,
    });
  }

  items.push(downloadModeItem(boardId));

  if (os === "linux") {
    items.push({
      id: "dialout",
      title: "Permission denied? Join the dialout group",
      body:
        "Add yourself to the dialout group (uucp on Arch), then log out and back in so it takes effect.",
      command: "sudo usermod -a -G dialout $USER",
      source: ESPRESSIF_SERIAL_GUIDE_URL,
    });
  }

  if (os === "windows") {
    items.push({
      id: "driver",
      title: "Windows: check the driver",
      body:
        "If the board shows up under Other devices with a warning sign instead of under Ports, it needs a driver. Espressif's guide lists the CP210x and FTDI drivers; CH340, CH342 and CH9102 drivers come from the chip maker, WCH. Note that Muse's ESP32 SDK lists macOS or Linux as requirements.",
      source: ESPRESSIF_SERIAL_GUIDE_URL,
    });
  }

  items.push({
    id: "port-busy",
    title: "Close anything that has the port open",
    body:
      "A serial monitor, the Arduino IDE, another terminal or a modem manager can hold the port. Close them and try again, and check you passed the right port.",
    source: ESPTOOL_TROUBLESHOOTING_URL,
  });

  if (family === "ch9102" || family === "cp2104-or-ch9102") {
    items.push({
      id: "baud",
      title: "Keep the speed at 230400 baud or lower",
      body:
        "This bridge drops out above 230400 baud, so the SDK flashes it at 230400. If you run esptool yourself, pass -b 230400.",
      source: SDK_DEVICES_README_URL,
    });
  } else if (family !== "ch342") {
    items.push({
      id: "baud",
      title: "Rule out the baud rate",
      body: "If it connects but fails partway, try a slow speed such as -b 9600 to rule out the baud rate.",
      source: ESPTOOL_TROUBLESHOOTING_URL,
    });
  }

  items.push({
    id: "power",
    title: "Bare module? Check the power",
    body:
      "ESP chips draw up to 70 mA, with 200-300 mA peaks. The 3.3 V pin on an FTDI adapter or an Arduino can't supply that. This mostly matters when you power a bare module from an adapter.",
    source: ESPTOOL_TROUBLESHOOTING_URL,
  });

  return items;
}

function downloadModeItem(boardId?: string | null): ChecklistItem {
  if (boardId === "sticks3") {
    return {
      id: "download-mode",
      title: "StickS3: turn USB serial back on (first flash only)",
      body:
        "It ships with UiFlow2, which switches off the chip's USB serial port, and it has no BOOT button. Paste the REPL snippet from the SDK's devices README, replug, then pass --after no-reset to esptool until Muse is installed. Back up the 8 MB flash first.",
      source: SDK_DEVICES_README_URL,
    };
  }
  if (boardId === "cores3") {
    return {
      id: "download-mode",
      title: "CoreS3: hold RST for 3 seconds",
      body: "If esptool can't connect, hold RST for 3 seconds until the green LED lights. That enters the bootloader.",
      source: SDK_DEVICES_README_URL,
    };
  }
  if (boardId === "cardputer-adv") {
    return {
      id: "download-mode",
      title: "Cardputer ADV: hold GO while you plug in",
      body: "Switch it off, hold GO while you connect USB, then let go. That enters download mode.",
      source: SDK_DEVICES_README_URL,
    };
  }
  return {
    id: "download-mode",
    title: "Put the board in download mode",
    body:
      "If the port shows up but flashing can't connect: hold BOOT, tap RESET, let go of BOOT, and try again.",
    source: SDK_ESP32_README_URL,
  };
}

/** Best guess of the visitor's OS from the user agent. */
export function detectOs(userAgent: string | null | undefined): OsId | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  if (ua.includes("windows")) return "windows";
  if (ua.includes("mac os") || ua.includes("macintosh")) return "mac";
  if (ua.includes("linux") && !ua.includes("android")) return "linux";
  return null;
}

export function isOsId(value: string | null | undefined): value is OsId {
  return value === "mac" || value === "linux" || value === "windows";
}

/**
 * The SDK's flash command for a board, from its build command:
 * `tools/board.sh X build` -> `tools/board.sh X flash PORT`,
 * `tools/muse/board.sh build Y` -> `tools/muse/board.sh flash Y PORT`,
 * `idf.py build` -> `idf.py -p PORT flash monitor`.
 */
export function flashCommandFor(build: string | null | undefined, port = "PORT"): string | null {
  if (!build) return null;
  const helper = /^tools\/board\.sh (\S+) build$/.exec(build);
  if (helper) return `tools/board.sh ${helper[1]} flash ${port}`;
  const muse = /^tools\/muse\/board\.sh build (\S+)$/.exec(build);
  if (muse) return `tools/muse/board.sh flash ${muse[1]} ${port}`;
  if (build === "idf.py build") return `idf.py -p ${port} flash monitor`;
  return null;
}

export type UsbChipId =
  | "espressif-native"
  | "espressif-s2"
  | "espressif-other"
  | "wch-ch340"
  | "wch-ch342"
  | "wch-ch343"
  | "wch-ch9102"
  | "wch-other"
  | "silabs-cp210x"
  | "ftdi"
  | "unknown";

export interface UsbChipMatch {
  id: UsbChipId;
  name: string;
  family: PortFamily;
  vidHex: string | null;
  pidHex: string | null;
  portByOs: Record<OsId, string>;
  driverAdvice: string;
  driverUrl?: string;
  driverLabel?: string;
  /** Where the driver statement comes from, when it rests on one vendor page. */
  driverSourceUrl?: string;
  driverSourceLabel?: string;
  flashAdvice: string;
}

// WCH's ch343ser_linux README: CH342, CH343 and CH9102 (among others) "are
// fully compliant to the Communications Device Class (CDC) standard" and "will
// work with a standard CDC-ACM driver". They are a different family from the
// CH340/CH341 that WCH's CH341SER package is for.
const WCH_CDC_SOURCE = {
  driverSourceUrl: WCH_CH343_LINUX_DRIVER_URL,
  driverSourceLabel: "WCH ch343ser_linux README",
} as const;

function hexId(value: number | null | undefined): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return value.toString(16).padStart(4, "0");
}

const GENERIC_PORTS: Record<OsId, string> = {
  mac: "/dev/cu.usbmodem* or /dev/cu.usbserial-*",
  linux: "/dev/ttyACM* or /dev/ttyUSB*",
  windows: "COM port under Ports (COM & LPT)",
};

// WCH's own drivers name the chip for each product id: ch341ser_linux lists
// 7523 (CH340), 7522 (CH340K) and 5523 (CH341); ch343ser_linux lists 55d2
// (CH342), 55d3 (CH343), 55d4 (CH9102), 55d7 (CH9103) and 55d8 (CH9101).
const WCH_CH340_NAMES: Record<number, string> = {
  0x7523: "WCH CH340 USB-to-Serial Bridge",
  0x7522: "WCH CH340K USB-to-Serial Bridge",
  0x5523: "WCH CH341 USB-to-Serial Bridge",
};

const WCH_CH343_NAMES: Record<number, string> = {
  0x55d3: "WCH CH343 USB-to-Serial Bridge",
  0x55d8: "WCH CH9101 USB-to-Serial Bridge",
  0x55d7: "WCH CH9103 Dual USB-to-Serial Bridge",
};

// Product ids from the Linux kernel's ftdi_sio_ids.h.
const FTDI_NAMES: Record<number, string> = {
  0x6001: "FTDI FT232 USB-to-UART Bridge",
  0x6010: "FTDI FT2232 Dual USB-to-UART Bridge",
  0x6011: "FTDI FT4232H Quad USB-to-UART Bridge",
  0x6014: "FTDI FT232H USB-to-UART Bridge",
  0x6015: "FTDI FT-X Series USB-to-UART Bridge (FT230X / FT231X)",
};

/**
 * Identify an ESP32 USB-to-serial chip from Web Serial `port.getInfo()`
 * (`usbVendorId` and `usbProductId`).
 */
export function identifyUsbSerialChip(
  usbVendorId?: number | null,
  usbProductId?: number | null,
): UsbChipMatch {
  const vidHex = hexId(usbVendorId);
  const pidHex = hexId(usbProductId);

  // Espressif's table of built-in USB ids: 303a:1001 is the USB-Serial/JTAG
  // port of the ESP32-S3, C3, C5, C6, C61, H2 and P4; 303a:0002 is the
  // ESP32-S2's USB-OTG port.
  if (usbVendorId === 0x303a && usbProductId === 0x1001) {
    return {
      id: "espressif-native",
      name: "Espressif Native USB-Serial/JTAG (ESP32-S3 / C3 / C5 / C6 / C61 / H2 / P4)",
      family: "native",
      vidHex,
      pidHex,
      portByOs: {
        mac: "/dev/cu.usbmodem*",
        linux: "/dev/ttyACM*",
        windows: "COM port (USB Serial Device)",
      },
      driverAdvice:
        "No driver to install on macOS or Linux. Windows 10 and later install it automatically when the computer is online; Windows 7 and 8 need Espressif's driver.",
      flashAdvice:
        "Flash directly on this port. If Arduino IDE or esptool fails to connect, hold BOOT, tap RESET, release BOOT, then flash again.",
    };
  }

  if (usbVendorId === 0x303a) {
    const s2 = usbProductId === 0x0002;
    return {
      id: s2 ? "espressif-s2" : "espressif-other",
      name: s2
        ? "Espressif ESP32-S2 USB-OTG"
        : pidHex
          ? `Espressif USB device (303a:${pidHex})`
          : "Espressif USB device",
      family: "native",
      vidHex,
      pidHex,
      portByOs: GENERIC_PORTS,
      driverAdvice: s2
        ? "Espressif lists 303a:0002 as the ESP32-S2's built-in USB-OTG port. Check your board's guide for the driver; we have no vendor statement for it."
        : "The vendor id belongs to Espressif, but this product id isn't in Espressif's table of built-in ids. Check your board's guide for the driver.",
      flashAdvice:
        "If Arduino IDE or esptool fails to connect, hold BOOT, tap RESET, release BOOT, then flash again.",
    };
  }

  if (usbVendorId === 0x1a86 && typeof usbProductId === "number" && WCH_CH340_NAMES[usbProductId]) {
    return {
      id: "wch-ch340",
      name: WCH_CH340_NAMES[usbProductId]!,
      family: "ch340",
      vidHex,
      pidHex,
      portByOs: {
        mac: "/dev/cu.usbserial-* or /dev/cu.wchusbserial*",
        linux: "/dev/ttyUSB*",
        windows: "COM port (USB-SERIAL CH340)",
      },
      driverAdvice:
        "Linux includes the ch341 kernel module and modern macOS includes AppleUSBCHCOM. On Windows, install WCH's CH341SER driver if Device Manager flags the board under Other devices.",
      driverUrl: WCH_CH340_WINDOWS_DRIVER_URL,
      driverLabel: "WCH CH340/CH341 Windows driver",
      flashAdvice:
        "Close any open serial monitor before flashing. On Linux, join the dialout group if flashing returns Permission denied.",
    };
  }

  if (usbVendorId === 0x1a86 && usbProductId === 0x55d2) {
    return {
      id: "wch-ch342",
      name: "WCH CH342 Dual USB-to-Serial Bridge",
      family: "ch342",
      vidHex,
      pidHex,
      portByOs: {
        mac: "Two /dev/cu.usbmodem* ports — use the one ending in 3",
        linux: "Two /dev/ttyACM* ports — use the second one",
        windows: "Two COM ports — use the second one",
      },
      driverAdvice:
        "WCH says the CH342 follows the USB CDC standard, so Linux's built-in cdc-acm driver handles it, and macOS lists both ports with its built-in driver (no WCH kext needed). If both ports appear under Other devices on Windows, get the driver from WCH.",
      driverUrl: WCH_DOWNLOADS_URL,
      driverLabel: "WCH driver downloads",
      ...WCH_CDC_SOURCE,
      flashAdvice:
        "CH342 exposes two ports (on SenseCAP Watcher, the second port ending in 3 is the ESP32-S3; the first is the Himax chip). Back up nvsfactory first and flash Watcher with tools/muse/board.sh flash watcher (~3 minutes at 115200 baud).",
    };
  }

  if (usbVendorId === 0x1a86 && typeof usbProductId === "number" && WCH_CH343_NAMES[usbProductId]) {
    return {
      id: "wch-ch343",
      name: WCH_CH343_NAMES[usbProductId]!,
      family: "unknown",
      vidHex,
      pidHex,
      portByOs: {
        mac: "/dev/cu.wchusbserial* (with WCH's driver)",
        linux: "/dev/ttyACM*",
        windows: "COM port under Ports (COM & LPT)",
      },
      driverAdvice:
        "WCH says this chip follows the USB CDC standard, so Linux's built-in cdc-acm driver handles it. If no port appears on Windows or macOS, get the driver from WCH.",
      driverUrl: WCH_DOWNLOADS_URL,
      driverLabel: "WCH driver downloads",
      ...WCH_CDC_SOURCE,
      flashAdvice:
        "WCH's driver lists this id as a single chip, not the two-port CH342. If the board is a SenseCAP Watcher, which the Muse SDK describes as a two-port CH342 bridge, pick it in the board list, use the port ending in 3 and back up nvsfactory before flashing.",
    };
  }

  if (usbVendorId === 0x1a86 && usbProductId === 0x55d4) {
    return {
      id: "wch-ch9102",
      name: "WCH CH9102 USB-to-Serial Bridge",
      family: "ch9102",
      vidHex,
      pidHex,
      portByOs: {
        mac: "/dev/cu.usbserial-* or /dev/cu.wchusbserial*",
        linux: "/dev/ttyACM*",
        windows: "COM port (USB-Enhanced-SERIAL CH9102)",
      },
      driverAdvice:
        "WCH says the CH9102 follows the USB CDC standard, so Linux's built-in cdc-acm driver handles it. If no port appears on Windows or macOS, get the driver from WCH.",
      driverUrl: WCH_DOWNLOADS_URL,
      driverLabel: "WCH driver downloads",
      ...WCH_CDC_SOURCE,
      flashAdvice:
        "Keep flash speed at 230400 baud or lower (-b 230400 in esptool or Upload Speed in Arduino IDE); CH9102 drops out at higher baud rates.",
    };
  }

  if (usbVendorId === 0x1a86) {
    return {
      id: "wch-other",
      name: "WCH USB-to-Serial Bridge (CH34x / CH9102 family)",
      family: "ch340",
      vidHex,
      pidHex,
      portByOs: {
        mac: "/dev/cu.usbserial-* or /dev/cu.wchusbserial*",
        linux: "/dev/ttyUSB* or /dev/ttyACM*",
        windows: "COM port (WCH USB-SERIAL)",
      },
      driverAdvice:
        "The USB vendor ID is WCH's, but this product ID is not in our table. If the board appears under Other devices in Device Manager, read the chip's name off the board and get its driver from WCH.",
      driverUrl: WCH_DOWNLOADS_URL,
      driverLabel: "WCH driver downloads",
      flashAdvice:
        "If flashing fails partway, drop the upload speed to 230400 or 115200 baud and verify you are using a data-capable USB cable.",
    };
  }

  if (usbVendorId === 0x10c4) {
    return {
      id: "silabs-cp210x",
      name: "Silicon Labs CP210x USB-to-UART Bridge",
      family: "cp2104-or-ch9102",
      vidHex,
      pidHex,
      portByOs: {
        mac: "/dev/cu.SLAB_USBtoUART or /dev/cu.usbserial-*",
        linux: "/dev/ttyUSB*",
        windows: "COM port (Silicon Labs CP210x USB to UART Bridge)",
      },
      driverAdvice:
        "Built into Linux and most macOS releases. On Windows, if Device Manager lists CP2102 under Other devices, install the Silicon Labs CP210x Universal Windows Driver.",
      driverUrl: SILABS_CP210X_DRIVER_URL,
      driverLabel: "Silicon Labs CP210x VCP drivers",
      flashAdvice:
        "If flashing stalls, lower baud to 230400 or 115200. Hold BOOT while tapping RESET if esptool waits for a packet header.",
    };
  }

  if (usbVendorId === 0x0403) {
    return {
      id: "ftdi",
      name:
        (typeof usbProductId === "number" ? FTDI_NAMES[usbProductId] : undefined) ??
        "FTDI USB-to-UART Bridge (FT232R / FT2232 / FT231X)",
      family: "unknown",
      vidHex,
      pidHex,
      portByOs: {
        mac: "/dev/cu.usbserial-*",
        linux: "/dev/ttyUSB*",
        windows: "COM port (USB Serial Port)",
      },
      driverAdvice:
        "FTDI VCP drivers are built into macOS, Linux, and Windows Update. Download FTDI's official VCP package if Windows does not assign a COM port.",
      driverUrl: FTDI_VCP_DRIVER_URL,
      driverLabel: "FTDI VCP drivers",
      flashAdvice:
        "For bare ESP32 modules wired to an FTDI adapter, power the ESP32 from a dedicated 3.3 V supply — an FTDI 3.3 V pin cannot handle 200-300 mA peaks.",
    };
  }

  return {
    id: "unknown",
    name:
      vidHex && pidHex
        ? `USB serial device (${vidHex}:${pidHex})`
        : "Serial device (USB IDs not exposed by browser)",
    family: "unknown",
    vidHex,
    pidHex,
    portByOs: GENERIC_PORTS,
    driverAdvice:
      "Unplug the board and re-run the list command below to confirm which port disappears, then check Device Manager or lsusb for the bridge chip name.",
    flashAdvice:
      "Make sure you are using a USB data cable, close any serial monitor, and hold BOOT while tapping RESET if flashing cannot connect.",
  };
}

/** Compare the output of a port listing before and after connecting a board. */
export function newSerialPorts(before: string, after: string): string[] {
  function names(listing: string) {
    const matches = listing.match(/\bCOM\d+\b|\/dev\/(?:cu\.[\w.-]+|tty(?:ACM|USB)\d+)\b/gi) ?? [];
    return new Set(matches.map((name) => /^com/i.test(name) ? name.toUpperCase() : name));
  }
  const original = names(before);
  return [...names(after)].filter((name) => !original.has(name));
}
