import { describe, expect, it } from "vitest";
import * as ports from "../site/lib/tools/serial-ports.js";

describe("comparing USB ports before and after connecting a board", () => {
  it("returns all newly appeared device paths in listing order", () => {
    expect(ports.newSerialPorts("/dev/cu.Bluetooth-Incoming-Port", "/dev/cu.Bluetooth-Incoming-Port\n/dev/cu.usbmodem2 /dev/cu.usbmodem3")).toEqual(["/dev/cu.usbmodem2", "/dev/cu.usbmodem3"]);
  });

  it("reads Windows friendly names and ignores unrelated text and duplicates", () => {
    expect(ports.newSerialPorts("OK Device (COM1)", "OK Device (COM1)\nUSB serial (com14) COM14 COMMIT12")).toEqual(["COM14"]);
  });

  it("permits an empty baseline and recognizes either Linux USB serial driver", () => {
    expect(ports.newSerialPorts("", "/dev/ttyUSB0 /dev/ttyACM1")).toEqual(["/dev/ttyUSB0", "/dev/ttyACM1"]);
    expect(ports.newSerialPorts("COM9", "COM9")).toEqual([]);
  });
});
