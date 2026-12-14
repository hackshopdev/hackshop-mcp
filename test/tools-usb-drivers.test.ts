import { describe, expect, it } from "vitest";
import { identifyUsbSerialChip } from "../site/lib/tools/serial-ports";
import {
  DRIVER_REFERENCE_ROWS,
  bestUsbId,
  parseUsbIds,
  usbDriverAnswer,
} from "../site/lib/tools/usb-drivers";
import { TOOLS, toolBySlug } from "../site/lib/tools/catalog";

const hex = (value: number | null) => (value === null ? null : value.toString(16).padStart(4, "0"));
const first = (text: string) => {
  const id = bestUsbId(parseUsbIds(text));
  return id ? `${hex(id.vid)}:${hex(id.pid)}` : null;
};

describe("USB id parser", () => {
  it("reads a Windows hardware id from Device Manager", () => {
    expect(parseUsbIds("USB\\VID_10C4&PID_EA60")).toEqual([{ vid: 0x10c4, pid: 0xea60, format: "windows" }]);
    expect(first("USB\\VID_1A86&PID_7523&REV_0264\nUSB\\VID_1A86&PID_7523")).toBe("1a86:7523");
    expect(first("usb\\vid_303a&pid_1001&mi_00")).toBe("303a:1001");
    expect(first("FTDIBUS\\VID_0403+PID_6001+A50285BIA\\0000")).toBe("0403:6001");
  });

  it("reads lsusb lines and skips root hubs when a serial chip is listed", () => {
    const listing = [
      "Bus 002 Device 001: ID 1d6b:0003 Linux Foundation 3.0 root hub",
      "Bus 001 Device 005: ID 10c4:ea60 Silicon Labs CP210x UART Bridge",
      "Bus 001 Device 001: ID 1d6b:0002 Linux Foundation 2.0 root hub",
    ].join("\n");
    expect(parseUsbIds(listing)).toHaveLength(3);
    expect(first(listing)).toBe("10c4:ea60");
    expect(parseUsbIds("Bus 001 Device 004: ID 1a86:55d4 QinHeng Electronics")[0]).toEqual({
      vid: 0x1a86,
      pid: 0x55d4,
      format: "lsusb",
    });
  });

  it("reads macOS System Information and ioreg output", () => {
    const profiler = [
      "        USB Single Serial:",
      "          Product ID: 0x55d4",
      "          Vendor ID: 0x1a86",
      "          Version: 4.43",
    ].join("\n");
    expect(parseUsbIds(profiler)).toEqual([{ vid: 0x1a86, pid: 0x55d4, format: "macos" }]);
    const vendorFirst = "Vendor ID: 0x10c4  (Silicon Laboratories, Inc.)\nProduct ID: 0xea60";
    expect(first(vendorFirst)).toBe("10c4:ea60");
    const ioreg = '    "idProduct" = 4097\n    "idVendor" = 12346';
    expect(parseUsbIds(ioreg)).toEqual([{ vid: 0x303a, pid: 0x1001, format: "macos" }]);
    // System Information with macOS set to Japanese.
    const japanese = "製品ID: 0x7523\n製造元ID: 0x1a86";
    expect(parseUsbIds(japanese)).toEqual([{ vid: 0x1a86, pid: 0x7523, format: "macos" }]);
  });

  it("reads Linux kernel log ids as hexadecimal", () => {
    // dmesg prints ids as four hex digits with no 0x, so 0403 is not decimal 403.
    const ftdi = "usb 1-1.2: New USB device found, idVendor=0403, idProduct=6001, bcdDevice= 6.00";
    expect(parseUsbIds(ftdi)).toEqual([{ vid: 0x0403, pid: 0x6001, format: "fields" }]);
    const wch = "[ 1234.5678] usb 3-2: New USB device found, idVendor=1a86, idProduct=7523, bcdDevice= 2.64";
    expect(parseUsbIds(wch)).toEqual([{ vid: 0x1a86, pid: 0x7523, format: "fields" }]);
    // All digits, and still hexadecimal: 10c4 has a letter, 6015 and 1001 do not.
    expect(first("idVendor=0403, idProduct=6015")).toBe("0403:6015");
    expect(first("idVendor=303a, idProduct=1001")).toBe("303a:1001");
    // lsusb -v and udev rules.
    expect(first("  idVendor           0x10c4 Silicon Labs\n  idProduct          0xea60 CP210x UART Bridge")).toBe("10c4:ea60");
    expect(first('ATTRS{idVendor}=="1a86", ATTRS{idProduct}=="55d4"')).toBe("1a86:55d4");
  });

  it("keeps reading ioreg's quoted decimal form as decimal", () => {
    // 1027 and 24577 are 0x0403 and 0x6001; read as hex, 1027 would be a different vendor.
    expect(parseUsbIds('  "idVendor" = 1027\n  "idProduct" = 24577')).toEqual([{ vid: 0x0403, pid: 0x6001, format: "macos" }]);
    expect(first('"idVendor" = 6790\n"idProduct" = 29987')).toBe("1a86:7523");
    expect(first('"idVendor" = 4292\n"idProduct" = 60000')).toBe("10c4:ea60");
  });

  it("reads Arduino IDE Get Board Info and udev properties", () => {
    expect(parseUsbIds("BN: Unknown board\nVID: 0x1A86\nPID: 0x7523\nSN: (null)")).toEqual([
      { vid: 0x1a86, pid: 0x7523, format: "fields" },
    ]);
    expect(first("BN: Unknown board\nVID: 1A86\nPID: 7523\nSN: Upload any sketch to obtain it")).toBe("1a86:7523");
    // udevadm lists the model id before the vendor id.
    const udev = "E: ID_MODEL_ID=ea60\nE: ID_SERIAL=Silicon_Labs_CP2102\nE: ID_VENDOR=Silicon_Labs\nE: ID_VENDOR_ID=10c4";
    expect(parseUsbIds(udev)).toEqual([{ vid: 0x10c4, pid: 0xea60, format: "fields" }]);
    expect(first("ID_VENDOR_ID=0403\nID_MODEL_ID=6001")).toBe("0403:6001");
  });

  it("does not misread pySerial's VID:PID= form or stray numbers", () => {
    expect(parseUsbIds("/dev/ttyUSB0 - USB Serial\n  USB VID:PID=1A86:7523 SER= LOCATION=1-1")).toEqual([
      { vid: 0x1a86, pid: 0x7523, format: "pair" },
    ]);
    // A process id is not a USB product id, and three digits are not an id at all.
    expect(parseUsbIds("PID: 4321")).toEqual([]);
    expect(parseUsbIds("idVendor=403, idProduct=6001")).toEqual([]);
  });

  it("reads a bare VID:PID pair and a lone vendor id", () => {
    expect(first("303a:1001")).toBe("303a:1001");
    expect(first("0x0403 : 0x6015")).toBe("0403:6015");
    expect(parseUsbIds("Vendor ID: 0x1a86")).toEqual([{ vid: 0x1a86, pid: null, format: "macos" }]);
    expect(parseUsbIds("USB\\VID_10C4")).toEqual([{ vid: 0x10c4, pid: null, format: "windows" }]);
  });

  it("returns nothing for text with no USB id and ignores look-alikes", () => {
    expect(parseUsbIds("")).toEqual([]);
    expect(parseUsbIds("my board will not connect")).toEqual([]);
    expect(parseUsbIds("COM3 at 12:34 on 2026-12-14")).toEqual([]);
    expect(parseUsbIds("a4:cf:12:9b:00:1e")).toEqual([]);
    expect(bestUsbId([])).toBeNull();
  });

  it("drops duplicates and caps very long input", () => {
    expect(parseUsbIds("ID 1a86:7523\nID 1a86:7523\nUSB\\VID_1A86&PID_7523")).toHaveLength(1);
    expect(parseUsbIds("x".repeat(200_000) + " ID 1a86:7523")).toEqual([]);
  });
});

describe("USB chip table (ids from WCH, Espressif and Linux kernel sources)", () => {
  it("names WCH chips the way WCH's own drivers list the ids", () => {
    expect(identifyUsbSerialChip(0x1a86, 0x7523).name).toMatch(/CH340/);
    expect(identifyUsbSerialChip(0x1a86, 0x7522).name).toMatch(/CH340K/);
    expect(identifyUsbSerialChip(0x1a86, 0x5523).name).toMatch(/CH341/);
    for (const pid of [0x7523, 0x7522, 0x5523]) expect(identifyUsbSerialChip(0x1a86, pid).id).toBe("wch-ch340");

    const ch342 = identifyUsbSerialChip(0x1a86, 0x55d2);
    expect(ch342.id).toBe("wch-ch342");
    expect(ch342.name).toMatch(/CH342/);
    const ch343 = identifyUsbSerialChip(0x1a86, 0x55d3);
    expect(ch343.id).toBe("wch-ch343");
    expect(ch343.name).toMatch(/CH343/);
    expect(ch343.name).not.toMatch(/CH342/);
    expect(identifyUsbSerialChip(0x1a86, 0x55d4).id).toBe("wch-ch9102");
    expect(identifyUsbSerialChip(0x1a86, 0x55d8).name).toMatch(/CH9101/);
    expect(identifyUsbSerialChip(0x1a86, 0x55d7).name).toMatch(/CH9103/);
    expect(identifyUsbSerialChip(0x1a86, 0x1234).id).toBe("wch-other");
  });

  it("lists every native USB chip in Espressif's table and keeps the ESP32-S2 apart", () => {
    const native = identifyUsbSerialChip(0x303a, 0x1001);
    expect(native.id).toBe("espressif-native");
    for (const chip of ["S3", "C3", "C5", "C6", "C61", "H2", "P4"]) expect(native.name, chip).toContain(chip);
    expect(native.name).not.toMatch(/S2/);
    const s2 = identifyUsbSerialChip(0x303a, 0x0002);
    expect(s2.id).toBe("espressif-s2");
    expect(s2.name).toMatch(/ESP32-S2/);
    const other = identifyUsbSerialChip(0x303a, 0x4001);
    expect(other.id).toBe("espressif-other");
    expect(other.family).toBe("native");
  });

  it("names FTDI chips by product id", () => {
    expect(identifyUsbSerialChip(0x0403, 0x6010).name).toMatch(/FT2232/);
    expect(identifyUsbSerialChip(0x0403, 0x6011).name).toMatch(/FT4232H/);
    expect(identifyUsbSerialChip(0x0403, 0x6014).name).toMatch(/FT232H/);
    expect(identifyUsbSerialChip(0x0403, 0x6015).name).toMatch(/FT-X/);
    expect(identifyUsbSerialChip(0x0403, 0xbeef).id).toBe("ftdi");
  });
});

describe("driver answer per operating system", () => {
  const OFFICIAL = /^https:\/\/(?:www\.silabs\.com|www\.wch-ic\.com|github\.com\/WCHSoftGroup|ftdichip\.com|docs\.espressif\.com|learn\.microsoft\.com|github\.com\/torvalds\/linux)\//;

  it("says native USB needs no driver on macOS and Linux and installs itself on Windows 10+", () => {
    const answer = usbDriverAnswer(0x303a, 0x1001);
    expect(answer.group).toBe("espressif-native");
    expect(answer.byOs.mac.need).toBe("none");
    expect(answer.byOs.linux.need).toBe("none");
    expect(answer.byOs.windows.need).toBe("automatic");
    expect(answer.byOs.windows.text.en).toMatch(/Windows 10/);
    expect(answer.byOs.windows.text.en).toMatch(/Windows 7/);
    expect(answer.byOs.linux.port).toBe("/dev/ttyACM*");
    expect(answer.byOs.mac.download).toBeUndefined();
  });

  it("sends CP210x boards to Silicon Labs and Linux to the kernel driver", () => {
    const answer = usbDriverAnswer(0x10c4, 0xea60);
    expect(answer.group).toBe("silabs-cp210x");
    expect(answer.byOs.linux.need).toBe("none");
    expect(answer.byOs.linux.text.en).toMatch(/cp210x/);
    expect(answer.byOs.windows.need).toBe("install-if-missing");
    expect(answer.byOs.windows.download?.url).toContain("silabs.com");
    expect(answer.byOs.mac.download?.url).toContain("silabs.com");
  });

  it("sends CH340 boards to WCH and never claims macOS bundles the driver", () => {
    const answer = usbDriverAnswer(0x1a86, 0x7523);
    expect(answer.group).toBe("wch-ch340");
    expect(answer.byOs.linux.need).toBe("none");
    expect(answer.byOs.linux.text.en).toMatch(/ch341/);
    expect(answer.byOs.windows.download?.url).toContain("wch-ic.com");
    expect(answer.byOs.mac.need).toBe("install-if-missing");
    expect(answer.byOs.mac.download?.url).toContain("WCHSoftGroup/ch34xser_macos");
    expect(answer.byOs.mac.text.en).not.toMatch(/includes|built in|built-in|bundled/i);
  });

  it("treats the CH342, CH343 and CH9102 as the CDC family WCH describes", () => {
    for (const pid of [0x55d2, 0x55d3, 0x55d4, 0x55d7, 0x55d8]) {
      const answer = usbDriverAnswer(0x1a86, pid);
      expect(answer.group, pid.toString(16)).toBe("wch-cdc");
      expect(answer.byOs.linux.need).toBe("none");
      expect(answer.byOs.linux.text.en).toMatch(/CDC-ACM/);
      expect(answer.byOs.linux.port).toBe("/dev/ttyACM*");
      expect(answer.byOs.mac.download?.url).toContain("WCHSoftGroup/ch34xser_macos");
    }
  });

  it("covers FTDI, the ESP32-S2 and unknown devices without guessing", () => {
    const ftdi = usbDriverAnswer(0x0403, 0x6001);
    expect(ftdi.group).toBe("ftdi");
    expect(ftdi.byOs.windows.download?.url).toContain("ftdichip.com");
    expect(ftdi.byOs.linux.text.en).toMatch(/ftdi_sio/);

    for (const [vid, pid] of [[0x303a, 0x0002], [0x303a, 0x4001], [0x1234, 0x5678]] as const) {
      const answer = usbDriverAnswer(vid, pid);
      for (const os of ["mac", "linux", "windows"] as const) {
        expect(answer.byOs[os].need).toBe("unknown");
        expect(answer.byOs[os].download).toBeUndefined();
      }
    }
    expect(usbDriverAnswer(0x1a86, null).group).toBe("wch-other");
    expect(usbDriverAnswer(null, null).group).toBe("unknown");
  });

  it("links only vendor, Espressif, Microsoft and kernel sources, and has Japanese for every answer", () => {
    const ids: Array<[number, number]> = [
      [0x303a, 0x1001], [0x303a, 0x0002], [0x303a, 0x4001], [0x10c4, 0xea60], [0x1a86, 0x7523],
      [0x1a86, 0x55d2], [0x1a86, 0x55d3], [0x1a86, 0x55d4], [0x1a86, 0x1234], [0x0403, 0x6001], [0x1234, 0x5678],
    ];
    for (const [vid, pid] of ids) {
      const answer = usbDriverAnswer(vid, pid);
      expect(answer.summary.en.length).toBeGreaterThan(10);
      expect(answer.summary.ja).toMatch(/[ぁ-んァ-ン一-龥]/);
      for (const source of answer.sources) expect(source.url).toMatch(OFFICIAL);
      for (const os of ["mac", "linux", "windows"] as const) {
        const entry = answer.byOs[os];
        expect(entry.text.ja, `${vid}:${pid} ${os}`).toMatch(/[ぁ-んァ-ン一-龥]/);
        if (entry.download) expect(entry.download.url).toMatch(OFFICIAL);
      }
    }
  });

  it("builds the reference table from the same lookup", () => {
    expect(DRIVER_REFERENCE_ROWS.map((row) => row.vidPid)).toEqual(
      expect.arrayContaining(["303a:1001", "10c4:ea60", "1a86:7523", "1a86:55d2", "1a86:55d3", "1a86:55d4", "0403:6001"]),
    );
    for (const row of DRIVER_REFERENCE_ROWS) {
      const [vid, pid] = row.vidPid.split(":").map((part) => parseInt(part, 16)) as [number, number];
      expect(usbDriverAnswer(vid, pid).group).toBe(row.group);
    }
  });
});

describe("troubleshooting tools in the catalog", () => {
  it("lists the driver finder and the connect fixer with unique search-shaped descriptions", () => {
    const driver = toolBySlug("esp32-usb-driver-finder");
    const connect = toolBySlug("esp32-failed-to-connect");
    expect(driver.path).toBe("/tools/esp32-usb-driver-finder");
    expect(connect.path).toBe("/tools/esp32-failed-to-connect");
    for (const tool of [driver, connect]) expect(tool.description.length).toBeLessThanOrEqual(160);
    expect(driver.description).toMatch(/CH340/);
    expect(driver.description).toMatch(/CP2102/);
    expect(driver.description).toMatch(/driver/i);
    expect(connect.description).toMatch(/Failed to connect/i);
    expect(new Set(TOOLS.map((tool) => tool.description)).size).toBe(TOOLS.length);
    // The port finder keeps the "which port / not showing up" searches.
    for (const tool of [driver, connect]) {
      expect(tool.description).not.toMatch(/not showing up|which port|Tools > Port/i);
    }
  });
});
