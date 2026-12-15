import { describe, expect, it } from "vitest";
import {
  detectOs,
  familyForBoard,
  identifyUsbSerialChip,
  notShowingUpChecklist,
  portBoardChoices,
  portGuide,
} from "../site/lib/tools/serial-ports";
import { toolBySlug } from "../site/lib/tools/catalog";
import { WCH_CH343_LINUX_DRIVER_URL, WCH_DOWNLOADS_URL } from "../site/lib/tools/sources";

describe("ESP32 port finder", () => {
  it("offers the boards named in the spec with the right port type", () => {
    const choices = new Map(portBoardChoices().map((choice) => [choice.id, choice.family]));
    for (const id of ["esp32-c5-devkitc-1", "esp32-c6-devkit", "esp32-s3-devkitc-1", "sticks3", "waveshare-amoled-1-75c", "aipi-lite"]) {
      expect(choices.get(id), id).toBe("native");
    }
    for (const id of ["ideaspark-1-9", "sensecap-indicator", "reterminal-e1001", "reterminal-e1002"]) {
      expect(choices.get(id), id).toBe("ch340");
    }
    expect(choices.get("sensecap-watcher")).toBe("ch342");
    expect(choices.get("stickc-plus2")).toBe("ch9102");
    expect(familyForBoard("nope")).toBe("unknown");
  });

  it("gives the list command and port names per computer", () => {
    expect(portGuide("mac", "native").commands[0]!.command).toBe("ls /dev/cu.*");
    expect(portGuide("mac", "native").looksLike).toEqual(["/dev/cu.usbmodem*"]);
    expect(portGuide("mac", "ch340").looksLike).toEqual(["/dev/cu.usbserial-*", "/dev/cu.wchusbserial*"]);
    expect(portGuide("mac", "ch342").summary).toMatch(/ends in 3/);
    expect(portGuide("linux", "native").looksLike).toEqual(["/dev/ttyACM*"]);
    expect(portGuide("linux", "ch340").looksLike).toEqual(["/dev/ttyUSB*"]);
    expect(portGuide("linux", "native").summary).toContain("303a:1001");
    expect(portGuide("linux", "ch340").summary).toContain("1a86:7523");
    expect(portGuide("windows", "native").commands[0]!.command).toContain("Get-PnpDevice");
    expect(portGuide("windows", "native").summary).toMatch(/Device Manager/);
  });

  it("puts the cable first and adds OS and board fixes", () => {
    const linux = notShowingUpChecklist("linux", "native").map((item) => item.id);
    expect(linux[0]).toBe("cable");
    expect(linux).toContain("dialout");
    expect(linux).not.toContain("driver");
    const linuxDialout = notShowingUpChecklist("linux", "native").find((item) => item.id === "dialout");
    expect(linuxDialout?.command).toBe("sudo usermod -a -G dialout $USER");

    const windows = notShowingUpChecklist("windows", "ch340").map((item) => item.id);
    expect(windows).toContain("driver");
    expect(windows).not.toContain("dialout");

    const watcher = notShowingUpChecklist("mac", "ch342", "sensecap-watcher");
    expect(watcher.map((item) => item.id)).toEqual(
      expect.arrayContaining(["watcher-port", "watcher-flash"]),
    );
    expect(watcher.find((item) => item.id === "watcher-flash")?.body).toMatch(/three minutes/);

    expect(notShowingUpChecklist("mac", "native", "sticks3").find((item) => item.id === "download-mode")?.title).toMatch(/StickS3/);
    expect(notShowingUpChecklist("mac", "native", "cores3").find((item) => item.id === "download-mode")?.body).toMatch(/3 seconds/);
    expect(notShowingUpChecklist("mac", "native").find((item) => item.id === "download-mode")?.body).toMatch(/hold BOOT, tap RESET/);
    expect(notShowingUpChecklist("mac", "ch9102").find((item) => item.id === "baud")?.body).toMatch(/230400/);

    for (const item of notShowingUpChecklist("linux", "unknown")) expect(item.source).toMatch(/^https:\/\//);
  });

  it("guesses the visitor's computer", () => {
    expect(detectOs("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("mac");
    expect(detectOs("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("windows");
    expect(detectOs("Mozilla/5.0 (X11; Linux x86_64)")).toBe("linux");
    expect(detectOs("Mozilla/5.0 (Linux; Android 14)")).toBeNull();
    expect(detectOs(undefined)).toBeNull();
  });
});

describe("flash commands", () => {
  it("turns the SDK build command into its flash command", async () => {
    const { flashCommandFor } = await import("../site/lib/tools/serial-ports");
    expect(flashCommandFor("idf.py build")).toBe("idf.py -p PORT flash monitor");
    expect(flashCommandFor("tools/board.sh ideaspark build", "/dev/cu.usbserial-110")).toBe(
      "tools/board.sh ideaspark flash /dev/cu.usbserial-110",
    );
    expect(flashCommandFor("tools/muse/board.sh build watcher")).toBe("tools/muse/board.sh flash watcher PORT");
    expect(flashCommandFor("bash install.sh --sdk-token mgst_...")).toBeNull();
    expect(flashCommandFor(null)).toBeNull();
  });
});

describe("Web Serial USB chip identification", () => {
  it("identifies Espressif Native USB, CH340, CH342, CH9102, CP210x, and FTDI", () => {
    const native = identifyUsbSerialChip(0x303a, 0x1001);
    expect(native.id).toBe("espressif-native");
    expect(native.family).toBe("native");
    expect(native.vidHex).toBe("303a");
    expect(native.pidHex).toBe("1001");
    expect(native.portByOs.mac).toContain("/dev/cu.usbmodem");
    expect(native.portByOs.linux).toContain("/dev/ttyACM");

    const ch340 = identifyUsbSerialChip(0x1a86, 0x7523);
    expect(ch340.id).toBe("wch-ch340");
    expect(ch340.family).toBe("ch340");
    expect(ch340.driverUrl).toMatch(/^https:\/\//);

    // WCH's ch343ser_linux id table: 55d2 is the CH342, 55d3 is the CH343.
    const ch342 = identifyUsbSerialChip(0x1a86, 0x55d2);
    expect(ch342.id).toBe("wch-ch342");
    expect(ch342.family).toBe("ch342");
    expect(ch342.flashAdvice).toMatch(/nvsfactory/);
    expect(ch342.portByOs.mac).toMatch(/ending in 3/);

    const ch343 = identifyUsbSerialChip(0x1a86, 0x55d3);
    expect(ch343.id).toBe("wch-ch343");
    expect(ch343.family).toBe("unknown");
    expect(ch343.flashAdvice).toMatch(/SenseCAP Watcher/);
    expect(ch343.flashAdvice).toMatch(/nvsfactory/);

    const ch9102 = identifyUsbSerialChip(0x1a86, 0x55d4);
    expect(ch9102.id).toBe("wch-ch9102");
    expect(ch9102.family).toBe("ch9102");
    expect(ch9102.flashAdvice).toContain("230400");

    // WCH's Linux driver split puts CH342, CH343 and CH9102 under ch343ser and
    // says they are CDC-ACM compliant, so none of them points at the CH341SER
    // (CH340/CH341) package, and the driver finder's target is used instead.
    for (const chip of [ch342, ch343, ch9102]) {
      expect(chip.driverUrl, chip.id).toBe(WCH_DOWNLOADS_URL);
      expect(chip.driverUrl, chip.id).not.toMatch(/CH341SER/i);
      expect(chip.driverLabel, chip.id).not.toMatch(/CH34x|CH341/i);
      expect(chip.driverAdvice, chip.id).toMatch(/CDC/);
      expect(chip.driverAdvice, chip.id).not.toMatch(/5\.15|kernels?\b/i);
      expect(chip.driverSourceUrl, chip.id).toBe(WCH_CH343_LINUX_DRIVER_URL);
      expect(chip.driverSourceLabel, chip.id).toMatch(/WCH/);
    }
    expect(identifyUsbSerialChip(0x1a86, 0x9999).driverUrl).toBe(WCH_DOWNLOADS_URL);

    const cp210x = identifyUsbSerialChip(0x10c4, 0xea60);
    expect(cp210x.id).toBe("silabs-cp210x");
    expect(cp210x.driverUrl).toContain("silabs.com");

    const ftdi = identifyUsbSerialChip(0x0403, 0x6001);
    expect(ftdi.id).toBe("ftdi");
    expect(ftdi.driverUrl).toContain("ftdichip.com");

    const unknown = identifyUsbSerialChip(0x1234, 0x5678);
    expect(unknown.id).toBe("unknown");
    expect(unknown.name).toContain("1234:5678");

    const missing = identifyUsbSerialChip(undefined, undefined);
    expect(missing.id).toBe("unknown");
    expect(missing.vidHex).toBeNull();
  });

  it("keeps the port finder's description about ports and leaves driver queries to the driver finder", () => {
    const tool = toolBySlug("esp32-port-finder");
    expect(tool.description.length).toBeLessThanOrEqual(155);
    expect(tool.description).toMatch(/Arduino IDE/i);
    expect(tool.description).toMatch(/Device Manager/i);
    expect(tool.description).toMatch(/COM/);
    expect(tool.description).toMatch(/\/dev\/cu\.\*/);
    expect(tool.description).toMatch(/ttyUSB\*/);
    expect(tool.description).toMatch(/port/i);
    expect(tool.description + tool.blurb).not.toMatch(/CP210x|CP2102|CH340|CH9102|driver/i);
    // The title and address it ranks under stay as they are.
    expect(tool.name).toBe("ESP32 port finder");
    expect(tool.path).toBe("/tools/esp32-port-finder");
  });
});
