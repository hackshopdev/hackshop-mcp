import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { RelatedGuides } from "../site/components/robot-guides/RelatedGuides";
import { getEditorialPost } from "../site/lib/editorial";
import { languagePaths } from "../site/lib/japanese/paths";
import { featured, guidePath, guides, indexPath } from "../site/lib/robot-guides";
import { guideHardware, guideLinkMatch, relatedGuides, type GuideContext } from "../site/lib/robot-guides/related";

const catalog: { id: string }[] = JSON.parse(readFileSync("site/catalog.json", "utf8"));
const platforms: { boards: { device_id: string; chip?: string }[] }[] = JSON.parse(
  readFileSync("site/platforms.json", "utf8"),
);
const chipOf = (id: string) => platforms.flatMap((p) => p.boards).find((b) => b.device_id === id)?.chip;
const device = (id: string): GuideContext => ({ device: id, chip: chipOf(id) });
const slugs = (context?: GuideContext, limit?: number) => relatedGuides(context, limit).guides.map((g) => g.slug);
const article = (slug: string) => {
  const post = getEditorialPost(slug);
  if (!post) throw new Error("missing article " + slug);
  return { article: post };
};
const fallback = featured.slice(0, 2).map((g) => g.slug);

describe("build guides offered on other pages", () => {
  it("records real hardware for every guide", () => {
    expect(guideHardware.map((h) => h.slug).sort()).toEqual(guides.map((g) => g.slug).sort());
    for (const h of guideHardware) {
      for (const id of h.devices) {
        expect(catalog.some((d) => d.id === id), id).toBe(true);
        if (h.family === "esp32") expect(chipOf(id)).toMatch(/^esp32/);
        if (h.family === "raspberry-pi") expect(id).toMatch(/^raspberry-pi-/);
      }
    }
  });

  it("offers the guide built on the page's own board first", () => {
    expect(relatedGuides(device("seeed-respeaker-lite-xiao-esp32s3"))).toMatchObject({ match: "esp32", matched: true });
    expect(slugs(device("seeed-respeaker-lite-xiao-esp32s3"))).toEqual(["voice-assistant", "plant-caretaker"]);
    expect(slugs(device("m5stack-cores3"))).toEqual(["plant-caretaker", "voice-assistant"]);
    expect(relatedGuides(device("m5stack-cores3"), 1)).toMatchObject({ match: "device", matched: true });
    expect(slugs(device("m5stack-cores3"), 1)).toEqual(["plant-caretaker"]);
    expect(relatedGuides(device("raspberry-pi-4b"))).toMatchObject({ match: "device", matched: true });
    expect(slugs(device("raspberry-pi-4b"))).toEqual(["tracking-camera", "3d-scanner"]);
    expect(relatedGuides(device("google-pixel-3a"))).toMatchObject({ match: "device", matched: true });
    expect(slugs(device("google-pixel-3a"))).toEqual(["camera-rover"]);
  });

  it("offers the board family's guides for other ESP32 and Raspberry Pi boards", () => {
    for (const id of ["m5stack-sticks3", "seeed-sensecap-watcher", "espressif-esp32-c6-devkitc-1", "esp32-devkit-c"]) {
      expect(relatedGuides(device(id)), id).toMatchObject({ match: "esp32", matched: true });
      expect(slugs(device(id)), id).toEqual(["voice-assistant", "plant-caretaker"]);
    }
    for (const id of ["raspberry-pi-5", "raspberry-pi-zero-2w"]) {
      expect(relatedGuides(device(id)), id).toMatchObject({ match: "raspberry-pi", matched: true });
      expect(slugs(device(id)), id).toEqual(["tracking-camera", "3d-scanner"]);
    }
    expect(relatedGuides({ family: "esp32" })).toMatchObject({ match: "esp32", matched: true });
    expect(slugs({ family: "esp32" })).toEqual(["voice-assistant", "plant-caretaker"]);
  });

  it("matches articles on their subject", () => {
    expect(relatedGuides(article("muse-on-a-raspberry-pi"))).toMatchObject({ match: "raspberry-pi", matched: true });
    expect(slugs(article("muse-on-a-raspberry-pi"))).toEqual(["tracking-camera", "3d-scanner"]);
    expect(relatedGuides(article("best-muse-gadget-setups")).match).toBe("esp32-raspberry-pi");
    expect(slugs(article("best-muse-gadget-setups"))).toEqual(["voice-assistant", "tracking-camera"]);
    expect(slugs(article("first-hardware-project-for-beginners"))).toEqual(["voice-assistant", "plant-caretaker"]);
    expect(relatedGuides(article("get-something-3d-printed-without-a-printer"))).toMatchObject({
      match: "print-files",
      matched: true,
    });
    expect(slugs(article("get-something-3d-printed-without-a-printer"))).toEqual(fallback);
  });

  it("falls back to the first featured guides and says so", () => {
    for (const context of [
      undefined,
      {},
      device("tp-link-tl-wr841n"),
      device("dell-wyse-5070"),
      article("used-hardware-hackability-checklist"),
    ]) {
      expect(relatedGuides(context)).toMatchObject({ match: "fallback", matched: false });
      expect(slugs(context)).toEqual(fallback);
    }
  });

  it("never offers the excluded guide", () => {
    for (const g of guides) {
      const contexts: GuideContext[] = [{}, { family: "esp32" }, device("raspberry-pi-4b"), device("google-pixel-3a")];
      for (const context of contexts) {
        expect(slugs({ ...context, exclude: g.slug }, 6)).not.toContain(g.slug);
      }
    }
    expect(slugs({ exclude: featured[0].slug })).toEqual(featured.slice(1, 3).map((g) => g.slug));
    expect(relatedGuides({ ...device("google-pixel-3a"), exclude: "camera-rover" }).matched).toBe(false);
    expect(slugs({ family: "esp32", exclude: "voice-assistant" })).toEqual(["plant-caretaker"]);
  });

  it("respects the limit and returns the same order every time", () => {
    expect(slugs(device("raspberry-pi-5"))).toHaveLength(2);
    expect(slugs(device("raspberry-pi-5"), 1)).toEqual(["tracking-camera"]);
    expect(slugs({ family: "esp32" }, 6)).toEqual(["voice-assistant", "plant-caretaker"]);
    expect(slugs({}, 3)).toEqual(featured.slice(0, 3).map((g) => g.slug));
    expect(slugs({}, 6)).toHaveLength(featured.length);
    expect(slugs({}, 0)).toEqual([]);
    expect(slugs(article("best-muse-gadget-setups"), 4)).toEqual([
      "voice-assistant",
      "tracking-camera",
      "plant-caretaker",
      "3d-scanner",
    ]);
    expect(relatedGuides(device("m5stack-cores3"))).toEqual(relatedGuides(device("m5stack-cores3")));
  });

  it("reports a topic match apart from a hardware match", () => {
    expect(guideLinkMatch(relatedGuides(device("raspberry-pi-4b")).match)).toBe("hardware");
    expect(guideLinkMatch(relatedGuides({ family: "esp32" }).match)).toBe("hardware");
    expect(guideLinkMatch(relatedGuides(article("best-muse-gadget-setups")).match)).toBe("hardware");
    expect(guideLinkMatch(relatedGuides(article("should-you-buy-a-3d-printer")).match)).toBe("topic");
    expect(guideLinkMatch(relatedGuides({}).match)).toBe("fallback");
  });

  it("links to real pages in both languages", () => {
    for (const context of [{}, { family: "esp32" as const }, device("raspberry-pi-4b"), device("google-pixel-3a")]) {
      for (const g of relatedGuides(context).guides) {
        expect(languagePaths(guidePath(g, "en"))).toEqual({ en: guidePath(g, "en"), ja: guidePath(g, "ja") });
        expect(languagePaths(guidePath(g, "ja"))).toEqual({ en: guidePath(g, "en"), ja: guidePath(g, "ja") });
      }
    }
    expect(languagePaths(indexPath("ja"))).toEqual({ en: indexPath("en"), ja: "/ja/guides" });
  });
});

describe("build guide block", () => {
  const render = (props: Parameters<typeof RelatedGuides>[0]) => renderToStaticMarkup(createElement(RelatedGuides, props));

  it("renders crawlable links, sized lazy images and the prototype caveat", () => {
    const html = render({ locale: "en", from: "muse", device: "raspberry-pi-5" });
    expect(html).toContain("Build guides that use a Raspberry Pi");
    expect(html).toContain('href="/guides/tracking-camera"');
    expect(html).toContain('href="/guides/3d-scanner"');
    expect(html).toContain('href="/guides"');
    expect(html.match(/<img /g)).toHaveLength(2);
    expect(html.match(/loading="lazy"/g)).toHaveLength(2);
    expect(html.match(/width="640" height="360"/g)).toHaveLength(2);
    expect(html).not.toContain('src="/robot-guides/tracking-camera/poster.jpg"');
    expect(html.match(/Digital prototype/g)).toHaveLength(2);
  });

  it("names the hardware in Japanese only when the guides were picked for it", () => {
    const matched = render({ locale: "ja", from: "resource", ...article("muse-on-a-raspberry-pi") });
    expect(matched).toContain("Raspberry Piを使う製作ガイド");
    expect(matched).toContain('href="/ja/guides/tracking-camera"');
    expect(matched).toContain('href="/ja/guides"');
    expect(matched.match(/実機未検証/g)).toHaveLength(2);
    const tool = render({ locale: "ja", from: "tool", family: "esp32" });
    expect(tool).toContain("ESP32ボードを使う製作ガイド");
    expect(tool).toContain('href="/ja/guides/voice-assistant"');
  });

  it("uses a neutral heading for the fallback", () => {
    for (const [locale, heading] of [
      ["en", "Interactive build guides"],
      ["ja", "3D製作ガイド"],
    ] as const) {
      const html = render({ locale, from: "firmware" });
      expect(html).toContain(">" + heading + "</h2>");
      expect(html).not.toMatch(/that use|を使う製作ガイド|for ESP32|3D print files/);
      expect(html).toContain('href="' + guidePath(featured[0], locale) + '"');
    }
  });

  it("shows nothing on a device page when no guide uses that device", () => {
    const html = render({ locale: "en", from: "device", device: "apple-ipad-mini-4", matchedOnly: true });
    expect(html).toBe("");
    const matched = render({ locale: "en", from: "device", device: "m5stack-stopwatch", matchedOnly: true });
    expect(matched).toContain("Build guides that use an ESP32 board");
    expect(readFileSync("site/components/device-feedback/DevicePages.tsx", "utf8")).toMatch(/<RelatedGuides[^>]*matchedOnly/);
  });

  it("stays off the guide pages", () => {
    for (const file of [
      "site/app/(en)/guides/page.tsx",
      "site/app/(en)/guides/[slug]/page.tsx",
      "site/app/ja/guides/page.tsx",
      "site/app/ja/guides/[slug]/page.tsx",
      "site/components/robot-guides/Guides.tsx",
    ]) {
      expect(readFileSync(file, "utf8"), file).not.toContain("RelatedGuides");
    }
  });
});
