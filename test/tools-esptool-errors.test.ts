import { describe, expect, it } from "vitest";
import {
  ERROR_GUIDES,
  FIXES,
  LEGACY_WORDING_NOTE,
  SERIAL_HINT_NOTE,
  BOOT_GUIDES,
  classifyBootLog,
  decodeEsptoolLog,
  fixesForLog,
  type ErrorPatternId,
} from "../site/lib/tools/esptool-errors";
import { SERIAL_TEXT_TAIL, isEspressifUsbPort, readSerialText, type ReadOnlySerialPort } from "../site/lib/tools/serial-read";

const pattern = (log: string) => decodeEsptoolLog(log).pattern;

describe("esptool error decoder", () => {
  it("treats the old and new wording of a silent board as one fault", () => {
    const modern = decodeEsptoolLog(
      "esptool.py v4.5.1\nSerial port COM3\nConnecting......................................\n\n" +
        "A fatal error occurred: Failed to connect to ESP32: No serial data received.\n" +
        "For troubleshooting steps visit: https://docs.espressif.com/projects/esptool/en/latest/troubleshooting.html",
    );
    expect(modern.pattern).toBe("no-serial-data");
    expect(modern.legacyWording).toBe(false);
    expect(modern.esptoolVersion).toBe("4.5.1");
    expect(modern.port).toBe("COM3");
    expect(modern.chip).toBe("ESP32");

    const legacy = decodeEsptoolLog(
      "esptool.py v2.6\nSerial port /dev/ttyUSB0\nConnecting........_____....._____\n" +
        "A fatal error occurred: Failed to connect to ESP32: Timed out waiting for packet header",
    );
    expect(legacy.pattern).toBe("no-serial-data");
    expect(legacy.legacyWording).toBe(true);
    expect(legacy.esptoolVersion).toBe("2.6");
    expect(legacy.port).toBe("/dev/ttyUSB0");
  });

  it("decodes Wrong boot mode and keeps the value the ROM printed", () => {
    const result = decodeEsptoolLog(
      "A fatal error occurred: Failed to connect to ESP32: Wrong boot mode detected (0x13)! The chip needs to be in download mode.",
    );
    expect(result.pattern).toBe("wrong-boot-mode");
    expect(result.bootValue).toBe("0x13");
  });

  it("decodes the no-sync-reply, invalid-packet and interrupted-reply messages", () => {
    expect(
      pattern("Failed to connect to ESP32-S3: Download mode successfully detected, but getting no sync reply: The serial TX path seems to be down."),
    ).toBe("no-sync-reply");
    const invalid = decodeEsptoolLog("A fatal error occurred: Invalid head of packet (0x1B): Possible serial noise or corruption.");
    expect(invalid.pattern).toBe("invalid-head-of-packet");
    expect(invalid.packetByte).toBe("0x1B");
    expect(pattern("A fatal error occurred: Invalid head of packet (0xE0)")).toBe("invalid-head-of-packet");
    expect(pattern("Failed to connect to ESP32: Serial data stream stopped: Possible serial noise or corruption.")).toBe("stream-stopped");
    expect(pattern("A fatal error occurred: Packet content transfer stopped (received 8 bytes)")).toBe("stream-stopped");
    const content = decodeEsptoolLog("A fatal error occurred: Timed out waiting for packet content");
    expect(content.pattern).toBe("stream-stopped");
    expect(content.legacyWording).toBe(true);
  });

  it("decodes pySerial errors and says which kind", () => {
    const missing = decodeEsptoolLog("A serial exception error occurred: read failed: [Errno 6] Device not configured");
    expect(missing.pattern).toBe("serial-exception");
    expect(missing.serialHint).toBe("missing");
    const denied = decodeEsptoolLog(
      "serial.serialutil.SerialException: [Errno 13] could not open port /dev/ttyUSB0: [Errno 13] Permission denied: '/dev/ttyUSB0'",
    );
    expect(denied.pattern).toBe("serial-exception");
    expect(denied.serialHint).toBe("permission");
    expect(denied.port).toBe("/dev/ttyUSB0");
    expect(decodeEsptoolLog("could not open port '/dev/cu.usbserial-110': [Errno 16] Resource busy").serialHint).toBe("busy");
    // esptool up to v4.6 says outright that the port is not there.
    expect(decodeEsptoolLog("A fatal error occurred: Could not open COM9, the port doesn't exist").serialHint).toBe("missing");
  });

  it("gives the hint esptool 4.7 gives for each operating system message", () => {
    // loader.py: "Access is denied" -> "Check if the port is not used by another task".
    const windows = decodeEsptoolLog(
      "A fatal error occurred: Could not open COM7, the port is busy or doesn't exist.\n" +
        "(could not open port 'COM7': PermissionError(13, 'Access is denied.', None, 5))\n",
    );
    expect(windows.pattern).toBe("serial-exception");
    expect(windows.serialHint).toBe("busy");
    expect(windows.port).toBe("COM7");
    expect(fixesForLog(windows)).not.toContain("linux-dialout");
    expect(fixesForLog(windows)[0]).toBe("close-port-users");

    // loader.py: "Errno 2|FileNotFoundError" -> "Check if the port is correct and ESP connected".
    const gone = decodeEsptoolLog(
      "A fatal error occurred: Could not open /dev/ttyUSB1, the port is busy or doesn't exist.\n" +
        "([Errno 2] could not open port /dev/ttyUSB1: [Errno 2] No such file or directory: '/dev/ttyUSB1')\n",
    );
    expect(gone.serialHint).toBe("missing");
    expect(fixesForLog(gone)[0]).toBe("port-exists");
    const goneWindows = decodeEsptoolLog(
      "could not open port 'COM4': FileNotFoundError(2, 'The system cannot find the file specified.', None, 2)",
    );
    expect(goneWindows.serialHint).toBe("missing");
    expect(fixesForLog(goneWindows)).not.toContain("linux-dialout");

    // loader.py, Linux only: "Permission denied" -> dialout group.
    const linux = decodeEsptoolLog(
      "A fatal error occurred: Could not open /dev/ttyACM0, the port is busy or doesn't exist.\n" +
        "([Errno 13] could not open port /dev/ttyACM0: [Errno 13] Permission denied: '/dev/ttyACM0')\n\n" +
        "Hint: Try to add user into dialout group: sudo usermod -a -G dialout $USER\n",
    );
    expect(linux.serialHint).toBe("permission");
    expect(fixesForLog(linux)[0]).toBe("linux-dialout");

    // esptool's own wrapper names two causes at once, so on its own it settles nothing.
    const wrapper = decodeEsptoolLog("A fatal error occurred: Could not open COM7, the port is busy or doesn't exist.");
    expect(wrapper.pattern).toBe("serial-exception");
    expect(wrapper.serialHint).toBeNull();
    expect(fixesForLog(wrapper)).toEqual(ERROR_GUIDES["serial-exception"].fixes.filter((id) => id !== "linux-dialout"));

    // esptool's printed hints count too.
    expect(
      decodeEsptoolLog("A fatal error occurred: Could not open COM7, the port is busy or doesn't exist.\nHint: Check if the port is not used by another task").serialHint,
    ).toBe("busy");
    expect(
      decodeEsptoolLog("A fatal error occurred: Could not open COM7, the port is busy or doesn't exist.\nHint: Check if the port is correct and ESP connected").serialHint,
    ).toBe("missing");

    expect(SERIAL_HINT_NOTE.busy.en).toMatch(/Access is denied/);
    expect(SERIAL_HINT_NOTE.busy.en).not.toMatch(/dialout/);
    expect(SERIAL_HINT_NOTE.permission.en).toMatch(/Linux/);
    expect(SERIAL_HINT_NOTE.permission.en).toMatch(/dialout/);
    expect(fixesForLog(decodeEsptoolLog("Failed to connect to ESP32: No serial data received."))).toEqual(
      ERROR_GUIDES["no-serial-data"].fixes,
    );
    expect(fixesForLog(decodeEsptoolLog("hello"))).toEqual([]);
  });

  it("does not mistake application or build errors for esptool errors", () => {
    expect(pattern("E (5012) wifi: Failed to connect to AP")).toBeNull();
    expect(pattern("[mqtt] Failed to connect to MQTT broker, rc=-2")).toBeNull();
    expect(pattern("Failed to connect")).toBeNull();
    expect(pattern("[Errno 2] No such file or directory: 'build/app.bin'")).toBeNull();
    expect(pattern("esptool: Permission denied")).toBeNull();
    expect(pattern("bash: ./flash.sh: Permission denied")).toBeNull();
    expect(pattern("OSError: [Errno 28] No space left on device")).toBeNull();
    // A port named on one line does not turn a file error on another line into a port error.
    expect(pattern("Serial port /dev/ttyUSB0\n[Errno 2] No such file or directory: 'build/app.bin'")).toBeNull();

    // esptool's own forms still match.
    expect(pattern("Failed to connect to ESP32: No serial data received.")).toBe("no-serial-data");
    expect(pattern("A fatal error occurred: Failed to connect to ESP8266")).toBe("failed-to-connect");
    expect(pattern("Failed to connect to Espressif device: Wrong boot mode detected (0x13)! The chip needs to be in download mode.")).toBe(
      "wrong-boot-mode",
    );
    expect(pattern("A fatal error occurred: Failed to connect")).toBe("failed-to-connect");
    expect(pattern("[Errno 13] Permission denied: '/dev/ttyUSB0'")).toBe("serial-exception");
    expect(pattern("PermissionError(13, 'Access is denied.', None, 5) on COM3")).toBe("serial-exception");
  });

  it("does not report a chip name when esptool only says Espressif device", () => {
    const generic = decodeEsptoolLog("A fatal error occurred: Failed to connect to Espressif device: No serial data received.");
    expect(generic.pattern).toBe("no-serial-data");
    expect(generic.chip).toBeNull();
    expect(decodeEsptoolLog("Failed to connect to ESP32-S3: No serial data received.").chip).toBe("ESP32-S3");
    expect(decodeEsptoolLog("Chip is ESP32-D0WDQ6 (revision 1)\nA fatal error occurred: Failed to connect to ESP32").chip).toBe("ESP32-D0WDQ6");
  });

  it("dates the newer wording to esptool v3.2", () => {
    expect(LEGACY_WORDING_NOTE.en).toMatch(/v3\.2/);
    expect(LEGACY_WORDING_NOTE.ja).toMatch(/v3\.2/);
    expect(LEGACY_WORDING_NOTE.en + LEGACY_WORDING_NOTE.ja).not.toMatch(/v3\.3/);
  });

  it("decodes the RAM write timeout and the plain Failed to connect", () => {
    expect(pattern("A fatal error occurred: Failed to write to target RAM (result was 0107: Operation timed out)")).toBe("write-ram-timeout");
    expect(pattern("A fatal error occurred: Failed to connect to Espressif device")).toBe("failed-to-connect");
    expect(pattern("Sketch uses 240000 bytes. Hard resetting via RTS pin...")).toBeNull();
    expect(pattern("")).toBeNull();
  });

  it("prefers the specific message over the generic one and lists the rest", () => {
    const both = decodeEsptoolLog(
      "A serial exception error occurred: could not open port\nFailed to connect to ESP32: No serial data received.",
    );
    expect(both.pattern).toBe("serial-exception");
    expect(both.also).toEqual(["no-serial-data"]);
    expect(decodeEsptoolLog("Failed to connect to ESP32: No serial data received.").also).toEqual([]);
  });

  it("reads a boot banner pasted with the log", () => {
    const result = decodeEsptoolLog(
      "ets Jun  8 2016 00:22:57\n\nrst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\nFailed to connect to ESP32: Wrong boot mode detected (0x13)!",
    );
    expect(result.bootLog?.mode).toBe("normal");
    expect(decodeEsptoolLog("Failed to connect to ESP32").bootLog).toBeNull();
  });

  it("caps very long input instead of scanning it", () => {
    expect(pattern("x".repeat(400_000) + "No serial data received.")).toBeNull();
  });

  it("has a sourced guide in both languages for every pattern", () => {
    const ids: ErrorPatternId[] = [
      "no-serial-data", "wrong-boot-mode", "no-sync-reply", "invalid-head-of-packet",
      "stream-stopped", "serial-exception", "write-ram-timeout", "failed-to-connect",
    ];
    expect(Object.keys(ERROR_GUIDES).sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const guide = ERROR_GUIDES[id];
      expect(guide.title.en.length, id).toBeGreaterThan(5);
      expect(guide.cause.ja, id).toMatch(/[ぁ-んァ-ン一-龥]/);
      expect(guide.fixes.length, id).toBeGreaterThanOrEqual(3);
      for (const fix of guide.fixes) {
        expect(FIXES[fix], `${id} ${fix}`).toBeDefined();
        expect(FIXES[fix].body.ja, fix).toMatch(/[ぁ-んァ-ン一-龥]/);
        expect(FIXES[fix].source.url, fix).toMatch(/^https:\/\/docs\.espressif\.com\//);
      }
      for (const source of guide.sources) {
        expect(source.url).toMatch(/^https:\/\/(?:docs\.espressif\.com|github\.com\/espressif\/esptool)\//);
      }
    }
    // The first fix for a board that never answers is download mode by hand.
    expect(ERROR_GUIDES["no-serial-data"].fixes[0]).toBe("manual-download-mode");
    expect(ERROR_GUIDES["wrong-boot-mode"].fixes[0]).toBe("manual-download-mode");
    expect(ERROR_GUIDES["invalid-head-of-packet"].fixes[0]).toBe("better-cable");
    expect(ERROR_GUIDES["serial-exception"].fixes).toContain("linux-dialout");
  });
});

describe("boot message classifier", () => {
  it("recognises download mode from the ROM banner", () => {
    const classic = classifyBootLog("ets Jun  8 2016 00:22:57\n\nrst:0x1 (POWERON_RESET),boot:0x3 (DOWNLOAD_BOOT(UART0/UART1/SDIO_REI_REO_V2))\nwaiting for download\n");
    expect(classic.mode).toBe("download");
    expect(classic.bootValue).toBe("0x3");
    expect(classic.resetReason).toBe("POWERON_RESET");
    expect(classifyBootLog("rst:0x15 (USB_UART_CHIP_RESET),boot:0x0 (DOWNLOAD(USB/UART0))").mode).toBe("download");
  });

  it("recognises a normal boot and unsupported strapping", () => {
    const normal = classifyBootLog("rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\nconfigsip: 0, SPIWP:0xee");
    expect(normal.mode).toBe("normal");
    expect(normal.bootValue).toBe("0x13");
    const odd = classifyBootLog("rst:0x1 (POWERON_RESET),boot:0x1b (HSPI_FLASH_BOOT)");
    expect(odd.mode).toBe("other");
    expect(odd.modeName).toBe("HSPI_FLASH_BOOT");
  });

  it("tells readable text without a banner from noise and from silence", () => {
    expect(classifyBootLog("I (312) wifi: connected\nhello world\n").mode).toBe("no-banner");
    expect(classifyBootLog("��\u0000�x��\u0001��").mode).toBe("unreadable");
    expect(classifyBootLog("").mode).toBe("empty");
    expect(classifyBootLog("  \r\n").mode).toBe("empty");
  });

  it("goes by the last reset when a read holds more than one banner", () => {
    const normal = "rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\n";
    const download = "rst:0x1 (POWERON_RESET),boot:0x3 (DOWNLOAD_BOOT(UART0/UART1/SDIO_REI_REO_V2))\nwaiting for download\n";
    expect(classifyBootLog(normal + "loop 1\n".repeat(50) + download).mode).toBe("download");
    const later = classifyBootLog(download + "rst:0xc (SW_CPU_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\nhello\n");
    expect(later.mode).toBe("normal");
    expect(later.resetReason).toBe("SW_CPU_RESET");
    // A banner after a long stretch of program output is still found.
    expect(classifyBootLog("tick\n".repeat(25_000) + normal).mode).toBe("normal");
    expect(classifyBootLog("waiting for download\n").mode).toBe("download");
  });

  it("scopes pin advice to the original ESP32 and cites the boot mode page", () => {
    for (const mode of ["normal", "other", "empty"] as const) {
      expect(BOOT_GUIDES[mode].source.url, mode).toMatch(/boot-mode-selection/);
    }
    for (const mode of ["normal", "other"] as const) {
      expect(BOOT_GUIDES[mode].body.en, mode).toMatch(/original ESP32/);
      expect(BOOT_GUIDES[mode].body.en, mode).toMatch(/different/);
      expect(BOOT_GUIDES[mode].body.ja, mode).toMatch(/ESP32-C3/);
    }
  });
});

type Chunk = string | Error | "lost";

/**
 * A stand-in for a Web Serial port. An Error chunk errors the current stream
 * and, as the Web Serial spec describes for parity, framing, break and buffer
 * overrun errors, a new `readable` then carries on with what is left. "lost"
 * errors the stream and leaves `readable` null, as when the device goes away.
 */
function fakePort(chunks: Chunk[], options: { hang?: boolean } = {}) {
  const calls: string[] = [];
  let lost = false;
  let current: ReadableStream<Uint8Array> | null = null;
  let broken = true;
  const makeStream = () =>
    new ReadableStream<Uint8Array>({
      pull(c) {
        const next = chunks.shift();
        if (next === undefined) {
          if (!options.hang) c.close();
          return options.hang ? new Promise<void>(() => {}) : undefined;
        }
        if (next === "lost") {
          lost = true;
          broken = true;
          c.error(new DOMException("The device has been lost.", "NetworkError"));
        } else if (next instanceof Error) {
          broken = true;
          c.error(next);
        } else {
          c.enqueue(new TextEncoder().encode(next));
        }
        return undefined;
      },
      cancel() {
        calls.push("cancel");
      },
    });
  const port = {
    open: async (opts: { baudRate: number }) => {
      calls.push(`open:${opts.baudRate}`);
    },
    close: async () => {
      calls.push("close");
    },
    get readable() {
      if (lost) return null;
      if (broken) {
        current = makeStream();
        broken = false;
        calls.push("new-readable");
      }
      return current;
    },
    get writable(): never {
      throw new Error("the reader must never touch writable");
    },
    setSignals: () => {
      throw new Error("the reader must never set DTR or RTS");
    },
  };
  return { port: port as unknown as ReadOnlySerialPort, calls };
}

describe("read-only serial reader", () => {
  it("opens at 115200, reads, closes, and never writes or sets signals", async () => {
    const { port, calls } = fakePort(["ets Jun  8 2016\n", "rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\n"]);
    const result = await readSerialText(port, { durationMs: 2000 });
    expect(result.text).toContain("SPI_FAST_FLASH_BOOT");
    expect(result.disconnected).toBe(false);
    expect(result.readErrors).toBe(0);
    expect(calls[0]).toBe("open:115200");
    expect(calls.at(-1)).toBe("close");
    expect(calls.filter((call) => call === "close")).toHaveLength(1);
  });

  it("stops at the time limit and still closes the port", async () => {
    const { port, calls } = fakePort(["boot"], { hang: true });
    const started = Date.now();
    const result = await readSerialText(port, { durationMs: 60 });
    expect(Date.now() - started).toBeLessThan(1500);
    expect(result.text).toBe("boot");
    expect(result.disconnected).toBe(false);
    expect(calls).toContain("cancel");
    expect(calls.at(-1)).toBe("close");
  });

  it("stops when asked to", async () => {
    const abort = new AbortController();
    const hanging = fakePort([], { hang: true });
    const pending = readSerialText(hanging.port, { durationMs: 5000, signal: abort.signal });
    abort.abort();
    expect((await pending).text).toBe("");
    expect(hanging.calls.at(-1)).toBe("close");

    const already = new AbortController();
    already.abort();
    const never = fakePort(["late"], { hang: true });
    expect((await readSerialText(never.port, { durationMs: 5000, signal: already.signal })).disconnected).toBe(false);
    expect(never.calls.at(-1)).toBe("close");
  });

  it("keeps listening however much arrives, and keeps the end of it", async () => {
    // A chatty program first, then the reset the person was asked for.
    const banner = "rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\n";
    const chatty = Array.from({ length: 40 }, (_, index) => `${String(index).padStart(2, "0")}${"x".repeat(998)}`);
    const big = fakePort([...chatty, banner], { hang: true });
    const seen: number[] = [];
    const result = await readSerialText(big.port, { durationMs: 150, keepChars: 5000, onText: (text) => seen.push(text.length) });
    // 40 KB arrived: far past the old 16 KB cut-off, and the read went on to the banner.
    expect(result.bytes).toBe(40_000 + banner.length);
    expect(result.text.length).toBe(5000);
    expect(result.text.endsWith(banner)).toBe(true);
    expect(result.truncated).toBe(true);
    expect(result.text).not.toContain("00xxx");
    expect(Math.max(...seen)).toBeLessThanOrEqual(5000);
    expect(classifyBootLog(result.text).mode).toBe("normal");
    expect(big.calls).toContain("cancel");
    expect(big.calls.at(-1)).toBe("close");

    // The default keeps everything a board can send at 115200 baud in the default 10 seconds.
    expect(SERIAL_TEXT_TAIL).toBeGreaterThanOrEqual(115_200);
    const small = fakePort(["abc"], { hang: true });
    const whole = await readSerialText(small.port, { durationMs: 40 });
    expect(whole.truncated).toBe(false);
    expect(whole.text).toBe("abc");
  });

  it("carries on after a framing or overrun error, on the new readable", async () => {
    const { port, calls } = fakePort(
      [
        "ets Jun  8 2016\n",
        new DOMException("A framing error has been detected.", "FramingError"),
        "rst:0x1 (POWERON_RESET),",
        new DOMException("A buffer overrun has been detected.", "BufferOverrunError"),
        "boot:0x13 (SPI_FAST_FLASH_BOOT)\n",
      ],
      { hang: true },
    );
    const result = await readSerialText(port, { durationMs: 150 });
    expect(result.disconnected).toBe(false);
    expect(result.readErrors).toBe(2);
    expect(result.text).toBe("ets Jun  8 2016\nrst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\n");
    expect(calls.filter((call) => call === "new-readable")).toHaveLength(3);
    expect(calls.at(-1)).toBe("close");
    expect(calls.filter((call) => call === "close")).toHaveLength(1);
  });

  it("reports a port that went away while reading and closes without throwing", async () => {
    const { port, calls } = fakePort(["ets", "lost"]);
    const result = await readSerialText(port, { durationMs: 2000 });
    expect(result.disconnected).toBe(true);
    expect(result.text).toBe("ets");
    expect(calls.at(-1)).toBe("close");
  });

  it("gives up on a stream that keeps failing instead of spinning", async () => {
    const errors = Array.from({ length: 500 }, () => new DOMException("A framing error has been detected.", "FramingError"));
    const { port, calls } = fakePort(errors, { hang: true });
    const started = Date.now();
    const result = await readSerialText(port, { durationMs: 3000 });
    expect(Date.now() - started).toBeLessThan(2500);
    expect(result.disconnected).toBe(false);
    expect(result.readErrors).toBeGreaterThan(10);
    expect(result.readErrors).toBeLessThan(500);
    expect(calls.at(-1)).toBe("close");
  });

  it("recognises a port that is the chip's own USB from getInfo()", () => {
    expect(isEspressifUsbPort({ usbVendorId: 0x303a, usbProductId: 0x1001 })).toBe(true);
    expect(isEspressifUsbPort({ usbVendorId: 0x303a })).toBe(true);
    expect(isEspressifUsbPort({ usbVendorId: 0x10c4, usbProductId: 0xea60 })).toBe(false);
    expect(isEspressifUsbPort({})).toBe(false);
    expect(isEspressifUsbPort(undefined)).toBe(false);
  });

  it("passes on a failure to open so the page can explain it", async () => {
    const port = {
      open: async () => {
        throw new DOMException("Failed to open serial port.", "NetworkError");
      },
      close: async () => {},
      readable: null,
    } as unknown as ReadOnlySerialPort;
    await expect(readSerialText(port, { durationMs: 100 })).rejects.toThrow(/Failed to open/);
  });
});
