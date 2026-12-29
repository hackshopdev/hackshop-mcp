import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "../site/app/sitemap";
import * as englishDriver from "../site/app/(en)/tools/esp32-usb-driver-finder/page";
import * as englishFixer from "../site/app/(en)/tools/esp32-failed-to-connect/page";
import * as englishPorts from "../site/app/(en)/tools/esp32-port-finder/page";
import * as japaneseDriver from "../site/app/ja/tools/esp32-usb-driver-finder/page";
import * as japaneseFixer from "../site/app/ja/tools/esp32-failed-to-connect/page";
import * as japanesePorts from "../site/app/ja/tools/esp32-port-finder/page";
import { toolCopy } from "../site/app/ja/tools/UtilitiesDirectory";
import { TOOLS } from "../site/lib/tools/catalog";

const SITE = "https://www.hackshop.dev";
const NEW_SLUGS = ["esp32-usb-driver-finder", "esp32-failed-to-connect"] as const;

const english = { driver: englishDriver, fixer: englishFixer, ports: englishPorts };
const japanese = { driver: japaneseDriver, fixer: japaneseFixer, ports: japanesePorts };

function jsonLd(markup: string): Array<Record<string, unknown>> {
  const match = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(markup);
  return match ? (JSON.parse(match[1]!) as Array<Record<string, unknown>>) : [];
}

describe("ESP32 troubleshooting tool pages", () => {
  it("gives every page its own title and description, in both languages", () => {
    const metas = [...Object.values(english), ...Object.values(japanese)].map((page) => page.metadata);
    expect(new Set(metas.map((meta) => meta.title)).size).toBe(metas.length);
    expect(new Set(metas.map((meta) => meta.description)).size).toBe(metas.length);
    for (const page of Object.values(japanese)) expect(String(page.metadata.title)).toMatch(/[ぁ-んァ-ン一-龯]/);
  });

  it("uses the phrases people search and leaves the port finder its own", () => {
    expect(englishDriver.metadata.title).toBe("CH340 or CP2102 Driver? Detect Your USB Chip in the Browser | ESP32");
    expect(String(englishFixer.metadata.title)).toMatch(/Failed to Connect/i);
    expect(String(englishFixer.metadata.title)).toMatch(/No Serial Data Received/i);
    expect(String(japaneseDriver.metadata.title)).toMatch(/CH340/);
    expect(String(japaneseFixer.metadata.title)).toMatch(/書き込めない/);
    for (const page of [englishDriver, englishFixer, japaneseDriver, japaneseFixer]) {
      const text = `${page.metadata.title} ${page.metadata.description}`;
      expect(text).not.toMatch(/which port|not showing up|Tools > Port|どのポート|ポートを探す/i);
    }
    expect(String(englishPorts.metadata.title)).toMatch(/Which Port/);
  });

  it("points each page at its other-language twin", () => {
    for (const [key, slug] of [["driver", NEW_SLUGS[0]], ["fixer", NEW_SLUGS[1]]] as const) {
      const languages = { en: `/tools/${slug}`, ja: `/ja/tools/${slug}`, "x-default": `/tools/${slug}` };
      expect(english[key].metadata.alternates).toEqual({ canonical: `/tools/${slug}`, languages });
      expect(japanese[key].metadata.alternates).toEqual({ canonical: `/ja/tools/${slug}`, languages });
    }
  });

  it("renders the English driver finder with sources, structured data and cross-links", () => {
    const markup = renderToStaticMarkup(englishDriver.default());
    expect(markup).toContain("<h1>CH340 or CP2102? Find the USB driver your ESP32 needs</h1>");
    expect(jsonLd(markup).map((item) => item["@type"])).toEqual(["BreadcrumbList", "FAQPage", "WebApplication"]);
    for (const host of ["silabs.com", "wch-ic.com", "ftdichip.com", "docs.espressif.com", "learn.microsoft.com"]) {
      expect(markup, host).toContain(host);
    }
    expect(markup).toContain('href="/tools/esp32-port-finder"');
    expect(markup).toContain('href="/tools/esp32-failed-to-connect"');
    expect(markup).toContain('data-testid="driver-paste"');
    expect(markup).toContain("ph-no-capture");
    // 55d2 is the CH342 and 55d3 the CH343, as WCH's driver lists them.
    expect(markup).toMatch(/<code>1a86:55d2<\/code><\/td><td>WCH CH342<\/td>/);
    expect(markup).toMatch(/<code>1a86:55d3<\/code><\/td><td>WCH CH343<\/td>/);
  });

  it("renders the English fixer with every esptool message, sources and cross-links", () => {
    const markup = renderToStaticMarkup(englishFixer.default());
    expect(jsonLd(markup).map((item) => item["@type"])).toEqual(["BreadcrumbList", "FAQPage", "WebApplication"]);
    for (const message of [
      "No serial data received.",
      "Wrong boot mode detected",
      "getting no sync reply",
      "Invalid head of packet",
      "Serial data stream stopped",
      "A serial exception error occurred",
      "Failed to write to target RAM",
      "Timed out waiting for packet header",
    ]) {
      expect(markup, message).toContain(message);
    }
    expect(markup).toContain("docs.espressif.com/projects/esptool");
    expect(markup).toContain('href="/tools/esp32-port-finder"');
    expect(markup).toContain('href="/tools/esp32-usb-driver-finder"');
    expect(markup).toContain('data-testid="fixer-log"');
    expect(markup).toContain("ph-no-capture");
  });

  it("renders both Japanese pages in Japanese with sources and Japanese links", () => {
    for (const [page, other] of [
      [japaneseDriver, "/ja/tools/esp32-failed-to-connect"],
      [japaneseFixer, "/ja/tools/esp32-usb-driver-finder"],
    ] as const) {
      const markup = renderToStaticMarkup(page.default());
      expect(markup).toContain(`<h1>${String(page.metadata.title).replace(/ · Hackshop$/, "")}</h1>`);
      expect(markup).toContain("出典");
      expect(markup).toContain("よくある質問");
      expect(markup).toContain(`href="${other}"`);
      expect(markup).toContain('href="/ja/tools/esp32-port-finder"');
      expect(markup).not.toMatch(/<main\b/);
      expect(markup).not.toMatch(/href="\/tools\//);
    }
  });

  it("makes no claim the sources do not support", () => {
    const pages = [englishDriver, englishFixer, englishPorts, japaneseDriver, japaneseFixer, japanesePorts];
    for (const page of pages) {
      const markup = renderToStaticMarkup(page.default());
      expect(markup).not.toMatch(/tested on \d+|\d+ boards tested|star rating|aggregateRating|"review"/i);
      expect(markup).not.toMatch(/CH343SER/);
      expect(markup).not.toMatch(/CP2105/);
    }
  });

  it("fixes the port finder's chip table and links it to the other two tools", () => {
    const markup = renderToStaticMarkup(englishPorts.default());
    expect(markup).toMatch(/CH342 bridge[^<]*<\/td><td><code><span class="[^"]*portName[^"]*">1a86:55d2<\/span><\/code>/);
    expect(markup).toMatch(/CH343 bridge[^<]*<\/td><td><code><span class="[^"]*portName[^"]*">1a86:55d3<\/span><\/code>/);
    expect(markup).not.toContain("CH342 bridge (1a86:55d3)");
    expect(markup).toContain("ESP32-S3, C3, C5, C6, C61, H2 and P4");
    expect(markup).toContain("303a:0002");
    expect(markup).toContain('href="/tools/esp32-usb-driver-finder"');
    expect(markup).toContain('href="/tools/esp32-failed-to-connect"');

    const ja = renderToStaticMarkup(japanesePorts.default());
    expect(ja).toMatch(/CH342（2 ポート）<\/th><td><code><span class="[^"]*portName[^"]*">1a86:55d2<\/span><\/code>/);
    expect(ja).toMatch(/CH343<\/th><td><code><span class="[^"]*portName[^"]*">1a86:55d3<\/span><\/code>/);
    expect(ja).toContain('href="/ja/tools/esp32-usb-driver-finder"');
    expect(ja).toContain('href="/ja/tools/esp32-failed-to-connect"');
  });

  it("says what opening a port does to DTR and RTS, in both languages", () => {
    const en = renderToStaticMarkup(englishFixer.default());
    expect(en).not.toMatch(/does not drive the reset lines|does not change those two lines|never changes the DTR or RTS/);
    expect(en).not.toMatch(/does nothing to those lines/);
    expect(en).toMatch(/switches the DTR and RTS lines on/);
    expect(en).toMatch(/as any serial monitor does/);
    expect(en).toMatch(/auto-reset circuit/);
    expect(en).toMatch(/hold the chip in reset/);
    expect(en).toMatch(/never changes the two lines/);
    expect(en).toMatch(/sends nothing to the board|never sends a byte/);
    expect(en).toContain("advanced-topics/boot-mode-selection.html");
    expect(en).not.toMatch(/macOS[^.]*DTR|DTR[^.]*macOS/);
    // Native USB: the dropped port is described before the read starts.
    expect(en).toMatch(/pressing RESET disconnects the port/);
    expect(en).toMatch(/303a/);

    const ja = renderToStaticMarkup(japaneseFixer.default());
    expect(ja).not.toMatch(/信号線も操作しません|信号も操作せず|信号を操作することはありません/);
    expect(ja).toMatch(/DTR と RTS の信号が有効になります/);
    expect(ja).toMatch(/自動リセット回路/);
    expect(ja).toMatch(/リセット状態のまま/);
    expect(ja).toMatch(/何も送信しません|1 バイトも送信せず/);
    expect(ja).toContain("advanced-topics/boot-mode-selection.html");
    expect(ja).toMatch(/RESET を押すとポートが切断/);
  });

  it("dates esptool's newer wording to v3.2 on the pages and in the FAQ data", () => {
    for (const page of [englishFixer, japaneseFixer]) {
      const markup = renderToStaticMarkup(page.default());
      expect(markup).not.toMatch(/v3\.3(?!\d)/);
      expect(markup).toMatch(/v3\.2/);
      expect(markup).toContain("esptool/blob/v3.2/esptool.py");
      expect(markup).toContain("esptool/blob/v4.7.0/esptool/loader.py");
    }
  });

  it("keeps the port finder on ports and hands driver questions to the driver finder", () => {
    const markup = renderToStaticMarkup(englishPorts.default());
    expect(markup).not.toMatch(/Official ESP32 USB drivers/);
    expect(markup).not.toMatch(/CH341SER/);
    expect(markup).not.toMatch(/official driver below/);
    const headings = [...markup.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => match[1]!);
    expect(headings.some((heading) => /port/i.test(heading) && /(does not|doesn.t|not) appear|missing/i.test(heading))).toBe(true);
    expect(headings.filter((heading) => /CP210x|CH340|CH9102/.test(heading))).toEqual([]);
    // The driver FAQ stays, as a short answer that points at the driver finder.
    const faq = /"name":"Do I need to install CP210x or CH340 drivers\?","acceptedAnswer":\{"@type":"Answer","text":"([^"]*)"/.exec(markup);
    expect(faq).not.toBeNull();
    expect(faq![1]!.length).toBeLessThan(330);
    expect(faq![1]).toMatch(/ESP32 USB driver finder/);
    // Port content that ranks is still there, under the same title and address.
    expect(markup).toContain("/dev/cu.usbmodem");
    expect(markup).toContain("Ports (COM &amp; LPT)");
    expect(markup).toContain("dialout");
    expect(englishPorts.metadata.alternates?.canonical).toMatch(/\/tools\/esp32-port-finder$/);

    const ja = renderToStaticMarkup(japanesePorts.default());
    expect(ja).not.toMatch(/CH341SER/);
    expect(ja).toContain('href="/ja/tools/esp32-usb-driver-finder"');
  });

  it("lists the new tools in the directory, the sitemap and llms.txt", () => {
    const entries = sitemap();
    const llms = readFileSync(join(process.cwd(), "site/public/llms.txt"), "utf8");
    for (const slug of [...NEW_SLUGS, "esp32-port-finder"]) {
      expect(TOOLS.some((tool) => tool.slug === slug)).toBe(true);
      expect(toolCopy[slug]?.[0]).toMatch(/[ぁ-んァ-ン一-龯]/);
      expect(toolCopy[slug]?.[1]).toMatch(/[ぁ-んァ-ン一-龯]/);
      const entry = entries.find((item) => item.url === `${SITE}/tools/${slug}`);
      expect(entry?.alternates?.languages?.ja).toBe(`${SITE}/ja/tools/${slug}`);
      expect(entries.some((item) => item.url === `${SITE}/ja/tools/${slug}`)).toBe(true);
      expect(llms).toContain(`${SITE}/tools/${slug}`);
    }
    expect(new Set(Object.values(toolCopy).map(([, description]) => description)).size).toBe(Object.keys(toolCopy).length);
  });
});

it("gives phone readers direct jumps to a comparison, missing port checks and driver help", () => {
  for (const [page, prefix] of [[englishPorts, ""], [japanesePorts, "/ja"]] as const) {
    const html = renderToStaticMarkup(page.default());
    const beforeForm = html.split('id="port-board"')[0];
    for (const section of ["compare-ports", "not-showing"]) {
      expect(beforeForm.includes('href="#' + section + '"')).toBe(true);
      expect(html.includes('id="' + section + '"')).toBe(true);
    }
    expect(beforeForm.includes('href="' + prefix + '/tools/esp32-usb-driver-finder"')).toBe(true);
  }
});
