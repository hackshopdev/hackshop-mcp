// ESP32 USB driver finder: read a USB id out of pasted text, then say which
// driver that chip needs on each operating system.
//
// Every statement here comes from a page read on 2026-12-14:
// - USB ids: WCH's ch341ser_linux and ch343ser_linux id tables, the Linux
//   kernel's ch341.c, cp210x.c and ftdi_sio_ids.h, and Espressif's table of
//   built-in USB ids.
// - Drivers: Espressif's serial connection guide and USB-Serial/JTAG pages,
//   WCH's Linux and macOS driver READMEs, and Microsoft's Usbser.sys page.
// Where no vendor statement was found the answer is "unknown", not a guess.

import { identifyUsbSerialChip, type OsId, type UsbChipMatch } from "./serial-ports";
import {
  APPLE_SYSTEM_INFORMATION_URL,
  CHROME_WEB_SERIAL_URL,
  MICROSOFT_DEVICE_MANAGER_DETAILS_URL,
  MICROSOFT_USB_IDS_URL,
  ESPRESSIF_SERIAL_GUIDE_URL,
  ESPRESSIF_USB_IDS_URL,
  ESPRESSIF_USB_SERIAL_JTAG_CONSOLE_URL,
  ESPRESSIF_USB_SERIAL_JTAG_DRIVER_URL,
  FTDI_VCP_DRIVER_URL,
  LINUX_CH341_SOURCE_URL,
  LINUX_CP210X_SOURCE_URL,
  LINUX_FTDI_IDS_URL,
  MICROSOFT_USBSER_URL,
  SILABS_CP210X_DRIVER_URL,
  WCH_CH340_WINDOWS_DRIVER_URL,
  WCH_CH341_LINUX_DRIVER_URL,
  WCH_CH341_LINUX_IDS_URL,
  WCH_CH343_LINUX_DRIVER_URL,
  WCH_CH343_LINUX_IDS_URL,
  WCH_DOWNLOADS_URL,
  WCH_MACOS_DRIVER_REPO_URL,
} from "./sources";

export interface Localized {
  en: string;
  ja: string;
}

export interface LocalizedLink {
  label: Localized;
  url: string;
}

/**
 * How the id was written: a Windows hardware id, an `lsusb` line, macOS System
 * Information or ioreg, named fields from another tool (Linux kernel log, udev,
 * Arduino IDE "Get Board Info"), or a bare `vid:pid` pair.
 */
export type UsbIdFormat = "windows" | "lsusb" | "macos" | "fields" | "pair";

export interface ParsedUsbId {
  vid: number;
  /** null when the text only named the vendor. */
  pid: number | null;
  format: UsbIdFormat;
}

/** Longest paste the parser reads. A hardware id or an lsusb listing is far shorter. */
export const USB_ID_INPUT_LIMIT = 20_000;

const SERIAL_CHIP_VENDORS = new Set([0x303a, 0x10c4, 0x1a86, 0x0403]);

const VENDOR_KEYS = String.raw`Vendor ID|idVendor|ID_VENDOR_ID|VID|製造元\s*ID`;
const PRODUCT_KEYS = String.raw`Product ID|idProduct|ID_MODEL_ID|PID|製品\s*ID`;

/**
 * A named id field: `Vendor ID: 0x1a86`, `"idVendor" = 4292`, `idVendor=0403`,
 * `ATTRS{idVendor}=="1a86"`, `ID_VENDOR_ID=1a86`, `VID: 0x1A86`, or lsusb -v's
 * `idVendor  0x1a86`. The key must not follow a letter, digit or colon, and the
 * value must not run on into `:xxxx`, so pySerial's `VID:PID=1A86:7523` is left
 * to the pair rule instead of being read as a product id of 1A86.
 */
function fieldPattern(keys: string): RegExp {
  return new RegExp(
    String.raw`(?<![\w:])(")?(${keys})(")?(?:[}"]?\s*(?:==?|[:：])\s*"?(0x[0-9a-f]{1,4}|[0-9a-f]{4}|\d{1,5})|\s+(0x[0-9a-f]{1,4}))\b(?!\s*:\s*[0-9a-f])`,
    "i",
  );
}

const VENDOR_FIELD = fieldPattern(VENDOR_KEYS);
const PRODUCT_FIELD = fieldPattern(PRODUCT_KEYS);

interface IdField {
  value: number | null;
  format: UsbIdFormat;
}

/**
 * Read one named field. `0x` means hexadecimal. ioreg's quoted form
 * (`"idVendor" = 4292`) is decimal. Anything else is hexadecimal when it is
 * four hex digits, which is how the Linux kernel log, udev and Arduino IDE
 * print ids (`idVendor=0403`), and decimal only when it is five digits and so
 * cannot be a four-digit hex id.
 */
function readField(line: string, pattern: RegExp): IdField | null {
  const match = pattern.exec(line);
  if (!match) return null;
  const quotedKey = match[1] !== undefined && match[3] !== undefined;
  const raw = match[4] ?? match[5]!;
  let value: number;
  if (/^0x/i.test(raw)) value = parseInt(raw.slice(2), 16);
  else if (quotedKey) value = /^\d+$/.test(raw) ? parseInt(raw, 10) : NaN;
  else if (/^[0-9a-f]{4}$/i.test(raw)) value = parseInt(raw, 16);
  else if (/^\d{5}$/.test(raw)) value = parseInt(raw, 10);
  else value = NaN;
  const mac = quotedKey || /^(?:Vendor ID|Product ID)$/i.test(match[2]!) || /[製]/.test(match[2]!);
  return {
    value: Number.isInteger(value) && value > 0 && value <= 0xffff ? value : null,
    format: mac ? "macos" : "fields",
  };
}

/**
 * Find USB vendor and product ids in pasted text. Understands a Windows
 * hardware id (`USB\VID_10C4&PID_EA60`), `lsusb` lines (`ID 10c4:ea60`),
 * macOS System Information and ioreg output (`Vendor ID: 0x10c4`,
 * `"idVendor" = 4292`, and the same lines when macOS is set to Japanese), the
 * Linux kernel log (`idVendor=0403, idProduct=6001`), udev properties
 * (`ID_VENDOR_ID=`, `ID_MODEL_ID=`), Arduino IDE's "Get Board Info"
 * (`VID: 0x1A86`, `PID: 0x7523`) and a bare `10c4:ea60` pair.
 */
export function parseUsbIds(text: string): ParsedUsbId[] {
  const input = (text ?? "").slice(0, USB_ID_INPUT_LIMIT);
  const found: ParsedUsbId[] = [];
  const add = (vid: number | null, pid: number | null, format: UsbIdFormat) => {
    if (vid === null) return;
    if (found.some((id) => id.vid === vid && id.pid === pid)) return;
    found.push({ vid, pid, format });
  };

  for (const match of input.matchAll(/VID_([0-9a-f]{4})(?:[^0-9a-z\r\n]{1,2}PID_([0-9a-f]{4}))?/gi)) {
    add(parseInt(match[1]!, 16) || null, match[2] ? parseInt(match[2], 16) : null, "windows");
  }

  for (const match of input.matchAll(/\bID\s+([0-9a-f]{4}):([0-9a-f]{4})\b/gi)) {
    add(parseInt(match[1]!, 16) || null, parseInt(match[2]!, 16), "lsusb");
  }

  // Vendor and product may sit on one line (kernel log) or on separate lines in
  // either order (System Information, ioreg, udev), so carry each until paired.
  let vendor: number | null = null;
  let product: number | null = null;
  let format: UsbIdFormat = "fields";
  for (const line of input.split(/\r?\n/)) {
    const vendorField = readField(line, VENDOR_FIELD);
    const productField = readField(line, PRODUCT_FIELD);
    if (vendorField) {
      if (vendor !== null) add(vendor, null, format);
      vendor = vendorField.value;
      format = vendorField.format;
    }
    if (productField) product = productField.value;
    if (vendor !== null && product !== null) {
      add(vendor, product, format);
      vendor = null;
      product = null;
    }
  }
  if (vendor !== null) add(vendor, null, format);

  const pair = /(?<![0-9a-z:._\-])(?:0x)?([0-9a-f]{4})\s*[:/]\s*(?:0x)?([0-9a-f]{4})(?![0-9a-z:_\-])/gi;
  for (const match of input.matchAll(pair)) {
    add(parseInt(match[1]!, 16) || null, parseInt(match[2]!, 16), "pair");
  }

  // A vendor-only line is noise once the same vendor has a full id.
  return found.filter((id) => id.pid !== null || !found.some((other) => other.vid === id.vid && other.pid !== null));
}

/** The id to answer for: a known USB serial chip if one is listed, else the first id. */
export function bestUsbId(ids: readonly ParsedUsbId[]): ParsedUsbId | null {
  return (
    ids.find((id) => SERIAL_CHIP_VENDORS.has(id.vid) && id.pid !== null) ??
    ids.find((id) => SERIAL_CHIP_VENDORS.has(id.vid)) ??
    ids.find((id) => id.pid !== null) ??
    ids[0] ??
    null
  );
}

export type DriverGroup =
  | "espressif-native"
  | "espressif-s2"
  | "espressif-other"
  | "silabs-cp210x"
  | "wch-ch340"
  | "wch-cdc"
  | "wch-other"
  | "ftdi"
  | "unknown";

/**
 * - `none`: the operating system already has the driver.
 * - `automatic`: the operating system fetches it by itself.
 * - `install-if-missing`: usually works; install the vendor driver if no port appears.
 * - `unknown`: no vendor statement found.
 */
export type DriverNeed = "none" | "automatic" | "install-if-missing" | "unknown";

export interface OsDriverAnswer {
  need: DriverNeed;
  text: Localized;
  /** Port name the sources give for this chip, or null if they give none. */
  port: string | null;
  download?: LocalizedLink;
}

export interface UsbDriverAnswer {
  chip: UsbChipMatch;
  group: DriverGroup;
  summary: Localized;
  byOs: Record<OsId, OsDriverAnswer>;
  sources: LocalizedLink[];
}

export const NEED_LABEL: Record<DriverNeed, Localized> = {
  none: { en: "No driver to install", ja: "ドライバーの追加は不要" },
  automatic: { en: "Installs by itself", ja: "自動でインストール" },
  "install-if-missing": { en: "Install only if no port appears", ja: "ポートが出ないときだけ追加" },
  unknown: { en: "Check your board's guide", ja: "ボードの資料で確認" },
};

const SOURCE = {
  espressifIds: {
    label: { en: "Espressif: USB ids built into each chip", ja: "Espressif：チップ内蔵 USB の ID 一覧" },
    url: ESPRESSIF_USB_IDS_URL,
  },
  espressifJtagDriver: {
    label: { en: "Espressif: USB-Serial-JTAG driver by operating system", ja: "Espressif：USB-Serial-JTAG の OS 別ドライバー" },
    url: ESPRESSIF_USB_SERIAL_JTAG_DRIVER_URL,
  },
  espressifJtagConsole: {
    label: { en: "Espressif: USB Serial/JTAG controller console", ja: "Espressif：USB Serial/JTAG コントローラーのコンソール" },
    url: ESPRESSIF_USB_SERIAL_JTAG_CONSOLE_URL,
  },
  espressifSerial: {
    label: { en: "Espressif: establish a serial connection", ja: "Espressif：シリアル接続の確立" },
    url: ESPRESSIF_SERIAL_GUIDE_URL,
  },
  silabs: {
    label: { en: "Silicon Labs CP210x VCP drivers", ja: "Silicon Labs CP210x VCP ドライバー" },
    url: SILABS_CP210X_DRIVER_URL,
  },
  kernelCp210x: {
    label: { en: "Linux kernel cp210x driver (id table)", ja: "Linux カーネルの cp210x ドライバー（ID 表）" },
    url: LINUX_CP210X_SOURCE_URL,
  },
  kernelCh341: {
    label: { en: "Linux kernel ch341 driver (id table)", ja: "Linux カーネルの ch341 ドライバー（ID 表）" },
    url: LINUX_CH341_SOURCE_URL,
  },
  kernelFtdi: {
    label: { en: "Linux kernel ftdi_sio id list", ja: "Linux カーネルの ftdi_sio ID 一覧" },
    url: LINUX_FTDI_IDS_URL,
  },
  wchCh341Ids: {
    label: { en: "WCH ch341ser_linux id table (CH340, CH340K, CH341)", ja: "WCH ch341ser_linux の ID 表（CH340・CH340K・CH341）" },
    url: WCH_CH341_LINUX_IDS_URL,
  },
  wchCh341Readme: {
    label: { en: "WCH ch341ser_linux README", ja: "WCH ch341ser_linux の README" },
    url: WCH_CH341_LINUX_DRIVER_URL,
  },
  wchCh343Ids: {
    label: { en: "WCH ch343ser_linux id table (CH342, CH343, CH9102)", ja: "WCH ch343ser_linux の ID 表（CH342・CH343・CH9102）" },
    url: WCH_CH343_LINUX_IDS_URL,
  },
  wchCh343Readme: {
    label: { en: "WCH ch343ser_linux README (CDC-ACM)", ja: "WCH ch343ser_linux の README（CDC-ACM）" },
    url: WCH_CH343_LINUX_DRIVER_URL,
  },
  wchMac: {
    label: { en: "WCH macOS driver (ch34xser_macos)", ja: "WCH の macOS 用ドライバー（ch34xser_macos）" },
    url: WCH_MACOS_DRIVER_REPO_URL,
  },
  microsoftUsbser: {
    label: { en: "Microsoft: USB serial driver (Usbser.sys)", ja: "Microsoft：USB シリアルドライバー（Usbser.sys）" },
    url: MICROSOFT_USBSER_URL,
  },
  ftdi: {
    label: { en: "FTDI VCP drivers", ja: "FTDI VCP ドライバー" },
    url: FTDI_VCP_DRIVER_URL,
  },
} satisfies Record<string, LocalizedLink>;

const DOWNLOAD = {
  silabs: {
    label: { en: "Silicon Labs CP210x VCP driver", ja: "Silicon Labs CP210x VCP ドライバー" },
    url: SILABS_CP210X_DRIVER_URL,
  },
  wchCh340Windows: {
    label: { en: "WCH CH340/CH341 Windows driver page", ja: "WCH の CH340/CH341 用 Windows ドライバー" },
    url: WCH_CH340_WINDOWS_DRIVER_URL,
  },
  wchDownloads: {
    label: { en: "WCH download page", ja: "WCH のダウンロードページ" },
    url: WCH_DOWNLOADS_URL,
  },
  wchMac: {
    label: { en: "WCH macOS driver", ja: "WCH の macOS 用ドライバー" },
    url: WCH_MACOS_DRIVER_REPO_URL,
  },
  ftdi: {
    label: { en: "FTDI VCP driver", ja: "FTDI VCP ドライバー" },
    url: FTDI_VCP_DRIVER_URL,
  },
} satisfies Record<string, LocalizedLink>;

const WCH_CH340_PIDS = new Set([0x7523, 0x7522, 0x5523]);
const WCH_CDC_PIDS = new Set([0x55d2, 0x55d3, 0x55d4, 0x55d7, 0x55d8]);
const FTDI_KERNEL_PIDS = new Set([0x6001, 0x6010, 0x6011, 0x6014, 0x6015]);

function groupFor(vid: number | null | undefined, pid: number | null | undefined): DriverGroup {
  if (vid === 0x303a) return pid === 0x1001 ? "espressif-native" : pid === 0x0002 ? "espressif-s2" : "espressif-other";
  if (vid === 0x10c4) return "silabs-cp210x";
  if (vid === 0x1a86) {
    if (typeof pid === "number" && WCH_CH340_PIDS.has(pid)) return "wch-ch340";
    if (typeof pid === "number" && WCH_CDC_PIDS.has(pid)) return "wch-cdc";
    return "wch-other";
  }
  if (vid === 0x0403) return "ftdi";
  return "unknown";
}

function sameOnEveryOs(text: Localized): Record<OsId, OsDriverAnswer> {
  const entry: OsDriverAnswer = { need: "unknown", text, port: null };
  return { mac: entry, linux: entry, windows: entry };
}

const WCH_MAC_NOTE: Localized = {
  en: "If no /dev/cu.* port appears, install WCH's macOS driver. WCH lists it for OS X 10.9 through 10.15 and for macOS 11 and later, and says the port is then named wchusbserial followed by a number.",
  ja: "/dev/cu.* にポートが出ない場合は、WCH の macOS 用ドライバーを入れます。対応は OS X 10.9〜10.15 と macOS 11 以降で、導入後のポート名は wchusbserial に番号が付いた形になると WCH は説明しています。",
};

/** Which driver a USB serial chip needs on each operating system. */
export function usbDriverAnswer(vid?: number | null, pid?: number | null): UsbDriverAnswer {
  const chip = identifyUsbSerialChip(vid, pid);
  const group = groupFor(vid, pid);

  switch (group) {
    case "espressif-native":
      return {
        chip,
        group,
        summary: {
          en: "This is the ESP32 chip's own USB port (USB-Serial/JTAG). There is no bridge chip on this connection, so no CH340, CP210x or FTDI driver applies.",
          ja: "ESP32 チップに内蔵された USB ポート（USB-Serial/JTAG）です。USB ブリッジを通らない接続なので、CH340・CP210x・FTDI のドライバーは使いません。",
        },
        byOs: {
          mac: {
            need: "none",
            text: {
              en: "Espressif says macOS needs no manual driver install. The port appears as /dev/cu.*.",
              ja: "Espressif は、macOS ではドライバーを手動で入れる必要はないとしています。ポートは /dev/cu.* として現れます。",
            },
            port: "/dev/cu.*",
          },
          linux: {
            need: "none",
            text: {
              en: "Espressif says Linux needs no manual driver install. The port appears as /dev/ttyACM*.",
              ja: "Espressif は、Linux ではドライバーを手動で入れる必要はないとしています。ポートは /dev/ttyACM* として現れます。",
            },
            port: "/dev/ttyACM*",
          },
          windows: {
            need: "automatic",
            text: {
              en: "Espressif says Windows 10 and later install the driver automatically when the computer is connected to the internet. Windows 7 and 8 need a manual install; Espressif's page has the driver and a Zadig fallback.",
              ja: "Espressif によると、Windows 10 以降ではインターネットに接続していればドライバーが自動で入ります。Windows 7 と 8 では手動での導入が必要で、Espressif のページにドライバーと Zadig を使う代替手順があります。",
            },
            port: "COM*",
          },
        },
        sources: [SOURCE.espressifIds, SOURCE.espressifJtagDriver, SOURCE.espressifJtagConsole],
      };

    case "espressif-s2":
      return {
        chip,
        group,
        summary: {
          en: "Espressif lists 303a:0002 as the ESP32-S2's built-in USB-OTG port. The ESP32-S2 does not use the USB-Serial/JTAG id that the S3 and C-series chips share.",
          ja: "Espressif の表では、303a:0002 は ESP32-S2 内蔵の USB-OTG ポートです。ESP32-S2 は、S3 や C シリーズが共通で使う USB-Serial/JTAG の ID とは別の ID を使います。",
        },
        byOs: sameOnEveryOs({
          en: "We found no Espressif statement about a driver for this port, so we can't say whether one is needed. Check your board's guide.",
          ja: "このポートのドライバーについて Espressif の記載を確認できなかったため、要否は判断できません。ボードの資料を確認してください。",
        }),
        sources: [SOURCE.espressifIds],
      };

    case "espressif-other":
      return {
        chip,
        group,
        summary: {
          en: "The vendor id 303a is Espressif's, but this product id isn't in Espressif's table of ids built into the chips.",
          ja: "ベンダー ID 303a は Espressif のものですが、このプロダクト ID は Espressif のチップ内蔵 ID 一覧にありません。",
        },
        byOs: sameOnEveryOs({
          en: "We can't tell which driver applies to this id. Check your board's guide.",
          ja: "この ID に対応するドライバーは判断できません。ボードの資料を確認してください。",
        }),
        sources: [SOURCE.espressifIds],
      };

    case "silabs-cp210x":
      return {
        chip,
        group,
        summary: {
          en: "A Silicon Labs CP210x USB-to-UART bridge. CP2102 and CP2104 belong to this family and use the same CP210x driver.",
          ja: "Silicon Labs の CP210x 系 USB-UART ブリッジです。CP2102 や CP2104 はこの系列に含まれ、同じ CP210x ドライバーを使います。",
        },
        byOs: {
          mac: {
            need: "install-if-missing",
            text: {
              en: "Espressif says the driver is normally bundled with the operating system. If no /dev/cu.* port appears, install Silicon Labs' CP210x VCP driver. On macOS High Sierra (10.13) you may also have to allow it under Security & Privacy.",
              ja: "Espressif によると、ドライバーは通常 OS に含まれています。/dev/cu.* にポートが出ない場合は Silicon Labs の CP210x VCP ドライバーを入れます。macOS High Sierra（10.13）では「セキュリティとプライバシー」で読み込みを許可する必要がある場合があります。",
            },
            port: "/dev/cu.SLAB_USBtoUART",
            download: DOWNLOAD.silabs,
          },
          linux: {
            need: "none",
            text: {
              en: "The Linux kernel's cp210x driver lists 10c4:ea60 as the Silicon Labs factory default id, so there is nothing to install.",
              ja: "Linux カーネルの cp210x ドライバーが 10c4:ea60 を Silicon Labs の出荷時 ID として登録しているため、追加するものはありません。",
            },
            port: "/dev/ttyUSB*",
          },
          windows: {
            need: "install-if-missing",
            text: {
              en: "Espressif says the driver is normally bundled with the operating system and installs when you plug the board in. If Device Manager shows the board under Other devices instead of Ports (COM & LPT), install Silicon Labs' CP210x VCP driver.",
              ja: "Espressif によると、ドライバーは通常 OS に含まれ、接続時に自動で入ります。デバイス マネージャーで「ポート (COM と LPT)」ではなく「ほかのデバイス」に表示される場合は、Silicon Labs の CP210x VCP ドライバーを入れます。",
            },
            port: "COM*",
            download: DOWNLOAD.silabs,
          },
        },
        sources: [SOURCE.espressifSerial, SOURCE.kernelCp210x, SOURCE.silabs],
      };

    case "wch-ch340":
      return {
        chip,
        group,
        summary: {
          en: "A WCH CH340-family USB-to-serial bridge. WCH's own driver lists 1a86:7523 as the CH340, 7522 as the CH340K and 5523 as the CH341.",
          ja: "WCH の CH340 系 USB シリアルブリッジです。WCH 自身のドライバーでは、1a86:7523 が CH340、7522 が CH340K、5523 が CH341 です。",
        },
        byOs: {
          mac: {
            need: "install-if-missing",
            text: WCH_MAC_NOTE,
            port: "/dev/cu.wchusbserial*",
            download: DOWNLOAD.wchMac,
          },
          linux: {
            need: "none",
            text: {
              en: "The Linux kernel's ch341 driver lists this id, and WCH says that driver has been in the mainline kernel since 2.6.24. There is nothing to install.",
              ja: "Linux カーネルの ch341 ドライバーがこの ID を登録しており、WCH もこのドライバーがカーネル 2.6.24 から標準で入っていると説明しています。追加するものはありません。",
            },
            port: "/dev/ttyUSB*",
          },
          windows: {
            need: "install-if-missing",
            text: {
              en: "If Device Manager shows the board under Other devices instead of Ports (COM & LPT), install the CH340/CH341 driver from WCH, the chip's maker. Download it from WCH only.",
              ja: "デバイス マネージャーで「ポート (COM と LPT)」ではなく「ほかのデバイス」に表示される場合は、チップのメーカーである WCH の CH340/CH341 用ドライバーを入れます。入手先は WCH だけにしてください。",
            },
            port: "COM*",
            download: DOWNLOAD.wchCh340Windows,
          },
        },
        sources: [SOURCE.wchCh341Ids, SOURCE.wchCh341Readme, SOURCE.kernelCh341, SOURCE.wchMac],
      };

    case "wch-cdc":
      return {
        chip,
        group,
        summary: {
          en: "A WCH bridge from the CH342 / CH343 / CH9102 family. WCH's own driver lists 1a86:55d2 as the CH342, 55d3 as the CH343, 55d4 as the CH9102, 55d7 as the CH9103 and 55d8 as the CH9101, and WCH says these chips follow the USB CDC standard.",
          ja: "WCH の CH342・CH343・CH9102 系ブリッジです。WCH 自身のドライバーでは、1a86:55d2 が CH342、55d3 が CH343、55d4 が CH9102、55d7 が CH9103、55d8 が CH9101 です。WCH はこれらのチップが USB CDC 規格に準拠していると説明しています。",
        },
        byOs: {
          mac: {
            need: "install-if-missing",
            text: WCH_MAC_NOTE,
            port: "/dev/cu.wchusbserial*",
            download: DOWNLOAD.wchMac,
          },
          linux: {
            need: "none",
            text: {
              en: "WCH says these chips work with Linux's default CDC-ACM driver (cdc-acm), so there is nothing to install. WCH's own ch343ser driver is optional and adds chip-specific features.",
              ja: "WCH によると、これらのチップは Linux 標準の CDC-ACM ドライバー（cdc-acm）で動作するため、追加するものはありません。WCH の ch343ser ドライバーは任意で、チップ固有の機能を使うためのものです。",
            },
            port: "/dev/ttyACM*",
          },
          windows: {
            need: "install-if-missing",
            text: {
              en: "WCH says the chip follows the USB CDC standard, and Microsoft says Windows loads its own Usbser.sys driver for devices that declare the CDC class. If Device Manager still shows the board under Other devices, get the Windows driver for your chip from WCH's download page.",
              ja: "WCH はこのチップが USB CDC 規格に準拠しているとし、Microsoft は CDC クラスを名乗る機器に Windows 標準の Usbser.sys が読み込まれるとしています。それでもデバイス マネージャーの「ほかのデバイス」に表示される場合は、WCH のダウンロードページでチップに合う Windows 用ドライバーを入手してください。",
            },
            port: "COM*",
            download: DOWNLOAD.wchDownloads,
          },
        },
        sources: [SOURCE.wchCh343Ids, SOURCE.wchCh343Readme, SOURCE.wchMac, SOURCE.microsoftUsbser],
      };

    case "wch-other": {
      const text: Localized = {
        en: "The vendor id 1a86 is WCH's, but we don't have this product id in our table. Read the chip's name off the board, then get its driver from WCH.",
        ja: "ベンダー ID 1a86 は WCH のものですが、このプロダクト ID は当サイトの表にありません。基板上のチップ名を確認し、WCH からドライバーを入手してください。",
      };
      return {
        chip,
        group,
        summary: {
          en: "A WCH USB chip whose product id we don't have in our table.",
          ja: "WCH の USB チップですが、このプロダクト ID は当サイトの表にありません。",
        },
        byOs: {
          mac: { need: "unknown", text, port: null },
          linux: { need: "unknown", text, port: null },
          windows: { need: "unknown", text, port: null },
        },
        sources: [SOURCE.wchCh341Ids, SOURCE.wchCh343Ids, SOURCE.wchMac],
      };
    }

    case "ftdi": {
      const inKernel = typeof pid === "number" && FTDI_KERNEL_PIDS.has(pid);
      return {
        chip,
        group,
        summary: {
          en: "An FTDI USB-to-UART bridge. FTDI's driver for serial ports is called the Virtual COM Port (VCP) driver.",
          ja: "FTDI の USB-UART ブリッジです。FTDI のシリアルポート用ドライバーは Virtual COM Port（VCP）ドライバーと呼ばれます。",
        },
        byOs: {
          mac: {
            need: "install-if-missing",
            text: {
              en: "Espressif says the driver is normally bundled with the operating system. If no /dev/cu.* port appears, install FTDI's VCP driver. On macOS High Sierra (10.13) you may also have to allow it under Security & Privacy.",
              ja: "Espressif によると、ドライバーは通常 OS に含まれています。/dev/cu.* にポートが出ない場合は FTDI の VCP ドライバーを入れます。macOS High Sierra（10.13）では「セキュリティとプライバシー」で読み込みを許可する必要がある場合があります。",
            },
            port: "/dev/cu.usbserial-*",
            download: DOWNLOAD.ftdi,
          },
          linux: inKernel
            ? {
                need: "none",
                text: {
                  en: "The Linux kernel's ftdi_sio driver lists this FTDI id, so there is nothing to install.",
                  ja: "Linux カーネルの ftdi_sio ドライバーがこの FTDI の ID を登録しているため、追加するものはありません。",
                },
                port: "/dev/ttyUSB*",
              }
            : {
                need: "unknown",
                text: {
                  en: "The vendor id is FTDI's, but this product id isn't one of the standard FTDI ids we checked in the Linux kernel's ftdi_sio list. Check your adapter's guide.",
                  ja: "ベンダー ID は FTDI のものですが、このプロダクト ID は、当サイトが Linux カーネルの ftdi_sio 一覧で確認した標準 ID に含まれません。アダプターの資料を確認してください。",
                },
                port: null,
              },
          windows: {
            need: "install-if-missing",
            text: {
              en: "Espressif says the driver is normally bundled with the operating system and installs when you plug the board in. If Device Manager shows the board under Other devices instead of Ports (COM & LPT), install FTDI's VCP driver.",
              ja: "Espressif によると、ドライバーは通常 OS に含まれ、接続時に自動で入ります。デバイス マネージャーで「ポート (COM と LPT)」ではなく「ほかのデバイス」に表示される場合は、FTDI の VCP ドライバーを入れます。",
            },
            port: "COM*",
            download: DOWNLOAD.ftdi,
          },
        },
        sources: [SOURCE.espressifSerial, SOURCE.kernelFtdi, SOURCE.ftdi],
      };
    }

    default:
      return {
        chip,
        group: "unknown",
        summary: {
          en: "This id isn't one of the USB serial chips in our table. It may be another kind of USB device, such as a hub, a keyboard or a debug probe.",
          ja: "この ID は当サイトの表にある USB シリアルチップではありません。ハブ、キーボード、デバッグプローブなど別の種類の USB 機器の可能性があります。",
        },
        byOs: sameOnEveryOs({
          en: "We can't name a driver for this id. Unplug the board and read the id again to make sure it belongs to the board.",
          ja: "この ID のドライバーは特定できません。ボードを抜いてもう一度 ID を確認し、ボードのものかどうか確かめてください。",
        }),
        sources: [],
      };
  }
}

export interface DriverReferenceRow {
  vidPid: string;
  chip: string;
  group: DriverGroup;
}

/** Rows for the reference table on the page. Chip names follow the id's source. */
export const DRIVER_REFERENCE_ROWS: readonly DriverReferenceRow[] = [
  { vidPid: "303a:1001", chip: "ESP32-S3 / C3 / C5 / C6 / C61 / H2 / P4 (USB-Serial/JTAG)", group: "espressif-native" },
  { vidPid: "303a:0002", chip: "ESP32-S2 (USB-OTG)", group: "espressif-s2" },
  { vidPid: "10c4:ea60", chip: "Silicon Labs CP210x (CP2102, CP2104)", group: "silabs-cp210x" },
  { vidPid: "1a86:7523", chip: "WCH CH340", group: "wch-ch340" },
  { vidPid: "1a86:7522", chip: "WCH CH340K", group: "wch-ch340" },
  { vidPid: "1a86:5523", chip: "WCH CH341", group: "wch-ch340" },
  { vidPid: "1a86:55d2", chip: "WCH CH342", group: "wch-cdc" },
  { vidPid: "1a86:55d3", chip: "WCH CH343", group: "wch-cdc" },
  { vidPid: "1a86:55d4", chip: "WCH CH9102", group: "wch-cdc" },
  { vidPid: "0403:6001", chip: "FTDI FT232", group: "ftdi" },
  { vidPid: "0403:6010", chip: "FTDI FT2232", group: "ftdi" },
  { vidPid: "0403:6015", chip: "FTDI FT-X (FT230X, FT231X)", group: "ftdi" },
];

/** Every source the driver finder page relies on, for its Sources list. */
export const DRIVER_FINDER_SOURCES: readonly LocalizedLink[] = [
  {
    label: {
      en: "Chrome for Developers: Web Serial API (requestPort, getInfo, Chrome 89)",
      ja: "Chrome for Developers：Web Serial API（requestPort、getInfo、Chrome 89）",
    },
    url: CHROME_WEB_SERIAL_URL,
  },
  SOURCE.espressifIds,
  SOURCE.espressifJtagDriver,
  SOURCE.espressifJtagConsole,
  SOURCE.espressifSerial,
  SOURCE.silabs,
  SOURCE.kernelCp210x,
  SOURCE.wchCh341Ids,
  SOURCE.wchCh341Readme,
  SOURCE.kernelCh341,
  SOURCE.wchCh343Ids,
  SOURCE.wchCh343Readme,
  SOURCE.wchMac,
  DOWNLOAD.wchCh340Windows,
  DOWNLOAD.wchDownloads,
  SOURCE.ftdi,
  SOURCE.kernelFtdi,
  SOURCE.microsoftUsbser,
  {
    label: {
      en: "Microsoft: standard USB identifiers (hardware ID format)",
      ja: "Microsoft：USB の標準識別子（ハードウェア ID の形式）",
    },
    url: MICROSOFT_USB_IDS_URL,
  },
  {
    label: { en: "Microsoft: Device Manager Details tab", ja: "Microsoft：デバイス マネージャーの「詳細」タブ" },
    url: MICROSOFT_DEVICE_MANAGER_DETAILS_URL,
  },
  {
    label: { en: "Apple: System Information", ja: "Apple：システム情報" },
    url: APPLE_SYSTEM_INFORMATION_URL,
  },
];
