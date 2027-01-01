import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/devices",
  useSearchParams: () => new URLSearchParams(),
}));
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { DeviceDetail } from "../site/components/device-feedback/DevicePages";
import { relatedGuides } from "../site/lib/robot-guides/related";
import { DeviceFigure, DeviceJsonLd, DeviceRelated, DeviceSpecs } from "../site/components/device-feedback/DeviceReference";
import { allBoardSlugs, deviceIdForSlug } from "../site/lib/board-slugs";
import { allBuildDeviceIds } from "../site/lib/build-plan-data";
import {
  DEVICE_DESCRIPTION_MAX,
  deviceJsonLd,
  deviceMetaDescription,
  deviceReference,
  deviceRelatedLinks,
  deviceSpecGroups,
  deviceTagLabel,
  deviceTitle,
  platformListingsFor,
  type DeviceLocale,
  type PlatformListing,
  type SpecGroup,
} from "../site/lib/device-reference";
import { allFirmwareSlugs } from "../site/lib/firmware-pages";
import { languagePaths } from "../site/lib/japanese/paths";
import { EXPLODED_MODELS } from "../site/lib/models/boards";
import { getMusePageData } from "../site/lib/muse-page";
import { allReverseEngineeringSlugs } from "../site/lib/reverse-engineering-pages";
import { applyBrickRiskSafety } from "../site/lib/safety";
import { DeviceEntry } from "../site/lib/types";

const catalog = JSON.parse(readFileSync("site/catalog.json", "utf8")) as DeviceEntry[];
const platforms = JSON.parse(readFileSync("site/platforms.json", "utf8")) as {
  id: string;
  tiers: { id: string }[];
  boards: { device_id: string; tier: string }[];
}[];
const locales: DeviceLocale[] = ["en", "ja"];
const japanese = /[ぁ-んァ-ヶ一-龠]/;

const sparse = DeviceEntry.parse({
  id: "example-sparse-device",
  name: "Example Sparse Device",
  category: "sbc",
  idea_fit_tags: ["sbc"],
  hack_difficulty: 3,
  brick_risk: 4,
  brick_provenance: "llm-inferred",
  last_verified: "2026-05-04",
  community_size_bucket: "small",
  notes: "A device with only the required catalog fields.",
});

const full = DeviceEntry.parse({
  ...sparse,
  id: "example-full-device",
  name: "Example Full Device",
  category: "display",
  idea_fit_tags: ["display", "low-power"],
  brick_provenance: "vendor-docs",
  firmware_links: ["https://github.com/example/firmware", "https://docs.example.com/board"],
  est_used_price_usd_min: 15,
  est_used_price_usd_max: 20,
  est_setup_hours_min: 1,
  est_setup_hours_max: 3,
  buy_url: "https://shop.example.com/board",
  interfaces: ["usb", "wifi"],
  physical: {
    orientation: "flat",
    shape: "board",
    size_mm: { w: 25.4, h: 60.1, t: null },
    size_confidence: "drawing",
    size_note: "Thickness with headers is not published.",
    comes_in_case: false,
    mass_g: 20,
    usb: { type: "usb-c", count: 2, faces: ["bottom"], note: "UART and native USB." },
    mounting: null,
    printables: [],
    source_url: "https://docs.example.com/drawing.pdf",
  },
});

const listing: PlatformListing = {
  platform: {
    id: "muse-esp32",
    name: "Muse Gadgets: ESP32 Device SDK",
    docs_url: "https://example.com/sdk-docs",
    tiers: [{ id: "full-ui", label: "Full UI", description: "Animated avatar." }],
  },
  board: {
    device_id: "example-full-device",
    support: "possible",
    tier: "full-ui",
    kind: "ui",
    build: "tools/board.sh example build",
    chip: "esp32s3",
    note: "Hold GO to send a voice note.",
    difficulty: { level: "blue", why: "Back up the firmware first." },
    flash: { warning: "Back up the original firmware before the first flash.", source: "https://example.com/flash" },
    features: {
      home_tunnel: false, images: "none", push_to_talk: "text", audio: "speaker-mic", touch: true,
      camera: false, air_sensors: false, ota: false, battery: null, round_display: true, display_in: 1.14,
    },
    parts: [],
    try_saying: [],
  },
};

const rows = (groups: SpecGroup[]) => groups.flatMap((group) => group.rows);
const row = (groups: SpecGroup[], id: string) => rows(groups).find((item) => item.id === id);

function expectNoEmptyRows(groups: SpecGroup[], label: string) {
  for (const group of groups) {
    expect(group.title.trim(), label).not.toBe("");
    expect(group.rows.length, `${label} ${group.id}`).toBeGreaterThan(0);
    for (const item of group.rows) {
      expect(item.label.trim(), `${label} ${item.id}`).not.toBe("");
      expect(item.value.trim(), `${label} ${item.id}`).not.toBe("");
      expect(item.value, `${label} ${item.id}`).not.toMatch(/undefined|null|NaN|\bunknown\b|^[-–—?]$|TBD|N\/A/i);
    }
  }
}

describe("device specification rows", () => {
  it("prints only the fields a sparse device has", () => {
    for (const locale of locales) {
      const groups = deviceSpecGroups(sparse, [], locale);
      expectNoEmptyRows(groups, locale);
      const ids = rows(groups).map((item) => item.id);
      expect(ids).toEqual(expect.arrayContaining(["category", "tags", "community", "checked", "hack-difficulty", "brick-risk", "risk-source"]));
      for (const missing of ["price", "setup", "chip", "display", "interfaces", "size", "weight", "usb", "case", "mounting"]) {
        expect(ids, missing).not.toContain(missing);
      }
      expect(groups.map((group) => group.id)).not.toContain("physical");
      expect(groups.map((group) => group.id)).not.toContain("hardware");
    }
  });

  it("never shows a number for an AI-inferred brick risk on a board that cannot be recovered", () => {
    const en = row(deviceSpecGroups(sparse, [], "en"), "brick-risk");
    expect(en?.value).toMatch(/research before flashing/i);
    expect(en?.value).not.toMatch(/\d/);
    expect(row(deviceSpecGroups(sparse, [], "en"), "risk-source")?.value).toMatch(/not verified/i);
    const ja = row(deviceSpecGroups(sparse, [], "ja"), "brick-risk");
    expect(ja?.value).not.toMatch(/\d/);
    expect(ja?.value).toMatch(japanese);
  });

  it("puts the unverified qualifier into the value of an AI-inferred brick risk", () => {
    const inferred = catalog.filter((device) => applyBrickRiskSafety(device).brick_risk_disclaimer !== null).map((device) => device.id);
    expect(inferred).toEqual(expect.arrayContaining([
      "lifx-a19-aiolifx", "bose-soundtouch-10-api", "sonos-play-1-soco", "logitech-harmony-hub-aioharmony",
    ]));
    for (const id of inferred) {
      const device = catalog.find((item) => item.id === id)!;
      const en = row(deviceReference(id, "en")!.specs, "brick-risk")!;
      // The wording of the shared safety rule, not a bare score.
      expect(en.value, id).toBe(applyBrickRiskSafety(device).brick_risk_label);
      expect(en.value, id).toBe(`${device.brick_risk}/5 (LLM-inferred, unverified)`);
      expect(en.hint, id).toBeUndefined();
      const ja = row(deviceReference(id, "ja")!.specs, "brick-risk")!;
      expect(ja.value, id).toBe(`${device.brick_risk}/5（LLM による推定、未検証）`);
      expect(ja.hint, id).toBeUndefined();
      expect(ja.valueLang, id).toBeUndefined();
      for (const locale of locales) {
        expect(JSON.stringify(deviceReference(id, locale)!.specs), `${locale} ${id}`).not.toMatch(/unbrickable|復旧不能になりにくく/);
      }
    }
    const lifx = row(deviceReference("lifx-a19-aiolifx", "en")!.specs, "brick-risk")!;
    expect(lifx.value).toBe("1/5 (LLM-inferred, unverified)");
    expect(row(deviceReference("lifx-a19-aiolifx", "ja")!.specs, "brick-risk")!.value).toBe("1/5（LLM による推定、未検証）");
    // A rating with a named basis keeps the plain score and the scale hint.
    const checked = row(deviceReference("pinetime", "en")!.specs, "brick-risk")!;
    expect(checked.value).toBe("3 / 5");
    expect(checked.hint).toMatch(/unbrickable/);
  });

  it("says a device has an enclosure, not that it ships in packaging", () => {
    const enclosed = { ...full, physical: { ...full.physical!, comes_in_case: true } };
    const en = row(deviceSpecGroups(enclosed, [], "en"), "case")!;
    expect(en.label).toBe("Enclosure");
    expect(en.value).toBe("Has its own enclosure");
    const ja = row(deviceSpecGroups(enclosed, [], "ja"), "case")!;
    expect(ja.label).toBe("筐体");
    expect(ja.value).toBe("筐体あり");
    expect(row(deviceSpecGroups(full, [], "ja"), "case")!.value).toBe("筐体なし（基板のみ）");
    for (const device of catalog) {
      for (const locale of locales) {
        expect(JSON.stringify(deviceReference(device.id, locale)!.specs), device.id).not.toMatch(/Ships in a case|ケース入り/);
      }
    }
  });

  it("builds rows from catalog and platform fields that are present", () => {
    const groups = deviceSpecGroups(full, [listing], "en");
    expectNoEmptyRows(groups, "full");
    expect(row(groups, "category")?.value).toBe("Display");
    expect(row(groups, "tags")?.value).toBe("Screen, Low power");
    expect(row(groups, "price")?.value).toBe("$15-20");
    expect(row(groups, "setup")?.value).toBe("1–3 hours");
    expect(row(groups, "chip")?.value).toBe("ESP32-S3");
    expect(row(groups, "display")?.value).toBe("1.14-inch, round");
    expect(row(groups, "interfaces")?.value).toBe("USB, Wi-Fi");
    expect(row(groups, "size")?.value).toMatch(/^25\.4 × 60\.1 mm/);
    expect(row(groups, "size")?.href).toBe("https://docs.example.com/drawing.pdf");
    expect(row(groups, "weight")?.value).toBe("20 g");
    expect(row(groups, "usb")?.value).toBe("2 × USB-C (bottom)");
    expect(row(groups, "case")?.value).toBe("Bare board");
    expect(row(groups, "brick-risk")?.value).toBe("4 / 5");
    expect(row(groups, "muse-esp32-support")?.value).toMatch(/not on the official list/i);
    expect(row(groups, "muse-esp32-works")?.value).toMatch(/Touchscreen/);
    // "camera: false" means the SDK build does not use one, not that the board lacks one.
    expect(JSON.stringify(groups)).not.toMatch(/no camera/i);
    expect(row(groups, "muse-esp32-difficulty")?.value).toMatch(/Intermediate/);
    expect(row(groups, "muse-esp32-flash-warning")?.value).toMatch(/Back up/);
  });

  it("labels the Japanese page in Japanese and marks English-only catalog text", () => {
    const groups = deviceSpecGroups(full, [listing], "ja");
    expectNoEmptyRows(groups, "ja");
    for (const group of groups) {
      expect(group.title, group.id).toMatch(japanese);
      for (const item of group.rows) {
        expect(item.label, item.id).toMatch(japanese);
        if (item.valueLang !== "en") expect(item.value, item.id).not.toMatch(/[A-Za-z]{3,} [a-z]{3,} [a-z]{2,}/);
      }
    }
    expect(row(groups, "tags")?.value).toBe("画面付き、低消費電力");
    expect(row(groups, "size-note")?.valueLang).toBe("en");
    expect(row(groups, "muse-esp32-flash-warning")?.valueLang).toBe("en");
    expect(row(groups, "muse-esp32-flash-warning")?.label).toContain("英語");
  });

  it("has an English and a Japanese label for every tag and platform tier in the data", () => {
    const tags = [...readFileSync("site/tags.md", "utf8").matchAll(/^-\s+`([a-z0-9-]+)`/gm)].map((match) => match[1]);
    expect(tags.length).toBeGreaterThan(20);
    for (const tag of tags) {
      expect(deviceTagLabel(tag, "en"), tag).toBeTruthy();
      expect(deviceTagLabel(tag, "ja"), tag).toMatch(japanese);
    }
    for (const platform of platforms) {
      for (const board of platform.boards) {
        const device = catalog.find((item) => item.id === board.device_id)!;
        const value = row(deviceSpecGroups(device, platformListingsFor(device.id), "ja"), `${platform.id}-tier`)?.value;
        expect(value, `${platform.id} ${board.tier}`).toMatch(japanese);
      }
    }
  });
});

describe("pages offered from a device page", () => {
  const hrefs = (id: string, locale: DeviceLocale = "en") => deviceRelatedLinks(id, locale).map((link) => link.href);

  it("links the build plan, Muse board page and 3D model only where they exist", () => {
    expect(hrefs("m5stack-cardputer-adv")).toEqual(["/build/m5stack-cardputer-adv", "/models/m5stack-cardputer-adv"]);
    expect(hrefs("raspberry-pi-zero-2w")).toEqual([
      "/build/raspberry-pi-zero-2w", "/muse/raspberry-pi-zero-2w", "/models/raspberry-pi-zero-2w",
    ]);
    expect(hrefs("pinetime")).toEqual(["/build/pinetime", "/models/pinetime"]);
    expect(hrefs("clockworkpi-picocalc")).not.toContain("/models/clockworkpi-picocalc");
  });

  it("links firmware playbooks and reverse-engineering examples recorded for the device", () => {
    expect(hrefs("tp-link-archer-c7-v5")).toEqual(expect.arrayContaining([
      "/build/tp-link-archer-c7-v5", "/firmware/openwrt-archer-c7-v5",
    ]));
    expect(deviceRelatedLinks("tp-link-archer-c7-v5", "en").some((link) => link.kind === "reverse-engineering")).toBe(true);
    expect(hrefs("apple-ipad-mini-4")).toContain("/reverse-engineering/ipad-mini-4-browser-dashboard");
    expect(hrefs("clockworkpi-picocalc").filter((href) => href.startsWith("/reverse-engineering/"))).toHaveLength(1);
  });

  it("uses Japanese routes and Japanese titles on the Japanese page", () => {
    const links = deviceRelatedLinks("tp-link-archer-c7-v5", "ja");
    for (const link of links) {
      expect(link.href).toMatch(/^\/ja\//);
      expect(link.kindLabel).toMatch(japanese);
      expect(link.title).toMatch(japanese);
      expect(link.description).toMatch(japanese);
    }
    expect(deviceRelatedLinks("m5stack-stopwatch", "ja").map((link) => link.href)).toContain("/ja/muse/stopwatch");
  });

  it("leaves build guides to the related-guides block and returns nothing for an unknown device", () => {
    for (const device of catalog) {
      for (const locale of locales) {
        for (const link of deviceRelatedLinks(device.id, locale)) expect(link.href).not.toMatch(/\/guides(\/|$)/);
      }
    }
    expect(deviceRelatedLinks("not-a-device", "en")).toEqual([]);
  });
});

describe("device structured data", () => {
  const graph = (data: Record<string, unknown>) => data["@graph"] as Record<string, any>[];
  const input = (locale: DeviceLocale) => {
    const reference = deviceReference("m5stack-cardputer-adv", locale)!;
    return {
      device: reference.device, locale, title: reference.title, description: reference.description,
      image: reference.image, related: reference.related,
    };
  };

  it("describes a reference page about a product Hackshop does not sell", () => {
    const data = deviceJsonLd(input("en"));
    const [page, entity, crumbs] = graph(data);
    expect(data["@context"]).toBe("https://schema.org");
    expect(page["@type"]).toBe("ItemPage");
    expect(page.url).toBe("https://www.hackshop.dev/devices/m5stack-cardputer-adv");
    expect(page.inLanguage).toBe("en");
    expect(page.lastReviewed).toBe("2026-10-05");
    expect(page.mainEntity).toEqual({ "@id": entity["@id"] });
    expect(page.primaryImageOfPage.url).toBe("https://www.hackshop.dev/renders/m5stack-cardputer-adv/hero.webp");
    expect(page.primaryImageOfPage.width).toBeGreaterThan(0);
    expect(page.relatedLink).toEqual([
      "https://www.hackshop.dev/build/m5stack-cardputer-adv",
      "https://www.hackshop.dev/models/m5stack-cardputer-adv",
    ]);
    expect(entity["@type"]).toBe("Thing");
    // Name and image only: no specification export and no reuse of the page's description.
    expect(entity).toEqual({
      "@type": "Thing",
      "@id": "https://www.hackshop.dev/devices/m5stack-cardputer-adv#device",
      name: "M5Stack Cardputer ADV",
      image: "https://www.hackshop.dev/renders/m5stack-cardputer-adv/hero.webp",
    });
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement.map((item: any) => item.item)).toEqual([
      "https://www.hackshop.dev", "https://www.hackshop.dev/devices", page.url,
    ]);
    const text = JSON.stringify(data);
    for (const banned of ["aggregateRating", "AggregateRating", '"review"', "Offer", "price", "Product", "$30", "additionalProperty", "PropertyValue"]) {
      expect(text, banned).not.toContain(banned);
    }
  });

  it("uses the Japanese URLs and names on the Japanese page", () => {
    const [page, entity, crumbs] = graph(deviceJsonLd(input("ja")));
    expect(page.url).toBe("https://www.hackshop.dev/ja/devices/m5stack-cardputer-adv");
    expect(page.inLanguage).toBe("ja");
    expect(crumbs.itemListElement.map((item: any) => item.item)).toEqual([
      "https://www.hackshop.dev/ja", "https://www.hackshop.dev/ja/devices", page.url,
    ]);
    expect(crumbs.itemListElement[1].name).toBe("機器カタログ");
    expect(Object.keys(entity).sort()).toEqual(["@id", "@type", "image", "name"]);
    expect(entity.name).toBe("M5Stack Cardputer ADV");
  });

  it("adds an aggregate rating only from a real review count and average", () => {
    const rated = graph(deviceJsonLd({ ...input("en"), reviews: { count: 3, average: 4.3333 } }))[1];
    expect(rated["@type"]).toBe("Product");
    expect(rated.aggregateRating).toEqual({
      "@type": "AggregateRating", ratingValue: 4.33, ratingCount: 3, bestRating: 5, worstRating: 1,
    });
    expect(JSON.stringify(rated)).not.toMatch(/Offer|"price"|"review"|additionalProperty|"description"/);

    for (const reviews of [undefined, null, { count: 0, average: null }, { count: 0, average: 5 }, { count: 2, average: null },
      { count: 2, average: Number.NaN }, { count: 1.5, average: 4 }, { count: 2, average: 6 }]) {
      const entity = graph(deviceJsonLd({ ...input("en"), reviews }))[1];
      expect(entity["@type"], JSON.stringify(reviews)).toBe("Thing");
      expect(entity.aggregateRating, JSON.stringify(reviews)).toBeUndefined();
    }
  });
});

describe("device meta descriptions", () => {
  it("states what the device is, its chip and what Hackshop has for it", () => {
    const en = deviceReference("m5stack-cardputer-adv", "en")!.description;
    expect(en).toContain("M5Stack Cardputer ADV");
    expect(en).toContain("ESP32-S3");
    expect(en).toMatch(/build plan/);
    expect(en.length).toBeLessThanOrEqual(DEVICE_DESCRIPTION_MAX);
    const ja = deviceReference("m5stack-cardputer-adv", "ja")!.description;
    expect(ja).toContain("M5Stack Cardputer ADV");
    expect(ja).toContain("ESP32-S3");
    expect(ja).toMatch(/製作計画/);
  });

  it("stays within the limit for a long name with every kind of related page", () => {
    const device = { ...full, name: "Philips Hue White and Color Ambiance A19 (Gen 1/2) Extended Edition" };
    const related = [
      { kind: "build" }, { kind: "muse" }, { kind: "model" }, { kind: "firmware" }, { kind: "firmware" },
      { kind: "reverse-engineering" }, { kind: "reverse-engineering" }, { kind: "reverse-engineering" },
    ] as Parameters<typeof deviceMetaDescription>[0]["related"];
    for (const locale of locales) {
      const text = deviceMetaDescription({ device, listings: [listing], related, hasRender: true }, locale);
      expect(text.length, text).toBeLessThanOrEqual(DEVICE_DESCRIPTION_MAX);
      expect(text).toContain(device.name);
      expect(text).not.toMatch(/undefined|null/);
    }
  });

  it("tells apart two catalog entries that share a product name", () => {
    const names = new Map<string, string[]>();
    for (const device of catalog) names.set(device.name, [...(names.get(device.name) ?? []), device.id]);
    const shared = [...names.values()].filter((ids) => ids.length > 1);
    for (const ids of shared) {
      for (const locale of locales) {
        const texts = ids.map((id) => deviceReference(id, locale)!.description);
        expect(new Set(texts).size, ids.join(" ")).toBe(ids.length);
      }
    }
    const text = deviceMetaDescription({ device: sparse, listings: [], related: [], hasRender: false, firmwareReference: "example/firmware" }, "en");
    expect(text).toContain("Firmware reference: example/firmware.");
  });

  it("keeps the part of a name that tells two catalog entries apart", () => {
    expect(deviceReference("amazon-echo-show-5-2nd-gen-techo5", "en")!.description).toContain("Amazon Echo Show 5 (2nd Generation, 2021)");
    for (const locale of locales) {
      for (const device of catalog) {
        expect(deviceReference(device.id, locale)!.description, `${locale} ${device.id}`).toContain(device.name);
      }
      for (const id of ["amazon-echo-show-5-2nd-gen-techo5", "amazon-echo-dot-2nd-gen-echocli"]) {
        const text = deviceReference(id, locale)!.description;
        const others = catalog.filter((device) => device.id !== id).map((device) => deviceReference(device.id, locale)!.description);
        // No other entry's description starts the way this one does up to the end of the name.
        const name = catalog.find((device) => device.id === id)!.name;
        expect(others.filter((other) => other.startsWith(text.slice(0, text.indexOf(name) + name.length))), `${locale} ${id}`).toEqual([]);
      }
    }
  });

  it("writes Japanese descriptions as complete sentences", () => {
    const complete = (text: string) => text.endsWith("。") && text.split("。").filter(Boolean).every((sentence) => /(です|ます)$/.test(sentence));
    for (const device of catalog) {
      const text = deviceReference(device.id, "ja")!.description;
      expect(complete(text), `${device.id}: ${text}`).toBe(true);
    }
    const related = [{ kind: "build" }, { kind: "firmware" }, { kind: "reverse-engineering" }] as Parameters<typeof deviceMetaDescription>[0]["related"];
    for (const name of ["Example", "Philips Hue White and Color Ambiance A19 (Gen 1/2) Extended Edition With A Longer Name Still"]) {
      for (const firmwareReference of [null, "example/firmware-project-with-a-long-name"]) {
        const text = deviceMetaDescription({ device: { ...full, name }, listings: [listing], related, hasRender: true, firmwareReference }, "ja");
        expect(complete(text), text).toBe(true);
        expect(text).toContain(name);
        expect(text.length, text).toBeLessThanOrEqual(DEVICE_DESCRIPTION_MAX);
      }
    }
  });

  it("leaves out a category noun that says nothing", () => {
    const generic = catalog.filter((device) => device.category === "other");
    expect(generic.map((device) => device.id)).toContain("irobot-roomba-980-dorita");
    for (const device of generic) {
      const en = deviceReference(device.id, "en")!.description;
      expect(en.replace(device.name, ""), en).not.toMatch(/\bdevice\b|\bhardware\b|: \./i);
      expect(en, en).toMatch(/Hackshop/);
      const ja = deviceReference(device.id, "ja")!.description;
      expect(ja.replace(device.name, ""), ja).not.toMatch(/その他|機器です/);
    }
    expect(deviceReference("irobot-roomba-980-dorita", "en")!.description).toMatch(/^iRobot Roomba 980: specs/);
    // A chip the data names is still stated, without a made-up noun.
    const text = deviceMetaDescription({ device: { ...full, category: "other" }, listings: [listing], related: [{ kind: "build" }], hasRender: false }, "en");
    expect(text).toContain("ESP32-S3");
    expect(text.replace(full.name, "")).not.toMatch(/\bdevice\b/i);
  });

  it("does not mention pages or a chip the device does not have", () => {
    const text = deviceMetaDescription({ device: sparse, listings: [], related: [], hasRender: false }, "en");
    expect(text).toContain("Example Sparse Device");
    expect(text).not.toMatch(/ESP32|render|Muse|firmware|\$/);
  });
});

describe("every device page in both languages", () => {
  const museDevices = new Set([...getMusePageData().esp32.boards, ...getMusePageData().linux.officialBoards,
    ...getMusePageData().linux.possibleBoards].map((item) => item.device.id));
  const routeFile = (locale: DeviceLocale, path: string) =>
    existsSync(resolve("site/app", locale === "ja" ? "ja" : "(en)", path, "page.tsx"));

  function routeExists(href: string, locale: DeviceLocale): boolean {
    const path = href.split("#")[0];
    if (locale === "ja" ? !path.startsWith("/ja/") : path.startsWith("/ja")) return false;
    if (!languagePaths(path)) return false;
    const [section, slug, ...rest] = path.replace(/^\/ja(?=\/)/, "").split("/").filter(Boolean);
    if (rest.length > 0) return false;
    if (!slug) return ["devices", "gallery"].includes(section) && routeFile(locale, section);
    if (section === "build") return allBuildDeviceIds().includes(slug) && routeFile(locale, "build/[deviceId]");
    if (section === "models") return EXPLODED_MODELS.some((model) => model.deviceId === slug) && routeFile(locale, "models/[deviceId]");
    if (section === "firmware") return allFirmwareSlugs().includes(slug) && routeFile(locale, "firmware/[slug]");
    if (section === "reverse-engineering") {
      return allReverseEngineeringSlugs().includes(slug) && routeFile(locale, "reverse-engineering/[slug]");
    }
    if (section === "muse") {
      const device = deviceIdForSlug(slug);
      if (!allBoardSlugs().includes(slug) || !device || !museDevices.has(device)) return false;
      return routeFile(locale, "muse/[slug]") || routeFile(locale, `muse/${slug}`);
    }
    return false;
  }

  it("checks the route helper against a page that does not exist", () => {
    expect(routeExists("/build/m5stack-cardputer-adv", "en")).toBe(true);
    expect(routeExists("/ja/build/m5stack-cardputer-adv", "ja")).toBe(true);
    expect(routeExists("/muse/cardputer-adv", "en")).toBe(false);
    expect(routeExists("/models/m5stack-cardputer-adv", "en")).toBe(true);
    expect(routeExists("/ja/models/m5stack-cardputer-adv", "ja")).toBe(true);
    expect(routeExists("/models/not-a-model", "en")).toBe(false);
    expect(routeExists("/firmware/not-a-playbook", "en")).toBe(false);
    expect(routeExists("/build/m5stack-cardputer-adv", "ja")).toBe(false);
  });

  it("builds honest page data for all devices", () => {
    expect(catalog.length).toBeGreaterThan(100);
    const counts: Record<string, number> = {
      devices: catalog.length, specs: 0, platformSpecs: 0, physicalSpecs: 0, price: 0, image: 0, caption: 0,
      modelPage: 0, reviews: 0, build: 0, muse: 0, model: 0, firmware: 0, "reverse-engineering": 0,
      firmwareLinks: 0, reverseEngineeringLinks: 0,
    };
    const descriptions = new Map<string, string>();

    for (const device of catalog) {
      for (const locale of locales) {
        const label = `${locale} ${device.id}`;
        const reference = deviceReference(device.id, locale);
        expect(reference, label).not.toBeNull();
        if (!reference) continue;
        const base = locale === "ja" ? "/ja" : "";

        // Specifications
        expectNoEmptyRows(reference.specs, label);
        const ids = rows(reference.specs).map((item) => item.id);
        expect(new Set(ids).size, label).toBe(ids.length);
        expect(ids.includes("price"), label).toBe(
          device.est_used_price_usd_min !== undefined || device.est_used_price_usd_max !== undefined,
        );
        expect(reference.specs.some((group) => group.id === "physical"), label).toBe(Boolean(device.physical));
        expect(ids.includes("chip"), label).toBe(platformListingsFor(device.id).some((item) => item.board.chip));
        if (locale === "ja") {
          for (const group of reference.specs) {
            expect(group.title, label).toMatch(japanese);
            for (const item of group.rows) {
              expect(item.label, `${label} ${item.id}`).toMatch(japanese);
              if (item.valueLang !== "en") {
                expect(item.value, `${label} ${item.id}`).not.toMatch(/[A-Za-z]{3,} [a-z]{3,} [a-z]{2,}/);
              }
            }
          }
        } else {
          expect(rows(reference.specs).every((item) => item.valueLang === undefined), label).toBe(true);
        }

        // Sources
        for (const source of reference.sources) {
          expect(source.url, label).toMatch(/^https?:\/\//);
          expect(source.label.trim(), label).not.toBe("");
          expect(source.kindLabel.trim(), label).not.toBe("");
        }
        expect(new Set(reference.sources.map((source) => source.url)).size, label).toBe(reference.sources.length);
        // Same kind and same link text for two different URLs would be indistinguishable.
        expect(new Set(reference.sources.map((source) => `${source.kind} ${source.label}`)).size, label).toBe(reference.sources.length);
        for (const url of device.firmware_links) expect(reference.sources.map((source) => source.url), label).toContain(url);

        // Image
        if (reference.image) {
          expect(existsSync(resolve("site/public", "." + reference.image.src)), label).toBe(true);
          expect(reference.image.width, label).toBeGreaterThan(0);
          expect(reference.image.height, label).toBeGreaterThan(0);
          expect(reference.image.alt, label).toContain(device.name);
          if (locale === "ja") expect(reference.image.alt, label).toMatch(japanese);
        }
        if (reference.modelHref) expect(routeExists(reference.modelHref, locale), label).toBe(true);
        expect(routeExists(reference.galleryHref, locale), label).toBe(true);

        // Internal links
        expect(reference.related[0]?.href, label).toBe(`${base}/build/${device.id}`);
        expect(new Set(reference.related.map((link) => link.href)).size, label).toBe(reference.related.length);
        for (const link of reference.related) {
          expect(routeExists(link.href, locale), `${label} ${link.href}`).toBe(true);
          expect(link.title.trim(), label).not.toBe("");
          expect(link.description.trim(), label).not.toBe("");
        }

        // Structured data
        const text = JSON.stringify(reference.jsonLd);
        const parsed = JSON.parse(text) as { "@graph": Record<string, any>[] };
        expect(parsed["@graph"].map((node) => node["@type"]), label).toEqual(["ItemPage", "Thing", "BreadcrumbList"]);
        expect(text, label).not.toMatch(/aggregateRating|AggregateRating|"review"|"Review"|Offer|"price|"Product"|undefined/);
        expect(parsed["@graph"][0].url, label).toBe(`https://www.hackshop.dev${base}/devices/${device.id}`);
        expect(Object.keys(parsed["@graph"][1]).sort(), label).toEqual(
          reference.image ? ["@id", "@type", "image", "name"] : ["@id", "@type", "name"],
        );
        // No specification export: a risk or difficulty score must never leave the page as a bare fact.
        expect(text, label).not.toMatch(/additionalProperty|PropertyValue|\$\d/);
        expect(text, label).not.toMatch(/\d\s*\/\s*5(?!\d)|brick risk|hack difficulty|文鎮化|難易度|LLM|unverified|未検証/i);
        for (const url of parsed["@graph"][0].relatedLink ?? []) {
          expect(routeExists(url.replace("https://www.hackshop.dev", ""), locale), `${label} ${url}`).toBe(true);
        }

        // Metadata
        expect(reference.description.length, `${label}: ${reference.description}`).toBeLessThanOrEqual(DEVICE_DESCRIPTION_MAX);
        expect(reference.description.length, label).toBeGreaterThan(40);
        expect(reference.description, label).toContain(device.name);
        expect(reference.description, label).not.toMatch(/undefined|null|\s{2,}/);
        if (locale === "ja") expect(reference.description, label).toMatch(japanese);
        expect(reference.title, label).toBe(deviceTitle(device, locale));
        expect(descriptions.has(reference.description), `${label} repeats ${descriptions.get(reference.description)}`).toBe(false);
        descriptions.set(reference.description, label);

        if (locale === "en") {
          counts.specs += reference.specs.length > 0 ? 1 : 0;
          counts.platformSpecs += platformListingsFor(device.id).length > 0 ? 1 : 0;
          counts.physicalSpecs += device.physical ? 1 : 0;
          counts.price += ids.includes("price") ? 1 : 0;
          counts.image += reference.image ? 1 : 0;
          counts.caption += reference.image?.caption ? 1 : 0;
          counts.modelPage += reference.modelHref ? 1 : 0;
          counts.reviews += text.includes("aggregateRating") ? 1 : 0;
          for (const kind of ["build", "muse", "model", "firmware", "reverse-engineering"] as const) {
            counts[kind] += reference.related.some((link) => link.kind === kind) ? 1 : 0;
          }
          counts.firmwareLinks += reference.related.filter((link) => link.kind === "firmware").length;
          counts.reverseEngineeringLinks += reference.related.filter((link) => link.kind === "reverse-engineering").length;
        }
      }
    }

    console.info("device reference coverage", JSON.stringify(counts));
    expect(counts.specs).toBe(catalog.length);
    expect(counts.build).toBe(catalog.length);
    expect(counts.image).toBeGreaterThan(100);
    expect(counts.reviews).toBe(0);
    expect(counts.muse).toBeGreaterThan(0);
    expect(counts.model).toBe(counts.modelPage);
    expect(counts.firmware).toBeGreaterThan(0);
    expect(counts["reverse-engineering"]).toBeGreaterThan(0);
    expect(deviceReference("not-a-device", "en")).toBeNull();
  });

  it("renders static sections whose links, image and labels match the page data", () => {
    for (const device of catalog) {
      for (const locale of locales) {
        const label = `${locale} ${device.id}`;
        const reference = deviceReference(device.id, locale)!;
        const html = renderToStaticMarkup(createElement("div", null,
          createElement(DeviceJsonLd, { reference }),
          createElement(DeviceFigure, { reference, locale }),
          createElement(DeviceSpecs, { reference, locale }),
          createElement(DeviceRelated, { reference, locale }),
        ));
        // React also emits a preload <link> for the priority image; only anchors are navigation.
        const internal = [...html.matchAll(/<a [^>]*href="(\/[^"]*)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
        expect(internal.length, label).toBeGreaterThan(1);
        for (const href of internal) expect(routeExists(href, locale), `${label} ${href}`).toBe(true);
        expect(html, label).not.toMatch(/href="(?:\/ja)?\/guides/);
        expect(html, label).not.toMatch(/<dd[^>]*>\s*<\/dd>|<dt[^>]*>\s*<\/dt>|<li[^>]*>\s*<\/li>|<dl[^>]*>\s*<\/dl>/);
        expect(html, label).not.toMatch(/undefined|\[object Object\]/);

        // The image is not a second link to the gallery: one text link goes there.
        expect(html, label).not.toMatch(/<a [^>]*>\s*<img/);
        expect(internal.filter((href) => href === reference.galleryHref).length, label).toBe(reference.image ? 1 : 0);
        const images = [...html.matchAll(/<img [^>]*>/g)].map((match) => match[0]);
        expect(images.length, label).toBe(reference.image ? 1 : 0);
        for (const image of images) {
          expect(image, label).toMatch(/ width="\d+"/);
          expect(image, label).toMatch(/ height="\d+"/);
          expect(image, label).toMatch(/ alt="[^"]{8,}"/);
          expect(image.replace(/&amp;/g, "&").replace(/&quot;/g, '"'), label).toContain(`alt="${reference.image!.alt}"`);
          expect(image, label).toMatch(/fetchpriority="high"/i);
        }

        const script = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
        expect(script, label).toBeTruthy();
        expect(JSON.parse(script!), label).toEqual(JSON.parse(JSON.stringify(reference.jsonLd)));
        expect(script, label).not.toContain("</");

        if (locale === "ja") {
          const visible = html.replace(/<script.*?<\/script>/s, "");
          for (const heading of [...visible.matchAll(/<(h2|h3|dt)[^>]*>(.*?)<\/\1>/g)].map((match) => match[2])) {
            expect(heading, `${label} ${heading}`).toMatch(japanese);
          }
          for (const item of rows(reference.specs).filter((entry) => entry.valueLang === "en")) {
            expect(visible, `${label} ${item.id}`).toContain('lang="en"');
          }
        }
      }
    }
  });

  it("renders the whole device page for a rich and a sparse device in both languages", () => {
    const text = (html: string) => html.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
    for (const id of ["raspberry-pi-zero-2w", "amazon-echo-show-5-2nd-gen-techo5"]) {
      for (const locale of locales) {
        const label = `${locale} ${id}`;
        const reference = deviceReference(id, locale)!;
        const html = text(renderToStaticMarkup(createElement(DeviceDetail, { id, locale })));
        const at = (needle: string | RegExp) => (typeof needle === "string" ? html.indexOf(needle) : html.search(needle));
        const count = (needle: string) => html.split(needle).length - 1;

        // Header: facts line, one h1 with the catalog name, the render as a plain image.
        expect(html, label).toContain(`>${reference.facts.join(" · ")}</p>`);
        expect(at(`>${reference.facts.join(" · ")}</p>`), label).toBeLessThan(at("<h1"));
        expect(count("<h1"), label).toBe(1);
        expect(html, label).toMatch(new RegExp(`<h1[^>]*>${reference.device.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</h1>`));
        expect(html, label).toContain(`alt="${reference.image!.alt}"`);
        expect(html, label).not.toMatch(/<a [^>]*>\s*<img[^>]*alt="[^"]*(3D render|3Dレンダリング)/);
        expect(count('type="application/ld+json"'), label).toBeGreaterThan(0);

        // Specifications: every row of the page data is on the page.
        expect(count('id="specs"'), label).toBe(1);
        const specs = html.slice(at('<section id="specs"'), at('<section id="on-hackshop"'));
        for (const group of reference.specs) {
          expect(specs, `${label} ${group.id}`).toContain(`<h3>${group.title}</h3>`);
          for (const item of group.rows) {
            expect(specs, `${label} ${item.id}`).toContain(`<dt>${item.label}</dt>`);
            expect(specs, `${label} ${item.id}`).toContain(`>${item.value}</span>`);
          }
        }
        for (const source of reference.sources) expect(specs, `${label} ${source.url}`).toContain(`href="${source.url}"`);

        // Related pages: every link of the page data, and none to the build guides.
        expect(count('id="on-hackshop"'), label).toBe(1);
        const related = html.slice(at('<section id="on-hackshop"'), at("<details"));
        // Library examples sit in the "how it has been used" section instead (test/device-uses.test.tsx).
        for (const link of reference.related) {
          if (link.kind === "reverse-engineering") {
            expect(related, `${label} ${link.href}`).not.toContain(`href="${link.href}"`);
            expect(html.slice(at('<section id="uses"'), at('<section id="specs"')), `${label} ${link.href}`).toContain(`href="${link.href}"`);
          } else expect(related, `${label} ${link.href}`).toContain(`href="${link.href}"`);
        }
        expect(related, label).not.toMatch(/href="(?:\/ja)?\/guides/);

        // Catalog notes: open on the English page, collapsed and marked as English on the Japanese page.
        expect(count("<details"), label).toBe(1);
        const details = html.match(/<details[^>]*>/)![0];
        if (locale === "en") expect(details, label).toMatch(/\sopen(=""|[\s>])/);
        else expect(details, label).not.toMatch(/\sopen/);
        const notes = html.slice(at("<details"), at("</details>"));
        expect(notes, label).toContain(`<p lang="en">${reference.device.notes}</p>`);
        if (locale === "ja") expect(notes, label).toContain("（英語）");

        // Order: specs, related pages, catalog notes, build guides, owner reviews.
        // The build-guides block only appears when a guide actually uses this device.
        const guides = at('aria-labelledby="related-build-guides"');
        const reviews = at('id="reviews"');
        const usedByGuide = relatedGuides({ device: id }).match !== "fallback";
        if (usedByGuide) expect(guides, label).toBeGreaterThan(-1);
        else expect(guides, label).toBe(-1);
        expect(reviews, label).toBeGreaterThan(-1);
        const order = [at("<h1"), at('id="specs"'), at('id="on-hackshop"'), at("<details"), at("</details>"), ...(usedByGuide ? [guides] : []), reviews];
        expect(order, label).toEqual([...order].sort((a, b) => a - b));
        expect(order.every((index) => index > -1), label).toBe(true);

        if (locale === "ja") {
          const main = html.slice(at("<h1"), reviews).replace(/<script.*?<\/script>/gs, "");
          for (const heading of [...main.matchAll(/<(h2|dt)[^>]*>(.*?)<\/\1>/g)].map((match) => match[2])) {
            expect(heading, `${label} ${heading}`).toMatch(japanese);
          }
        }
      }
    }
  });

  it("keeps the build-guides block between the catalog notes and the owner reviews", () => {
    const source = readFileSync("site/components/device-feedback/DevicePages.tsx", "utf8");
    expect(source).toContain('import { RelatedGuides } from "../robot-guides/RelatedGuides";');
    const guides = source.indexOf('<RelatedGuides locale={locale} from="device" device={id} matchedOnly />');
    expect(guides).toBeGreaterThan(-1);
    expect(guides).toBeGreaterThan(source.indexOf("device.notes"));
    expect(source.indexOf("<DeviceReviews id={id} locale={locale} />")).toBeGreaterThan(guides);
    expect(source).not.toMatch(/^"use client"/);
  });
});
