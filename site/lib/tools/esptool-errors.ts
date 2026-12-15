// ESP32 "Failed to connect" fixer: match an esptool, Arduino IDE or PlatformIO
// upload log against the messages esptool prints, and read an ESP32 ROM boot
// banner.
//
// Every cause and fix comes from a page read on 2026-12-14:
// - esptool troubleshooting (the "Common Errors" list and "Bootloader Won't
//   Respond"), esptool boot mode selection, Espressif's serial connection guide
//   and the USB Serial/JTAG console page.
// - The message strings themselves: esptool.py v2.8 and v3.2 source (v3.1 still
//   prints "Timed out waiting for packet ..."; v3.2 is the first release with
//   "No serial data received."), and esptool v4.7.0 loader.py for the wording
//   and hints it prints when the port cannot be opened.

import type { Localized, LocalizedLink } from "./usb-drivers";
import {
  CHROME_WEB_SERIAL_URL,
  ESPRESSIF_SERIAL_GUIDE_URL,
  ESPRESSIF_USB_SERIAL_JTAG_CONSOLE_URL,
  ESPTOOL_BOOT_MODE_URL,
  ESPTOOL_TROUBLESHOOTING_URL,
  ESPTOOL_V28_SOURCE_URL,
  ESPTOOL_V32_SOURCE_URL,
  ESPTOOL_V47_LOADER_SOURCE_URL,
} from "./sources";

export type ErrorPatternId =
  | "serial-exception"
  | "wrong-boot-mode"
  | "no-sync-reply"
  | "invalid-head-of-packet"
  | "write-ram-timeout"
  | "stream-stopped"
  | "no-serial-data"
  | "failed-to-connect";

export type SerialHint = "permission" | "busy" | "missing";

export type BootMode = "download" | "normal" | "other" | "no-banner" | "unreadable" | "empty";

export interface BootLogReading {
  mode: BootMode;
  /** The `boot:0xNN` value, which Espressif describes as the strapping pin value. */
  bootValue: string | null;
  /** The name in brackets after `boot:0xNN`, for example SPI_FAST_FLASH_BOOT. */
  modeName: string | null;
  /** The name in brackets after `rst:0xNN`, for example POWERON_RESET. */
  resetReason: string | null;
}

export interface DecodedLog {
  /** The most specific message found, or null when none matched. */
  pattern: ErrorPatternId | null;
  /** Other messages found in the same log, most specific first. */
  also: ErrorPatternId[];
  /** True when the log uses the "Timed out waiting for packet ..." wording of older esptool. */
  legacyWording: boolean;
  /** The value in "Wrong boot mode detected (0xNN)". */
  bootValue: string | null;
  /** The byte in "Invalid head of packet (0xNN)". */
  packetByte: string | null;
  serialHint: SerialHint | null;
  esptoolVersion: string | null;
  chip: string | null;
  port: string | null;
  bootLog: BootLogReading | null;
}

/** Longest log the decoder reads. */
export const LOG_INPUT_LIMIT = 100_000;

// A serial port as it appears in an upload log.
const PORT_NAME = String.raw`(?:\/dev\/(?:tty|cu)[.\w-]*|\bCOM\d+\b)`;
// Operating system and pySerial wording that is only a port problem when it is
// about a port: "[Errno 2] No such file or directory: 'build/app.bin'" and
// "esptool: Permission denied" are not.
const OS_ERROR = String.raw`(?:\[Errno \d+\]|Permission denied|Access is denied|PermissionError|FileNotFoundError|No such file|cannot find the file|Resource busy|Device not configured|could not open)`;
/** A line that says the computer could not use the serial port. */
const SERIAL_PORT_ERROR = new RegExp(
  String.raw`serial exception error occurred|SerialException|could not open port|${PORT_NAME}[^\n]*${OS_ERROR}|${OS_ERROR}[^\n]*${PORT_NAME}`,
  "i",
);

// Most specific first. "Failed to connect" wraps most of the others, so it is
// only the answer when nothing more specific is present. It has to be esptool's
// own line: "Failed to connect to <chip>" (esptool names the chip, or says
// "Espressif device" when it has not identified one) or "A fatal error
// occurred: Failed to connect". A sketch's "wifi: Failed to connect to AP" is
// not an upload error.
const PATTERNS: ReadonlyArray<[ErrorPatternId, RegExp]> = [
  ["serial-exception", SERIAL_PORT_ERROR],
  ["wrong-boot-mode", /Wrong boot mode detected/i],
  ["no-sync-reply", /getting no sync reply|serial TX path seems to be down/i],
  ["invalid-head-of-packet", /Invalid head of packet/i],
  ["write-ram-timeout", /Failed to write to target RAM/i],
  ["stream-stopped", /Serial data stream stopped|Packet content transfer stopped|Timed out waiting for packet content/i],
  ["no-serial-data", /No serial data received|Timed out waiting for packet header/i],
  ["failed-to-connect", /Failed to connect to (?:ESP\d[\w-]*|Espressif device)|A fatal error occurred:\s*Failed to connect/i],
];

/**
 * Which kind of port problem the log shows. This follows the table in esptool
 * v4.7.0 loader.py, which reads the operating system's message, not esptool's
 * own summary:
 * - "Errno 2" or "FileNotFoundError": "Check if the port is correct and ESP connected".
 * - "Access is denied" (Windows): "Check if the port is not used by another task".
 * - "Permission denied" (Linux only): "Try to add user into dialout group".
 * esptool's summary line, "the port is busy or doesn't exist", names two causes
 * at once, so without one of the messages above there is no hint.
 */
function serialHintFor(log: string): SerialHint | null {
  // A hint esptool printed itself settles it.
  if (/Hint: Check if the port is correct and ESP connected/i.test(log)) return "missing";
  if (/Hint: Check if the port is not used by another task/i.test(log)) return "busy";
  if (/Hint: Try to add user into dialout group/i.test(log)) return "permission";

  // Otherwise go by the operating system's message, on the lines about the port only.
  const lines = log.split(/\r?\n/).filter((line) => SERIAL_PORT_ERROR.test(line)).join("\n");
  if (/Errno 2\b|FileNotFoundError|No such file|cannot find the file|Device not configured/i.test(lines)) return "missing";
  if (/Access is denied|Resource busy/i.test(lines)) return "busy";
  if (/Permission denied/i.test(lines)) return "permission";
  // esptool up to v4.6: "Could not open <port>, the port doesn't exist".
  if (/the port doesn['’]t exist/i.test(lines)) return "missing";
  return null;
}

/** Longest serial capture the boot message reader looks at; it reads the end. */
export const BOOT_LOG_LIMIT = 200_000;

function lastMatch(text: string, pattern: RegExp): RegExpMatchArray | null {
  let last: RegExpMatchArray | null = null;
  for (const match of text.matchAll(pattern)) last = match;
  return last;
}

/**
 * Read the reset and boot mode line an ESP32 ROM prints after reset. When the
 * text holds more than one, the last reset is the one that counts: a board that
 * was running prints its own output first, then the banner of the reset the
 * person just pressed.
 */
export function classifyBootLog(text: string): BootLogReading {
  const input = (text ?? "").slice(-BOOT_LOG_LIMIT);
  const boot = lastMatch(input, /boot:\s*(0x[0-9a-f]+)\s*\(([A-Z0-9_]+)/gi);
  const reset = lastMatch(input, /rst:\s*0x[0-9a-f]+\s*\(([A-Z0-9_]+)\)/gi);
  const reading = {
    bootValue: boot ? boot[1]!.toLowerCase() : null,
    modeName: boot ? boot[2]!.toUpperCase() : null,
    resetReason: reset ? reset[1]!.toUpperCase() : null,
  };
  if (input.trim() === "") return { mode: "empty", ...reading };
  if (boot) {
    // Espressif: "DOWNLOAD_BOOT(UART0/UART1/SDIO_REI_REO_V2) or DOWNLOAD(USB/UART0)
    // or similar" is download mode; SPI_FAST_FLASH_BOOT is the normal boot.
    if (reading.modeName!.startsWith("DOWNLOAD")) return { mode: "download", ...reading };
    return { mode: reading.modeName === "SPI_FAST_FLASH_BOOT" ? "normal" : "other", ...reading };
  }
  // No banner line, but the ROM's download prompt: esptool itself looks for this text.
  if (/waiting for download/i.test(input)) return { mode: "download", ...reading };
  const visible = input.replace(/\s/g, "");
  const readable = visible.replace(/[^\x20-\x7e]/g, "").length;
  return { mode: visible.length > 0 && readable / visible.length < 0.7 ? "unreadable" : "no-banner", ...reading };
}

/** Find the esptool error in an upload log and pull out the version, chip and port. */
export function decodeEsptoolLog(text: string): DecodedLog {
  const log = (text ?? "").slice(0, LOG_INPUT_LIMIT);
  const matched = PATTERNS.filter(([, test]) => test.test(log)).map(([id]) => id);
  const specific = matched.filter((id) => id !== "failed-to-connect");
  const pattern = specific[0] ?? matched[0] ?? null;

  const version = /esptool(?:\.py)?\s+v(\d+(?:\.\d+)+)/i.exec(log);
  // esptool 4.x says "Failed to connect to Espressif device" when it has not
  // identified the chip. That is not a chip name, so it is not reported as one.
  const chip = /Chip is (ESP\d[\w-]*)/.exec(log) ?? /Failed to connect to (ESP\d[\w-]*)/.exec(log);
  const namedPort = /Serial port\s+(\S+)/i.exec(log);
  const anyPort = /\b(COM\d+)\b/i.exec(log) ?? /(\/dev\/(?:cu|tty)[.\w-]+)/.exec(log);
  const port = (namedPort?.[1] ?? anyPort?.[1] ?? "").replace(/[:,.'"]+$/, "") || null;
  const wrongBoot = /Wrong boot mode detected \((0x[0-9a-f]+)\)/i.exec(log);
  const packet = /Invalid head of packet \((0x[0-9a-f]+)\)/i.exec(log);

  return {
    pattern,
    also: specific.slice(1),
    legacyWording: /Timed out waiting for packet/i.test(log),
    bootValue: wrongBoot ? wrongBoot[1]! : null,
    packetByte: packet ? packet[1]! : null,
    serialHint: pattern === "serial-exception" ? serialHintFor(log) : null,
    esptoolVersion: version ? version[1]! : null,
    chip: chip ? chip[1]! : null,
    port: port && /^com\d+$/i.test(port) ? port.toUpperCase() : port,
    bootLog: /boot:\s*0x[0-9a-f]+/i.test(log) ? classifyBootLog(log) : null,
  };
}

/**
 * The fixes to show for a decoded log, in order. A port error is sorted by what
 * the operating system said: the matching fix comes first, and the Linux group
 * fix is left out unless the log shows Linux refusing access.
 */
export function fixesForLog(decoded: DecodedLog): FixId[] {
  if (!decoded.pattern) return [];
  const fixes = ERROR_GUIDES[decoded.pattern].fixes;
  if (decoded.pattern !== "serial-exception") return [...fixes];
  const first: FixId | null =
    decoded.serialHint === "permission"
      ? "linux-dialout"
      : decoded.serialHint === "busy"
        ? "close-port-users"
        : decoded.serialHint === "missing"
          ? "port-exists"
          : null;
  const kept = fixes.filter((id) => id !== "linux-dialout" || decoded.serialHint === "permission");
  return first ? [first, ...kept.filter((id) => id !== first)] : kept;
}

export type FixId =
  | "manual-download-mode"
  | "right-port"
  | "close-port-users"
  | "auto-reset-circuit"
  | "boot-pins"
  | "stable-power"
  | "remove-gpio-devices"
  | "slow-baud"
  | "check-tx-line"
  | "better-cable"
  | "off-breadboard"
  | "chip-and-trace"
  | "linux-dialout"
  | "port-exists"
  | "driver-check"
  | "native-usb-recover"
  | "raise-timeouts"
  | "change-driver-or-adapter"
  | "shorten-usb-path";

export interface Fix {
  title: Localized;
  body: Localized;
  command?: string;
  /** Another Hackshop tool that carries on from this step. */
  tool?: "port-finder" | "driver-finder";
  source: LocalizedLink;
}

const SRC = {
  troubleshooting: {
    label: { en: "esptool troubleshooting", ja: "esptool のトラブルシューティング" },
    url: ESPTOOL_TROUBLESHOOTING_URL,
  },
  bootMode: {
    label: { en: "esptool: boot mode selection", ja: "esptool：起動モードの選択" },
    url: ESPTOOL_BOOT_MODE_URL,
  },
  serialGuide: {
    label: { en: "Espressif: establish a serial connection", ja: "Espressif：シリアル接続の確立" },
    url: ESPRESSIF_SERIAL_GUIDE_URL,
  },
  usbConsole: {
    label: { en: "Espressif: USB Serial/JTAG controller console", ja: "Espressif：USB Serial/JTAG コントローラーのコンソール" },
    url: ESPRESSIF_USB_SERIAL_JTAG_CONSOLE_URL,
  },
  esptool28: {
    label: { en: "esptool.py v2.8 source (older wording)", ja: "esptool.py v2.8 のソース（旧表記）" },
    url: ESPTOOL_V28_SOURCE_URL,
  },
  esptool32: {
    label: { en: "esptool.py v3.2 source (current wording)", ja: "esptool.py v3.2 のソース（現行表記）" },
    url: ESPTOOL_V32_SOURCE_URL,
  },
  esptool47: {
    label: { en: "esptool v4.7.0 loader.py (port errors and hints)", ja: "esptool v4.7.0 の loader.py（ポートのエラーとヒント）" },
    url: ESPTOOL_V47_LOADER_SOURCE_URL,
  },
} satisfies Record<string, LocalizedLink>;

export const FIXES: Record<FixId, Fix> = {
  "manual-download-mode": {
    title: { en: "Put the board in download mode by hand", ja: "手動でダウンロードモードに入れる" },
    body: {
      en: "Hold the BOOT button, press and release EN (often labelled RESET or RST), then let go of BOOT and upload again. If it still fails, keep BOOT held down while the upload starts.",
      ja: "BOOT ボタンを押したまま EN（RESET や RST と表記されることもあります）を押して離し、BOOT を離してからもう一度書き込みます。それでも失敗する場合は、書き込みが始まるまで BOOT を押し続けてください。",
    },
    source: SRC.bootMode,
  },
  "right-port": {
    title: { en: "Check the upload uses the board's port", ja: "書き込み先のポートを確認する" },
    body: {
      en: "Make sure the port passed to esptool or picked in your IDE is the one that appears when you plug the board in.",
      ja: "esptool に渡したポート、または IDE で選んだポートが、ボードを接続したときに現れるポートと同じか確認します。",
    },
    tool: "port-finder",
    source: SRC.troubleshooting,
  },
  "close-port-users": {
    title: { en: "Close other programs using the port", ja: "ポートを使っているほかのアプリを閉じる" },
    body: {
      en: "A serial monitor left open in another window is a common pitfall. Check too that no other software, such as modem-manager on Linux, is talking to the port.",
      ja: "別のウィンドウで開いたままのシリアルモニターはよくある原因です。Linux の modem-manager など、ほかのソフトウェアがポートにアクセスしていないかも確認します。",
    },
    source: SRC.troubleshooting,
  },
  "auto-reset-circuit": {
    title: { en: "Check the automatic reset circuit", ja: "自動リセット回路を確認する" },
    body: {
      en: "esptool resets the board through the USB chip's DTR and RTS lines, which must reach GPIO0 and EN. Some third-party boards leave out the capacitor on EN; Espressif says adding 1 µF or more between EN and GND may make automatic reset more reliable.",
      ja: "esptool は USB チップの DTR と RTS を使ってボードをリセットします。この 2 本が GPIO0 と EN につながっている必要があります。EN のコンデンサーを省いた他社製ボードもあり、Espressif は EN と GND の間に 1 µF 以上を追加すると自動リセットが安定する場合があるとしています。",
    },
    source: SRC.bootMode,
  },
  "boot-pins": {
    title: { en: "Check the boot pins", ja: "起動モードを決めるピンを確認する" },
    body: {
      en: "On the original ESP32, GPIO0 must be low at reset to enter the serial bootloader and GPIO2 must be unconnected or low. If GPIO12 is pulled high on a board with 3.3 V flash, flashing or booting can fail. Other chips, such as the ESP32-C3 and ESP32-C6, use different strapping pins; Espressif's boot mode page lists them for each chip.",
      ja: "初代 ESP32 では、リセット時に GPIO0 が Low でなければシリアルブートローダーに入りません。GPIO2 は未接続か Low にします。3.3 V のフラッシュを載せたボードで GPIO12 が High になっていると、書き込みや起動に失敗することがあります。ESP32-C3 や ESP32-C6 などのチップでは起動モードを決めるピンが異なり、Espressif の起動モードのページにチップごとの一覧があります。",
    },
    source: SRC.bootMode,
  },
  "stable-power": {
    title: { en: "Check the 3.3 V supply", ja: "3.3 V 電源を確認する" },
    body: {
      en: "The chip needs a stable 3.3 V supply with 200 to 300 mA peaks. The 3.3 V output of an FTDI adapter or an Arduino board does not supply enough current.",
      ja: "チップには、ピーク時 200〜300 mA を供給できる安定した 3.3 V 電源が必要です。FTDI アダプターや Arduino ボードの 3.3 V 出力では電流が足りません。",
    },
    source: SRC.troubleshooting,
  },
  "remove-gpio-devices": {
    title: { en: "Unplug anything wired to the GPIO pins", ja: "GPIO に接続した部品を外す" },
    body: {
      en: "If other devices are connected to GPIO pins, remove them and see whether the upload starts working.",
      ja: "GPIO にほかの部品をつないでいる場合は、外した状態で書き込めるか試します。",
    },
    source: SRC.troubleshooting,
  },
  "slow-baud": {
    title: { en: "Try a much slower speed", ja: "通信速度を大きく下げる" },
    body: {
      en: "Retry at a very low speed such as 9600 baud to rule out the baud rate. In esptool that is --baud 9600; in an IDE, pick the lowest upload speed it offers.",
      ja: "9600 baud のような低速で試し、通信速度が原因かどうかを切り分けます。esptool では --baud 9600 を指定し、IDE では選べる中で最も低い書き込み速度にします。",
    },
    source: SRC.troubleshooting,
  },
  "check-tx-line": {
    title: { en: "Check the line from the computer to the board", ja: "パソコンからボードへの信号線を確認する" },
    body: {
      en: "The board is sending but does not hear esptool. That points at the TX line running from the computer to the board: on a separate USB adapter, check the wire from the adapter's TX to the board's RX, and on a breadboard check the circuit.",
      ja: "ボードは送信していますが、esptool からの信号を受け取れていません。パソコンからボードへ向かう TX 側の経路を疑います。外付けの USB アダプターではアダプターの TX とボードの RX を結ぶ配線を、ブレッドボードでは回路を確認してください。",
    },
    source: SRC.troubleshooting,
  },
  "better-cable": {
    title: { en: "Swap the USB cable", ja: "USB ケーブルを交換する" },
    body: {
      en: "Espressif lists a bad quality USB cable first among the usual causes of this error. Try another cable that you know carries data.",
      ja: "Espressif は、このエラーの主な原因の最初に品質の悪い USB ケーブルを挙げています。データ通信に使えるとわかっている別のケーブルで試してください。",
    },
    source: SRC.troubleshooting,
  },
  "off-breadboard": {
    title: { en: "Take the board off the breadboard", ja: "ブレッドボードから外す" },
    body: {
      en: "A breadboard can short the board's SPI flash pins and cause this error. Flash the board on its own.",
      ja: "ブレッドボードがボードの SPI フラッシュ用ピンを短絡させ、このエラーの原因になることがあります。ボード単体で書き込んでください。",
    },
    source: SRC.troubleshooting,
  },
  "chip-and-trace": {
    title: { en: "Name the chip and trace the exchange", ja: "チップを指定し、通信内容を記録する" },
    body: {
      en: "Skip chip autodetection by naming the chip, for example --chip esp32. To see whether anything comes back at all, run esptool with --trace.",
      ja: "--chip esp32 のようにチップ名を指定して自動判別を省きます。応答が少しでも返っているかを見るには、esptool に --trace を付けて実行します。",
    },
    source: SRC.troubleshooting,
  },
  "linux-dialout": {
    title: { en: "Linux: join the dialout group", ja: "Linux：dialout グループに参加する" },
    body: {
      en: "On Linux your user needs read and write access to the port. Add yourself to the dialout group (uucp on Arch Linux), then log out and back in. This step is for Linux only.",
      ja: "Linux では、ユーザーにポートの読み書き権限が必要です。dialout グループ（Arch Linux では uucp）に自分を追加し、ログインし直します。この手順は Linux だけのものです。",
    },
    command: "sudo usermod -a -G dialout $USER",
    source: SRC.serialGuide,
  },
  "port-exists": {
    title: { en: "Check the port still exists", ja: "ポートが存在するか確認する" },
    body: {
      en: "The port named in the error may be gone: the board was unplugged, it reset, or the name changed. List the ports again and use the one the board adds.",
      ja: "エラーに出ているポートがなくなっている可能性があります。ボードが抜けた、リセットされた、名前が変わった、などが考えられます。ポートの一覧を取り直し、ボードの接続で増えたポートを使ってください。",
    },
    tool: "port-finder",
    source: SRC.troubleshooting,
  },
  "driver-check": {
    title: { en: "Check the USB driver", ja: "USB ドライバーを確認する" },
    body: {
      en: "Missing or faulty serial port drivers are one cause of this error. Identify the board's USB chip and get the driver from the chip's maker.",
      ja: "シリアルポートのドライバーが入っていない、または正常に動いていないことも原因になります。ボードの USB チップを調べ、チップのメーカーからドライバーを入手してください。",
    },
    tool: "driver-finder",
    source: SRC.troubleshooting,
  },
  "native-usb-recover": {
    title: { en: "Board with built-in USB: bring the port back", ja: "USB 内蔵チップのボード：ポートを復帰させる" },
    body: {
      en: "On chips with a built-in USB Serial/JTAG port, the port disappears if the program reconfigures the USB pins, switches the controller off, or goes into deep sleep. Espressif's fix is to pull GPIO0 low (hold BOOT) and reset the chip, which puts it back in download mode.",
      ja: "USB Serial/JTAG を内蔵したチップでは、プログラムが USB のピン設定を変えた場合、コントローラーを無効にした場合、ディープスリープに入った場合にポートが消えます。Espressif は、GPIO0 を Low にして（BOOT を押したまま）チップをリセットし、ダウンロードモードに戻す方法を案内しています。",
    },
    source: SRC.usbConsole,
  },
  "raise-timeouts": {
    title: { en: "Raise esptool's timeouts", ja: "esptool のタイムアウトを延ばす" },
    body: {
      en: "Espressif suggests an esptool configuration file that increases the internal timeouts, mainly timeout and mem_end_rom_timeout.",
      ja: "Espressif は、esptool の設定ファイルで内部タイムアウト（主に timeout と mem_end_rom_timeout）を延ばす方法を挙げています。",
    },
    source: SRC.troubleshooting,
  },
  "change-driver-or-adapter": {
    title: { en: "Update the USB driver or try another adapter", ja: "USB ドライバーを更新するか、別のアダプターを試す" },
    body: {
      en: "Some USB-to-serial drivers are unstable when larger packets are sent. Update or change the driver, or use a different USB-to-serial adapter.",
      ja: "USB シリアルのドライバーによっては、大きなパケットの転送時に動作が不安定になります。ドライバーを更新または変更するか、別の USB シリアルアダプターを使います。",
    },
    tool: "driver-finder",
    source: SRC.troubleshooting,
  },
  "shorten-usb-path": {
    title: { en: "Shorten the path between computer and board", ja: "パソコンとボードの間の経路を短くする" },
    body: {
      en: "Take USB hubs out of the path and use a shorter, properly shielded cable.",
      ja: "USB ハブを外し、短くてシールドのしっかりしたケーブルを使います。",
    },
    source: SRC.troubleshooting,
  },
};

export interface ErrorGuide {
  /** The message as esptool prints it. Shown verbatim in both languages. */
  message: string;
  title: Localized;
  cause: Localized;
  fixes: FixId[];
  sources: LocalizedLink[];
}

export const ERROR_GUIDES: Record<ErrorPatternId, ErrorGuide> = {
  "no-serial-data": {
    message: "No serial data received.",
    title: { en: "The board never answered", ja: "ボードから応答がありません" },
    cause: {
      en: "esptool did not receive a single byte from the board. Espressif says this usually means a hardware problem: the board isn't working, the RX/TX serial lines aren't connected, or the reset into download mode failed.",
      ja: "esptool はボードから 1 バイトも受け取れませんでした。Espressif は、多くの場合ハードウェア側の問題だとしています。ボードが動作していない、RX/TX の信号線がつながっていない、ダウンロードモードへのリセットに失敗している、のいずれかです。",
    },
    fixes: [
      "manual-download-mode", "right-port", "close-port-users", "auto-reset-circuit",
      "boot-pins", "stable-power", "remove-gpio-devices", "slow-baud",
    ],
    sources: [SRC.troubleshooting, SRC.bootMode, SRC.esptool32, SRC.esptool28],
  },
  "wrong-boot-mode": {
    message: "Wrong boot mode detected (0xXX)! The chip needs to be in download mode.",
    title: { en: "The board reset, but not into download mode", ja: "リセットはできましたが、ダウンロードモードに入っていません" },
    cause: {
      en: "Communication with the chip works: esptool saw the ROM boot log. But the chip is not being reset into download mode automatically.",
      ja: "チップとの通信はできており、esptool は ROM の起動ログを受け取っています。ただし、自動リセットでダウンロードモードに入れていません。",
    },
    fixes: ["manual-download-mode", "auto-reset-circuit", "boot-pins", "remove-gpio-devices"],
    sources: [SRC.troubleshooting, SRC.bootMode, SRC.esptool32],
  },
  "no-sync-reply": {
    message: "Download mode successfully detected, but getting no sync reply: The serial TX path seems to be down.",
    title: { en: "Download mode works, but the board can't hear the computer", ja: "ダウンロードモードには入れましたが、ボードが受信できていません" },
    cause: {
      en: "The chip reset into download mode and is sending data to the computer, but it gets nothing esptool sends. Espressif says this implies a problem with the TX line running from the computer to the board.",
      ja: "チップはダウンロードモードに入り、パソコンへデータを送っていますが、esptool が送ったデータを受け取れていません。Espressif は、パソコンからボードへ向かう TX 側の経路に問題があるとしています。",
    },
    fixes: ["check-tx-line", "remove-gpio-devices", "slow-baud", "close-port-users"],
    sources: [SRC.troubleshooting, SRC.esptool32],
  },
  "invalid-head-of-packet": {
    message: "Invalid head of packet (0xXX): Possible serial noise or corruption.",
    title: { en: "The reply arrived garbled", ja: "応答のデータが乱れています" },
    cause: {
      en: "esptool got bytes back, but not the start of a valid packet. Espressif lists three usual causes: a bad quality USB cable, a breadboard shorting the SPI flash pins, and the chip browning out during flashing.",
      ja: "esptool はデータを受け取りましたが、正しいパケットの先頭ではありませんでした。Espressif は主な原因として、品質の悪い USB ケーブル、ブレッドボードによる SPI フラッシュ用ピンの短絡、書き込み中の電圧低下の 3 つを挙げています。",
    },
    fixes: ["better-cable", "off-breadboard", "stable-power", "slow-baud", "chip-and-trace"],
    sources: [SRC.troubleshooting, SRC.esptool32],
  },
  "stream-stopped": {
    message: "Serial data stream stopped: Possible serial noise or corruption.",
    title: { en: "The reply started, then stopped", ja: "応答が途中で止まりました" },
    cause: {
      en: "esptool began receiving data and then the stream stopped. The message itself points at serial noise or corruption. Espressif's troubleshooting page has no entry for this exact message, so the steps below are its general checks for a connection that fails.",
      ja: "esptool はデータを受け取り始めましたが、途中で途切れました。メッセージ自体がシリアル通信のノイズやデータ化けの可能性を示しています。Espressif のトラブルシューティングにこのメッセージ専用の項目はないため、以下は接続に失敗するときの一般的な確認項目です。",
    },
    fixes: ["slow-baud", "better-cable", "stable-power", "remove-gpio-devices", "close-port-users"],
    sources: [SRC.esptool32, SRC.esptool28, SRC.troubleshooting],
  },
  "serial-exception": {
    message: "A serial exception error occurred",
    title: { en: "The computer could not use the port", ja: "パソコン側でポートを使えませんでした" },
    cause: {
      en: "This error comes from pySerial, the library esptool uses to reach the port, not from the board. Espressif lists the usual causes: the port is already in use by other software, the port doesn't exist, the device got disconnected, the serial port drivers are missing or faulty, or you don't have permission to access the port.",
      ja: "このエラーはボードではなく、esptool がポートへのアクセスに使うライブラリ pySerial から出ています。Espressif が挙げる主な原因は、ほかのソフトウェアがポートを使用中、ポートが存在しない、機器が途中で切断された、シリアルポートのドライバーが未導入または不具合、ポートへのアクセス権がない、の 5 つです。",
    },
    fixes: ["close-port-users", "port-exists", "linux-dialout", "driver-check", "native-usb-recover"],
    sources: [SRC.troubleshooting, SRC.esptool47, SRC.serialGuide, SRC.usbConsole],
  },
  "write-ram-timeout": {
    message: "Failed to write to target RAM (result was 0107: Operation timed out)",
    title: { en: "The link dropped while sending data", ja: "データの送信中に接続が不安定になりました" },
    cause: {
      en: "esptool needs a stable serial link, and this one timed out. Espressif says some USB-to-serial drivers become unstable in certain situations, most visibly when larger packets are sent, such as uploading the flasher stub or writing to flash.",
      ja: "esptool には安定したシリアル接続が必要ですが、通信がタイムアウトしました。Espressif によると、USB シリアルのドライバーによっては動作が不安定になることがあり、フラッシャースタブの転送やフラッシュへの書き込みなど、大きなパケットを送るときに特に症状が出ます。",
    },
    fixes: ["shorten-usb-path", "change-driver-or-adapter", "raise-timeouts", "slow-baud"],
    sources: [SRC.troubleshooting],
  },
  "failed-to-connect": {
    message: "Failed to connect",
    title: { en: "The chip is not entering the bootloader", ja: "チップがブートローダーに入っていません" },
    cause: {
      en: "Your log has the general \"Failed to connect\" line without one of the specific reasons esptool can add. Espressif says this error means the chip is probably not entering the bootloader properly.",
      ja: "ログには一般的な「Failed to connect」だけがあり、esptool が付け加える具体的な理由は含まれていません。Espressif は、このエラーはチップがブートローダーに正しく入れていない可能性が高いとしています。",
    },
    fixes: [
      "right-port", "close-port-users", "manual-download-mode", "stable-power",
      "boot-pins", "remove-gpio-devices", "slow-baud",
    ],
    sources: [SRC.troubleshooting, SRC.bootMode],
  },
};

/** Shown when the log uses the wording of older esptool releases. */
export const LEGACY_WORDING_NOTE: Localized = {
  en: "\"Timed out waiting for packet header\" is the wording of older esptool releases; v2.8 prints it whenever the board stops answering. From v3.2 the same timeout reads \"No serial data received.\" when nothing ever arrived, or \"Serial data stream stopped\" when earlier data did. It is the same fault, and updating your ESP32 board package brings a newer esptool with the clearer message.",
  ja: "「Timed out waiting for packet header」は古い esptool の表記で、v2.8 ではボードからの応答が止まると常にこのメッセージが出ます。v3.2 以降では同じタイムアウトが、一度も受信できなかった場合は「No serial data received.」、途中まで受信できていた場合は「Serial data stream stopped」と表示されます。原因は同じです。ESP32 のボードパッケージを更新すると、より分かりやすいメッセージを出す新しい esptool が入ります。",
};

/** What the operating system's message in the log means, following esptool v4.7.0's own hints. */
export const SERIAL_HINT_NOTE: Record<SerialHint, Localized> = {
  permission: {
    en: "Your log shows Linux refusing access to the port (\"Permission denied\"). esptool's own hint for this message is to add your user to the dialout group, so that fix is listed first. Log out and back in afterwards.",
    ja: "ログには、Linux がポートへのアクセスを拒否したと出ています（「Permission denied」）。このメッセージに対する esptool 自身のヒントは、ユーザーを dialout グループに追加することです。そのため、この対処を最初に挙げています。追加したあとはログインし直してください。",
  },
  busy: {
    en: "Your log shows the port is in use by another program. On Windows that appears as \"Access is denied\", and esptool's own hint for it is \"Check if the port is not used by another task\". It is not a permissions setting to change: close serial monitors and other IDE windows, then upload again.",
    ja: "ログには、ほかのアプリがポートを使用中だと出ています。Windows では「Access is denied」と表示され、esptool 自身のヒントは「Check if the port is not used by another task」（ほかのタスクがポートを使っていないか確認）です。権限の設定を変える必要はありません。シリアルモニターやほかの IDE のウィンドウを閉じてから、もう一度書き込んでください。",
  },
  missing: {
    en: "Your log shows the port could not be found (\"Errno 2\", \"FileNotFoundError\" or a port that stopped responding). esptool's own hint is \"Check if the port is correct and ESP connected\": the upload is aimed at the wrong port, or the board is not connected.",
    ja: "ログには、ポートが見つからないと出ています（「Errno 2」「FileNotFoundError」、または応答しなくなったポート）。esptool 自身のヒントは「Check if the port is correct and ESP connected」（ポートが正しいか、ESP が接続されているか確認）です。書き込み先のポートが違うか、ボードが接続されていません。",
  },
};

export interface BootGuide {
  title: Localized;
  body: Localized;
  source: LocalizedLink;
}

export const BOOT_GUIDES: Record<BootMode, BootGuide> = {
  download: {
    title: { en: "The board reached download mode", ja: "ボードはダウンロードモードに入りました" },
    body: {
      en: "The ROM printed a download mode banner, so the BOOT pin and the reset both work. If uploads still fail, the board isn't hearing the computer or the upload is going elsewhere: check the upload port, close this page and any serial monitor, and on a separate USB adapter check the wire from the adapter's TX to the board's RX.",
      ja: "ROM がダウンロードモードの起動メッセージを出しているので、BOOT ピンとリセットは正常です。それでも書き込めない場合は、ボードがパソコンからの信号を受け取れていないか、別のポートに書き込もうとしています。書き込み先のポートを確認し、このページとシリアルモニターを閉じ、外付けの USB アダプターではアダプターの TX とボードの RX を結ぶ配線を確認してください。",
    },
    source: SRC.bootMode,
  },
  normal: {
    title: { en: "The board started its normal program", ja: "ボードは通常のプログラムを起動しました" },
    body: {
      en: "The banner shows SPI_FAST_FLASH_BOOT, the normal boot from flash. If you held BOOT while you pressed RESET, the boot pin was not low at reset: the BOOT button or its wiring is not pulling it down. On the original ESP32 that pin is GPIO0; other chips, such as the ESP32-C3 and ESP32-C6, use different strapping pins, which Espressif's boot mode page lists for each chip. If you did not hold BOOT, this is a healthy reset, and it is the automatic reset into download mode that fails during upload.",
      ja: "起動メッセージは SPI_FAST_FLASH_BOOT で、フラッシュからの通常起動です。BOOT を押したまま RESET を押していた場合は、リセット時に起動モード用のピンが Low になっていません。BOOT ボタンかその配線がピンを Low に引けていない状態です。初代 ESP32 ではこのピンは GPIO0 です。ESP32-C3 や ESP32-C6 などのチップでは起動モードを決めるピンが異なり、Espressif の起動モードのページにチップごとの一覧があります。BOOT を押していなかった場合、これは正常なリセットで、書き込み時の自動リセットでダウンロードモードに入れていないことが問題です。",
    },
    source: SRC.bootMode,
  },
  other: {
    title: { en: "The pins selected an unsupported boot mode", ja: "サポートされていない起動モードが選ばれています" },
    body: {
      en: "The banner shows neither download mode nor SPI_FAST_FLASH_BOOT. Espressif's boot mode page says any other mode name means the strapping pins selected an unsupported boot mode. Check what is wired to the boot pins. On the original ESP32, start with GPIO0 and GPIO2; other chips, such as the ESP32-C3 and ESP32-C6, use different strapping pins, which the same page lists for each chip.",
      ja: "起動メッセージはダウンロードモードでも SPI_FAST_FLASH_BOOT でもありません。Espressif の起動モードのページでは、それ以外のモード名は、起動モードを決めるピンの状態によってサポートされていないモードが選ばれたことを示します。これらのピンにつないだものを確認してください。初代 ESP32 では GPIO0 と GPIO2 から確認します。ESP32-C3 や ESP32-C6 などのチップでは起動モードを決めるピンが異なり、同じページにチップごとの一覧があります。",
    },
    source: SRC.bootMode,
  },
  "no-banner": {
    title: { en: "Text arrived, but no boot message", ja: "文字は届きましたが、起動メッセージがありません" },
    body: {
      en: "The board is sending readable text, but no line with rst: and boot: came in. The ROM prints that line right after a reset, so read again and press RESET once while the page is listening.",
      ja: "ボードは読める文字を送っていますが、rst: と boot: を含む行は届きませんでした。この行は ROM がリセット直後に出力します。もう一度読み取りを始め、読み取り中に RESET を 1 回押してください。",
    },
    source: SRC.bootMode,
  },
  unreadable: {
    title: { en: "Bytes arrived, but not as readable text", ja: "データは届きましたが、文字として読めません" },
    body: {
      en: "Something is sending, but it is not readable at 115200 baud, the default console speed Espressif gives for the ESP32. The board's program may use another speed, or the line is noisy. Try another USB cable, then read again.",
      ja: "何かが送信されていますが、115200 baud では文字として読めません。115200 baud は Espressif が示す ESP32 の標準のコンソール速度です。ボードのプログラムが別の速度を使っているか、信号にノイズが乗っている可能性があります。USB ケーブルを替えて、もう一度読み取ってください。",
    },
    source: SRC.serialGuide,
  },
  empty: {
    title: { en: "Nothing arrived", ja: "何も届きませんでした" },
    body: {
      en: "No bytes came in. The usual reasons: the board was not reset while the port was open, this is not the board's port, the board has no power, or another program is using the port. On the original ESP32, Espressif's boot mode page says GPIO15 driven low silences the ROM's boot messages, so a silent board is not always a dead one.",
      ja: "データは 1 バイトも届きませんでした。主な理由は、ポートを開いている間にボードがリセットされなかった、ボードのポートではない、ボードに電源が入っていない、ほかのアプリがポートを使用している、のいずれかです。また Espressif の起動モードのページによると、初代 ESP32 では GPIO15 を Low にすると ROM の起動メッセージが出なくなります。何も出ないからといって、ボードが壊れているとは限りません。",
    },
    source: SRC.bootMode,
  },
};

/** The order the page lists the messages in. */
export const ERROR_ORDER: readonly ErrorPatternId[] = [
  "no-serial-data",
  "wrong-boot-mode",
  "no-sync-reply",
  "invalid-head-of-packet",
  "stream-stopped",
  "serial-exception",
  "write-ram-timeout",
  "failed-to-connect",
];

/** Every source the "Failed to connect" page relies on, for its Sources list. */
export const FAILED_TO_CONNECT_SOURCES: readonly LocalizedLink[] = [
  SRC.troubleshooting,
  SRC.bootMode,
  SRC.serialGuide,
  SRC.usbConsole,
  SRC.esptool28,
  SRC.esptool32,
  SRC.esptool47,
  {
    label: { en: "Chrome for Developers: Web Serial API", ja: "Chrome for Developers：Web Serial API" },
    url: CHROME_WEB_SERIAL_URL,
  },
];
