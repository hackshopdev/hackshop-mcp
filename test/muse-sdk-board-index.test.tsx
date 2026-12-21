import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";

vi.mock("server-only", () => ({}));

import { SdkBoardIndex } from "../site/components/muse/SdkBoardIndex";
import { getMusePageData } from "../site/lib/muse-page";

type Row = { name: string; status: string; web_flasher: boolean; device_id?: string; caveat: string | null };
const platforms = JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")) as Array<{
  id: string;
  web_flasher_url?: string;
  sdk_boards?: Row[];
}>;
const sdkRows = platforms.flatMap((platform) => platform.sdk_boards ?? []);
const FLASHER = "https://meta.github.io/muse-gadget-sdk/";

describe("Muse SDK board index", () => {
  const { sdkIndex } = getMusePageData();

  it("lists every row of the SDK's board lists, split by the SDK's own status", () => {
    expect(sdkIndex.total).toBe(sdkRows.length);
    expect(sdkIndex.official.length + sdkIndex.experimentalRows.length).toBe(sdkRows.length);
    expect(sdkIndex.official.every((row) => row.status === "official")).toBe(true);
    expect(sdkIndex.experimentalRows.every((row) => row.status === "experimental")).toBe(true);
    expect(sdkIndex.experimentalRows.every((row) => row.caveat)).toBe(true);
    expect(sdkIndex.webFlasherUrl).toBe(FLASHER);
    expect(new Set([...sdkIndex.official, ...sdkIndex.experimentalRows].map((row) => row.sdk))).toEqual(
      new Set(["ESP32", "Beken", "Zephyr"]),
    );
  });

  it("links boards Hackshop has a page for, and nothing else", () => {
    const linked = [...sdkIndex.official, ...sdkIndex.experimentalRows].filter((row) => row.hackshopPath);
    expect(linked.map((row) => row.name)).toEqual(
      expect.arrayContaining(["M5Stack Stack-Chan", "Seeed reTerminal E1003", "Seeed XIAO nRF54L15 Sense"]),
    );
    for (const row of linked) expect(row.hackshopPath, row.name).toMatch(/^\/(muse|devices)\/[a-z0-9-]+$/);
  });

  for (const locale of ["en", "ja"] as const) {
    it(`renders an "Install from your browser" link for each web-flasher board (${locale})`, () => {
      const html = renderToStaticMarkup(createElement(SdkBoardIndex, { index: sdkIndex, locale }));
      const flasherLinks = html.split(`href="${FLASHER}"`).length - 1;
      // One summary link plus one per web-flasher board.
      expect(flasherLinks).toBe(1 + sdkRows.filter((row) => row.web_flasher).length);
      expect(html).toContain(locale === "en" ? "Install from your browser" : "ブラウザーから書き込む");
      for (const row of sdkRows) expect(html, row.name).toContain(row.name.replace(/&/g, "&amp;").replace(/"/g, "&quot;"));
    });
  }
});
