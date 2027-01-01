import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BoardBuyLinks } from "../site/app/ja/muse/[slug]/BoardBuyLinks";
import { japaneseDate, japaneseSellersFor } from "@/lib/japanese-sellers";
import { wallItems } from "@/lib/gadget-wall";
import { GalleryBrowser, setGalleryView } from "@/components/gallery/GalleryBrowser";
import { galleryItems } from "@/lib/gallery";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { getReverseEngineeringExample } from "@/lib/reverse-engineering-pages";
import { projectsForDevice, usePath } from "@/lib/uses";
import { previewClick, sellerClick } from "@/lib/ui/nav-analytics";
import { directoryItems } from "@/lib/devices/identifiers";
import { filterDevices } from "@/lib/devices/search";
import { GadgetWallPage } from "@/components/gadget-wall/GadgetWallPage";
import { GalleryPage } from "@/components/gallery/GalleryPage";
import { DeviceSpecs } from "@/components/device-feedback/DeviceReference";
import { deviceReference, deviceSources } from "@/lib/device-reference";
import { loadCatalog } from "@/lib/catalog";

describe("product identity on the Japanese storefront", () => {
  it("names the actual variant offered alongside each dated domestic price", () => {
    const items = wallItems("ja");
    for (const item of items) {
      const seller = japaneseSellersFor(item.id).find(s => !s.alternative && s.inStock);
      if (!seller) continue;
      expect(item.buy.href, item.id).toBe(seller.url);
      expect(item.note, item.id).toContain(seller.product);
      expect(item.note, item.id).toContain(japaneseDate(seller.checked));
    }
  });
  it("has one identifiable purchase section even with domestic and overseas options", () => {
    const html = renderToStaticMarkup(createElement(BoardBuyLinks, {
      deviceId: "raspberry-pi-zero-2w", buyUrl: "https://www.raspberrypi.com/products/raspberry-pi-zero-2-w/", priceLabel: "$15",
    }));
    expect(html.match(/id="where-to-buy"/g)).toHaveLength(1);
    const heading = html.match(/<h2 id="([^"]+)">購入先/)?.[1];
    expect(html).toContain('aria-labelledby="' + heading + '"');
  });
});

describe.each(["en", "ja"] as const)("catalog to build (%s)", locale => {
  const root = locale === "ja" ? "/ja" : "";
  it("keeps the selected device first even when it's an alternative in a project", () => {
    for (const item of wallItems(locale)) {
      expect(item.href).toBe(root + "/devices/" + item.id);
      expect(item.links[0].href, item.id).toBe(root + "/build/" + item.id);
      expect(buildPlanForDevice(item.id)?.device_id).toBe(item.id);
      for (const { featured, useCase } of projectsForDevice(item.id)) {
        const suggestion = item.links.find(l => l.href === usePath(useCase.slug, locale));
        if (suggestion && !featured) expect(suggestion.label, item.id).toContain(locale === "ja" ? "別の機種" : "alternative");
      }
    }
  });

  it("links each visual to a shareable inspector and each card to its device and matching guide or plan", () => {
    const items = galleryItems(locale);
    const html = renderToStaticMarkup(createElement(GalleryBrowser, { items, locale }));
    const links = new Set(Array.from(html.matchAll(/href="([^"]+)"/g), m => m[1]));
    for (const item of items) {
      expect(links.has(root + "/gallery#view=" + item.id), item.id).toBe(true);
      expect(links.has(root + "/devices/" + item.id), item.id).toBe(true);
      if (item.guide) {
        expect(getReverseEngineeringExample(item.guide)?.catalog_device_ids).toContain(item.id);
        expect(links.has(root + "/reverse-engineering/" + item.guide), item.id).toBe(true);
      } else {
        expect(links.has(root + "/build/" + item.id), item.id).toBe(true);
      }
    }
  });
});

it("lets Back dismiss a gallery inspection without navigating away from a shared link", () => {
  const browser = { state: { saved: true }, pushState: vi.fn(), replaceState: vi.fn(), back: vi.fn() };
  const location = { pathname: "/ja/gallery", search: "?from=devices", hash: "" };
  setGalleryView(browser, location, "m5stack-stopwatch");
  expect(browser.pushState).toHaveBeenCalledWith(expect.objectContaining({ saved: true }), "",
    "/ja/gallery?from=devices#view=m5stack-stopwatch");
  location.hash = "#view=m5stack-stopwatch";
  setGalleryView({ ...browser, state: browser.pushState.mock.calls[0][0] }, location);
  expect(browser.back).toHaveBeenCalledTimes(1);
  // On a fresh tab opened from a share, closing must keep the gallery open.
  setGalleryView(browser, location);
  expect(browser.back).toHaveBeenCalledTimes(1);
  expect(browser.replaceState).toHaveBeenCalledWith(browser.state, "", "/ja/gallery?from=devices");
});

it("measures only known plan preview locations on public build paths", () => {
  for (const placement of ["gallery", "gallery_inspector", "gadget_wall", "device", "new", "template", "board_checker"]) {
    expect(previewClick("/ja/build/m5stack-stopwatch", placement)).toEqual({
      locale: "ja", device_id: "m5stack-stopwatch", cta_surface: placement,
    });
    expect(previewClick("/build/m5stack-stopwatch?private", placement)).toBeNull();
  }
  expect(previewClick("/build/m5stack-stopwatch", "unrecognized")).toBeNull();
});

it("classifies every wall seller click by public device ID without sending the seller URL", () => {
  for (const locale of ["ja", "en"] as const) {
    for (const item of wallItems(locale)) {
      const event = sellerClick(item.buy.href, locale === "ja" ? "/ja/gadgets" : "/gadgets", item.id);
      expect(event, item.id).toMatchObject({ locale, section: "gadgets", device_id: item.id });
      expect(event).not.toHaveProperty("href");
    }
  }
});

it("identifies exact catalog matches from seller and firmware model numbers", () => {
  for (const locale of ["ja", "en"] as const) {
    const items = galleryItems(locale);
    expect(items.find(item => item.id === "m5stack-cardputer-adv")?.modelNumbers).toContain("K132-ADV");
    expect(items.find(item => item.id === "amazon-echo-show-5-2nd-gen-techo5")?.modelNumbers).toContain("C76N8S");
  }
});

it("finds model codes, Japanese names and board revisions identically in both directories", () => {
  for (const locale of ["en", "ja"] as const) {
    const directory = directoryItems(locale);
    const gallery = galleryItems(locale);
    expect(directory.map(d => d.id).sort()).toEqual(gallery.map(d => d.id).sort());
    for (const items of [directory, gallery]) {
      const find = (query: string) => filterDevices(items, query).map(d => d.id);
      expect(find("Ａ１５３８")).toEqual(["apple-ipad-mini-4"]);
      expect(find("Ｃ１５２　ストップウォッチ")).toEqual(["m5stack-stopwatch"]);
      expect(find("スタックチャン")).toEqual(["m5stack-stackchan"]);
      expect(find("K132 ADV")).toEqual(["m5stack-cardputer-adv"]);
      expect(find("C76N8S")).toEqual(["amazon-echo-show-5-2nd-gen-techo5"]);
      expect(find("Waveshare １．７５Ｃ")).toEqual(["waveshare-esp32-s3-touch-amoled-1-75c"]);
      expect(find("Waveshare 1.75")).toEqual(["waveshare-esp32-s3-touch-amoled-1-75"]);
      expect(find("ディスプレイ")).toContain("m5stack-stopwatch");
      expect(find("")).toHaveLength(items.length);
    }
  }
});

describe.each(["en", "ja"] as const)("product discovery (%s)", locale => {
  const root = locale === "ja" ? "/ja" : "";
  it("offers task comparisons directly beside the two visual collections", () => {
    for (const component of [GadgetWallPage, GalleryPage]) {
      const html = renderToStaticMarkup(createElement(component, {locale}));
      expect(html.includes('href="' + root + '/use-cases"'), component.name).toBe(true);
    }
  });

  it("attributes profile store links to a device, excluding hardware reference links", () => {
    for (const {id} of directoryItems(locale)) {
      const reference = deviceReference(id, locale)!;
      const html = renderToStaticMarkup(createElement(DeviceSpecs, { reference, locale }));
      const tagged = html.match(/<a [^>]*data-shop-device="[^"]+"[^>]*>/g) ?? [];
      const sellers = reference.sources.filter(s => s.kind === "seller");
      const expected = reference.device.buy_url ? [reference.device.buy_url] : [];
      if (id === "raspberry-pi-ai-hat-plus") expected.push("https://www.pishop.us/product/raspberry-pi-ai-hat-26-tops/");
      expect(sellers.map(s => s.url), id).toEqual(expected);
      expect(tagged.length, id).toBe(sellers.length);
      for (const [i, tag] of tagged.entries()) {
        expect(tag).toContain('data-shop-device="' + id + '"');
        expect(tag).toContain('href="' + expected[i].replaceAll("&", "&amp;") + '"');
      }
    }
  });
});
describe.each(["en", "ja"] as const)("Choosing a specific version in %s", locale => {
  it("keeps a capacity label attached to its URL even if a later catalog edit duplicates it", () => {
    const device = loadCatalog().devices.find(d => d.id === "raspberry-pi-ai-hat-plus")!;
    const buy_url = "https://www.pishop.us/product/raspberry-pi-ai-hat-26-tops/";
    const sources = deviceSources({ ...device, buy_url }, [], locale).filter(s => s.kind === "seller");
    expect(sources).toHaveLength(1);
    expect(sources[0].label).toContain("26 TOPS");
  });
  it("offers each AI HAT+ capacity under its own label without changing AI HAT+ 2", () => {
    const id = "raspberry-pi-ai-hat-plus";
    const byId = (device: string) => wallItems(locale).find(item => item.id === device)!;
    const item = byId(id);
    expect(item.buy.label).toContain("13 TOPS");
    expect(item.buy.href).toContain("13-tops");
    expect(item.alternateBuy?.label).toContain("26 TOPS");
    expect(item.alternateBuy?.href).toBe("https://www.pishop.us/product/raspberry-pi-ai-hat-26-tops/");
    const sellers = deviceReference(id, locale)!.sources.filter(s => s.kind === "seller");
    expect(sellers[0].label).toContain("13 TOPS");
    expect(sellers[1].label).toContain("26 TOPS");
    expect(byId(id + "-2").alternateBuy).toBeUndefined();
    expect(buildPlanForDevice(id)!.parts[0].note).toContain("13 TOPS");
    expect(buildPlanForDevice(id)!.shopping_list.items[0].buy_options.some(option => option.url === item.alternateBuy?.href && option.label.includes("26 TOPS"))).toBe(true);
  });

  it("warns before a shopper accepts a family default, including when no price appears", () => {
    for (const [id, code] of [["freenove-fnk0104b", "FNK0104B"], ["lilygo-t-display-s3", "H569"], ["lilygo-t5-epaper-s3", "H578"]]) {
      const item = wallItems(locale).find(r => r.id === id)!;
      expect(item.note, id).toContain(code);
      expect(item.note, id).toMatch(locale === "ja" ? /確認/ : /Check|Select/);
      const board = buildPlanForDevice(id)!.parts[0];
      expect(board.note).toContain(code);
      expect(renderToStaticMarkup(createElement(BoardBuyLinks, {
        deviceId: id, buyUrl: board.buy_url, priceLabel: null,
      }))).toContain(code);
    }
  });
});

it("links directly to the board with the soldered controller where the speaker and case are separate", async () => {
  const { voice } = await import("@/lib/workbench/kits/voice-assistant");
  const id = "seeed-respeaker-lite-xiao-esp32s3";
  const board = "https://www.seeedstudio.com/ReSpeaker-Lite-Voice-Assistant-Kit-p-5929.html";
  expect(buildPlanForDevice(id)!.parts[0].buy_url).toBe(board);
  expect(voice.bom.find(item => item.sku === "BOARD")?.url).toBe(board);
  expect(wallItems("en").find(item => item.id === id)!.note).toContain("110061601");
  expect(wallItems("ja").find(item => item.id === id)!.buy.href).toBe("https://www.switch-science.com/products/9979");
});

it("links the first RG35XX only to guidance for the original generation", () => {
  const id = "anbernic-rg35xx";
  const device = loadCatalog().devices.find(row => row.id === id)!;
  expect(device.firmware_links).toEqual(["https://win.anbernic.com/download/270.html"]);
  for (const locale of ["en", "ja"] as const) {
    const refs = deviceReference(id, locale)!.sources.map(row => row.url);
    expect(refs).toContain("https://anbernic.com/blogs/news/differences-and-similarities-about-rg35xx-series");
    expect(refs.join(" ")).not.toMatch(/bootloader_anbernic_rg35xxplus|products\/rg35xx/);
  }
});
