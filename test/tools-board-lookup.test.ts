import { describe, expect, it } from "vitest";
import platforms from "../platforms.json";
import { boardPath } from "../site/lib/board-slugs";
import {
  BOARDS,
  MUSE_WEB_FLASHER_URL,
  UNKNOWN_BOARD_CHECKS,
  WEB_FLASHER_NOTE,
  boardById,
  entryForSdkRow,
  lookupBoard,
  resolveLinks,
  sdkBoardCounts,
  sdkBoardRows,
  sdkIndexEntries,
  searchBoards,
  whatWorks,
} from "../site/lib/tools/board-lookup";
import { BOARD_PRICES } from "../site/lib/tools/board-prices";

type PlatformRow = {
  id: string;
  web_flasher_url?: string;
  boards: Array<{ device_id: string; sdk_status?: string; web_flasher?: boolean }>;
  sdk_boards?: Array<{ name: string; status: string; device_id?: string; web_flasher: boolean }>;
};
const allPlatforms = platforms as unknown as PlatformRow[];
const esp32Platform = allPlatforms.find((platform) => platform.id === "muse-esp32")!;
// The SDK's own ESP32 board list (esp32/README.md), as platforms.json records it.
const sdkRows = sdkBoardRows(platforms);
const indexEntries = sdkIndexEntries(platforms);
const everyBoard = [...BOARDS, ...indexEntries];

const listed = BOARDS.filter((entry) => entry.family === "esp32");
const buildDeviceIds = new Set(allPlatforms.flatMap((platform) => platform.boards.map((board) => board.device_id)));

describe("board lookup data", () => {
  it("matches every detailed ESP32 entry to a row of the SDK's board list", () => {
    expect(sdkRows.length).toBe(esp32Platform.sdk_boards!.length);
    for (const entry of listed) {
      const row = sdkRows.find(
        (candidate) =>
          (candidate.device_id && entry.deviceIds.includes(candidate.device_id)) || candidate.name === entry.name,
      );
      expect(row, entry.id).toBeDefined();
      expect(entry.status, entry.id).toBe(row!.status === "experimental" ? "experimental" : "supported");
    }
    expect(new Set(BOARDS.map((entry) => entry.id)).size).toBe(BOARDS.length);
  });

  it("covers every row of the SDK's ESP32 list, detailed or from the index", () => {
    const counts = sdkBoardCounts(platforms);
    expect(counts.esp32).toBe(sdkRows.length);
    expect(counts.experimental).toBe(sdkRows.filter((row) => row.status === "experimental").length);
    expect(listed.length + indexEntries.length).toBe(counts.esp32);
    for (const row of sdkRows) {
      const entry = entryForSdkRow(row) ?? indexEntries.find((candidate) => candidate.name === row.name);
      expect(entry, row.name).toBeDefined();
      expect(entry!.status, row.name).toBe(row.status === "experimental" ? "experimental" : "supported");
    }
    expect(new Set(everyBoard.map((entry) => entry.id)).size).toBe(everyBoard.length);
    expect(indexEntries.every((entry) => entry.indexOnly && entry.family === "esp32")).toBe(true);
    expect(listed.every((entry) => entry.status !== "not-listed")).toBe(true);
  });

  it("lists the Beken and Zephyr gadgets as experimental Bluetooth boards", () => {
    for (const id of ["muse-beken", "muse-zephyr"]) {
      const rows = sdkBoardRows(platforms, id);
      expect(rows.length, id).toBeGreaterThan(0);
      for (const row of rows) {
        const entry = entryForSdkRow(row);
        expect(entry?.family, row.name).toBe("ble");
        expect(entry?.status, row.name).toBe("experimental");
      }
    }
    const beken = whatWorks(lookupBoard("bk7258")!);
    expect(beken.find((row) => row.label === "Connects through")?.value).toContain("Bluetooth LE");
    expect(beken.find((row) => row.label === "Home-network tunnel")).toBeUndefined();
    expect(beken.find((row) => row.label === "Camera")?.ok).toBe(true);
  });

  it("points boards in Meta's web flasher at it", () => {
    expect(MUSE_WEB_FLASHER_URL).toBe(esp32Platform.web_flasher_url);
    const flasher = new Map(esp32Platform.boards.map((board) => [board.device_id, board.web_flasher === true]));
    for (const entry of listed) {
      const inFlasher = entry.deviceIds.some((id) => flasher.get(id));
      expect(entry.flashNotes.includes(WEB_FLASHER_NOTE), entry.id).toBe(inFlasher);
    }
    for (const entry of indexEntries) {
      const row = sdkRows.find((candidate) => candidate.name === entry.name)!;
      expect(entry.flashNotes.includes(WEB_FLASHER_NOTE), entry.id).toBe(row.web_flasher);
    }
  });

  it("uses Meta's current SDK repo and ESP-IDF facts", () => {
    for (const entry of everyBoard) {
      expect(entry.sdkUrl, entry.id).not.toContain("facebookincubator");
    }
    const unknown = UNKNOWN_BOARD_CHECKS.map((check) => check.body).join(" ");
    expect(unknown).toContain("ESP32-C3");
    expect(unknown).toContain("ESP32-P4");
    expect(unknown).toContain("by default");
  });

  it("covers the Linux SDK boards", () => {
    for (const query of ["Raspberry Pi 5", "pi 4", "Raspberry Pi 3B+", "Zero 2 W", "thin client"]) {
      const entry = lookupBoard(query);
      expect(entry?.family, query).toBe("linux");
      expect(entry?.status, query).toBe("supported");
    }
  });

  it("keeps the flash quirks from the SDK docs", () => {
    const watcher = boardById("sensecap-watcher")!;
    const text = watcher.flashNotes.join(" ");
    expect(text).toContain("nvsfactory");
    expect(text).toContain("0x9000");
    expect(text).toContain("ends in 3");
    expect(text).toContain("about three minutes");
    expect(watcher.port).toBe("ch342");

    expect(boardById("sticks3")!.flashNotes.join(" ")).toMatch(/UiFlow2.*no-reset/s);
    expect(boardById("home-assistant-voice-pe")!.flashNotes.join(" ")).toContain("Never reflash the XMOS");
    for (const id of ["ideaspark-1-9", "sensecap-indicator", "reterminal-e1001", "reterminal-e1002"]) {
      expect(boardById(id)!.port, id).toBe("ch340");
    }
    for (const id of ["esp32-c5-devkitc-1", "esp32-c6-devkit", "esp32-s3-devkitc-1", "sticks3"]) {
      expect(boardById(id)!.port, id).toBe("native");
    }
  });

  it("only uses checked board prices with a source", () => {
    for (const price of Object.values(BOARD_PRICES)) {
      expect(price.source).toMatch(/^https:\/\//);
      expect(price.checked).toBe("2026-12-22");
    }
    expect(BOARD_PRICES["m5stack-sticks3"]!.label).toBe("$21.50");
    expect(BOARD_PRICES["seeed-sensecap-watcher"]!.label).toBe("$54.90");
    expect(BOARD_PRICES["ideaspark-esp32-1-9-lcd"]).toBeUndefined();
  });
});

describe("board search", () => {
  it("finds boards by common names", () => {
    const cases: Array<[string, string]> = [
      ["watcher", "sensecap-watcher"],
      ["SenseCAP Watcher", "sensecap-watcher"],
      ["sticks3", "sticks3"],
      ["M5Stack StickS3", "sticks3"],
      ["stickc plus2", "stickc-plus2"],
      ["AIPI Lite", "aipi-lite"],
      ["1.75C", "waveshare-amoled-1-75c"],
      ["Waveshare ESP32-S3-Touch-AMOLED-1.75", "waveshare-amoled-1-75"],
      ["e1002", "reterminal-e1002"],
      ["voice pe", "home-assistant-voice-pe"],
      ["box-3", "esp32-s3-box-3"],
      ["core2", "core2"],
      ["cores3", "cores3"],
      ["ESP32-C5", "esp32-c5-devkitc-1"],
      ["raspberry pi 5", "raspberry-pi-5"],
      ["Dell Wyse 5070", "linux-computer"],
      ["ESP32-C3 SuperMini", "other-esp32-chips"],
      ["ESP32-WROOM-32E", "esp32-devkitc-wroom"],
      ["Stack-Chan", "m5stack-stackchan"],
      ["reTerminal E1003", "reterminal-e1003"],
      ["reTerminal Sticky", "reterminal-sticky"],
      ["Cheap Yellow Display", "esp32-2432s028-cyd"],
      ["ESP32-2432S028R", "esp32-2432s028-cyd"],
      ["Waveshare ESP32-S3-Touch-LCD-7", "waveshare-s3-touch-lcd-7"],
      ["Waveshare ESP32-P4-WIFI6-Touch-LCD-3.5", "waveshare-p4-touch-lcd-3-5"],
      ["Waveshare ESP32-P4-WIFI6-Touch-LCD-4.3", "waveshare-p4-touch-lcd-4-3"],
      ["BK7258", "beken-bk7258-ai-toy"],
      ["XIAO nRF54L15 Sense", "seeed-xiao-nrf54l15-sense"],
    ];
    for (const [query, id] of cases) {
      expect(lookupBoard(query)?.id, query).toBe(id);
      expect(lookupBoard(query, everyBoard)?.id, `${query} (with the SDK list)`).toBe(id);
    }
  });

  it("finds the SDK's other listed boards instead of calling them unlisted", () => {
    expect(lookupBoard("Waveshare ESP32-S3-Touch-LCD-1.85C", everyBoard)?.status).toBe("supported");
    expect(lookupBoard("185c", everyBoard)?.name).toBe("Waveshare ESP32-S3-Touch-LCD-1.85C");
    const mosaico = lookupBoard("ESP-Mosaico", everyBoard)!;
    expect(mosaico.status).toBe("experimental");
    expect(mosaico.chip).toBe("ESP32-S31");
    expect(lookupBoard("ESP32-C3 0.42 OLED", everyBoard)?.status).toBe("supported");
    // Chips the SDK now lists don't land on the "not listed" entry.
    for (const query of ["esp32-c3", "esp32-p4", "p4", "c3"]) {
      expect(lookupBoard(query, everyBoard)?.status, query).not.toBe("not-listed");
    }
    expect(whatWorks(lookupBoard("185c", everyBoard)!)).toHaveLength(1);
  });

  it("returns nothing for boards it doesn't know", () => {
    expect(lookupBoard("Arduino Uno R3")).toBeNull();
    expect(searchBoards("zzzz")).toEqual([]);
    expect(searchBoards("")).toHaveLength(BOARDS.length);
    expect(UNKNOWN_BOARD_CHECKS.map((check) => check.title)).toEqual([
      "The chip",
      "PSRAM",
      "Flash size",
      "Screen and audio",
      "A Linux computer instead?",
    ]);
  });

  it("explains what works in plain words", () => {
    const watcher = whatWorks(boardById("sensecap-watcher")!);
    expect(watcher.find((row) => row.label === "Camera")?.ok).toBe(true);
    const p4 = whatWorks(boardById("waveshare-p4-touch-lcd-3-5")!);
    expect(p4.find((row) => row.label === "Camera")?.ok).toBe(true);
    const c6 = whatWorks(boardById("esp32-c6-devkit")!);
    expect(c6.find((row) => row.label === "Home-network tunnel")?.ok).toBe(false);
    expect(c6.find((row) => row.label === "Shows")?.value).toBe("Status light only");
    const notListed = whatWorks(boardById("other-esp32-chips")!);
    expect(notListed).toHaveLength(1);
  });

  it("links to hackshop board and build pages when they exist", () => {
    const ctx = { boardPath, buildDeviceIds };
    expect(resolveLinks(boardById("sensecap-watcher")!, ctx)).toEqual({
      boardPage: "/muse/sensecap-watcher",
      buildPage: "/build/seeed-sensecap-watcher",
      deviceId: "seeed-sensecap-watcher",
    });
    expect(resolveLinks(boardById("raspberry-pi-zero-2w")!, ctx).boardPage).toBe("/muse/raspberry-pi-zero-2w");
    expect(resolveLinks(boardById("linux-computer")!, ctx).buildPage).toBe("/build/dell-wyse-5070");
    expect(resolveLinks(boardById("freenove-fnk0104b")!, ctx).boardPage).toBe("/muse/fnk0104b");

    // Every board hackshop already has a page for is reachable from the tool.
    const reachable = new Set(BOARDS.map((entry) => resolveLinks(entry, ctx).deviceId).filter(Boolean));
    for (const deviceId of buildDeviceIds) {
      if (["hp-t620-plus", "intel-nuc", "lenovo-thinkcentre-tiny"].includes(deviceId)) continue;
      expect(reachable.has(deviceId), deviceId).toBe(true);
    }
  });
});

describe("backup commands", () => {
  it("carries the SDK backup command for boards that need one", () => {
    expect(boardById("sensecap-watcher")!.backup).toBe(
      "tools/muse/paced_esptool.py --chip esp32s3 -p PORT read-flash 0x9000 0x32000 nvsfactory.bin",
    );
    expect(boardById("sticks3")!.backup).toContain("--after no-reset read-flash 0 0x800000");
    expect(boardById("stickc-plus2")!.backup).toContain("-b 230400");
    expect(boardById("esp32-c5-devkitc-1")!.backup).toBeUndefined();
  });
});
