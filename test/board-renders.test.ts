import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExplodedViewerLazy } from "../site/components/exploded/ExplodedViewerLazy";
import { ModelFallback } from "../site/components/exploded/ModelFallback";
import { SeeInside } from "../site/components/exploded/SeeInside";
import { BoardSeeInside } from "../site/components/renders/BoardSeeInside";
import { RenderHero } from "../site/components/renders/RenderHero";
import { getBoardModel } from "../site/lib/models/boards";
import { pageMetadata } from "../site/lib/page-metadata";
import { getBoardRender, imageSize, renderAlt, resetRenderCache } from "../site/lib/renders";

/** Minimal VP8X WebP header with the given canvas size. */
function webp(width: number, height: number): Buffer {
  const buf = Buffer.alloc(30);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(22, 4);
  buf.write("WEBP", 8, "ascii");
  buf.write("VP8X", 12, "ascii");
  buf.writeUInt32LE(10, 16);
  buf.writeUIntLE(width - 1, 24, 3);
  buf.writeUIntLE(height - 1, 27, 3);
  return buf;
}

const BOARD = "waveshare-esp32-s3-touch-amoled-1-75c";
const PLAIN = "m5stack-sticks3";

let root: string;

function put(rel: string, data: Buffer | string): void {
  const path = join(root, rel);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, data);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "renders-"));
  mkdirSync(join(root, "app"));
  vi.spyOn(process, "cwd").mockReturnValue(root);
  resetRenderCache();
});

afterEach(() => {
  vi.restoreAllMocks();
  resetRenderCache();
  rmSync(root, { recursive: true, force: true });
});

describe("getBoardRender", () => {
  it("detects renders on disk without a manifest and reads real dimensions", () => {
    put(`public/renders/${BOARD}/hero.webp`, webp(1600, 1200));
    put(`public/renders/${BOARD}/poster.webp`, webp(960, 720));
    put(`public/renders/${BOARD}/turntable.mp4`, "x");
    const render = getBoardRender(BOARD);
    expect(render?.hero).toEqual({ src: `/renders/${BOARD}/hero.webp`, width: 1600, height: 1200 });
    expect(render?.poster).toEqual({ src: `/renders/${BOARD}/poster.webp`, width: 960, height: 720 });
    expect(render?.video).toEqual({ mp4: `/renders/${BOARD}/turntable.mp4`, webm: null });
    expect(render?.rasterPath).toBeNull();
  });

  it("returns null for boards without a hero, unsafe ids and corrupt files", () => {
    put(`public/renders/${PLAIN}/poster.webp`, webp(960, 720));
    put(`public/renders/broken-board/hero.webp`, "not a webp");
    expect(getBoardRender(PLAIN)).toBeNull();
    expect(getBoardRender("broken-board")).toBeNull();
    expect(getBoardRender("../etc")).toBeNull();
    expect(getBoardRender("nope")).toBeNull();
  });

  it("follows the manifest, tolerating file paths in several shapes, and ignores missing files", () => {
    put(`public/renders/${BOARD}/studio-hero.webp`, webp(1600, 1200));
    put(`public/renders/${BOARD}/poster.webp`, webp(800, 600));
    put(
      "public/renders/manifest.json",
      JSON.stringify({
        boards: {
          [BOARD]: {
            alt: "Round AMOLED puck on a grey stand",
            files: {
              hero: { path: `site/public/renders/${BOARD}/studio-hero.webp`, width: 1600, height: 1200 },
              poster: "poster.webp",
              webm: `/renders/${BOARD}/turntable.webm`,
            },
            width: 1600,
            height: 1200,
          },
        },
      }),
    );
    const render = getBoardRender(BOARD);
    expect(render?.hero.src).toBe(`/renders/${BOARD}/studio-hero.webp`);
    expect(render?.poster).toEqual({ src: `/renders/${BOARD}/poster.webp`, width: 800, height: 600 });
    expect(render?.video.webm).toBeNull();
    expect(renderAlt("Board", render)).toBe("Round AMOLED puck on a grey stand");
    expect(renderAlt("Board", null)).toBe("Studio render of the Board");
  });

  it("survives an unreadable manifest", () => {
    put("public/renders/manifest.json", "{ not json");
    put(`public/renders/${BOARD}/hero.webp`, webp(1600, 1200));
    expect(getBoardRender(BOARD)?.hero.width).toBe(1600);
  });

  it("reads PNG sizes", () => {
    const png = Buffer.alloc(24);
    png.writeUInt32BE(0x89504e47, 0);
    png.writeUInt32BE(1600, 16);
    png.writeUInt32BE(1200, 20);
    put("x.png", png);
    expect(imageSize(join(root, "x.png"))).toEqual({ width: 1600, height: 1200 });
  });
});

describe("pageMetadata share image", () => {
  it("uses the localized card for an exact device on each surface", () => {
    for (const path of ["/ja/muse/stopwatch", "/ja/devices/m5stack-stopwatch", "/ja/models/m5stack-stopwatch"]) {
      const meta = pageMetadata("StopWatch のガイド", "製作手順", path);
      const image = { url: "/social/ja/m5stack-stopwatch.jpg", width: 1200, height: 630 };
      expect(meta.openGraph).toMatchObject({ locale: "ja_JP", siteName: "Hackshop", images: [image] });
      expect(meta.twitter).toMatchObject({ site: "@hackshopdev", images: [image] });
    }
  });

  it("uses distinct cards for published field guides and a library cover for new entries", () => {
    const known = "/resources/pf1007l-linux-dashboard";
    expect(pageMetadata("Calendar", "Field guide", known).openGraph?.images).toMatchObject([{ url: "/social/en" + known + ".jpg" }]);
    expect(pageMetadata("New project", "Field guide", "/ja/resources/future").openGraph?.images).toMatchObject([{ url: "/social/ja/resources.jpg" }]);
    expect(pageMetadata("Home", "Field guide", "/").openGraph?.images).toMatchObject([{ url: "/social/en/home.jpg" }]);
  });

  it("uses an override when given", () => {
    const image = { url: "/og/muse/x", width: 1200, height: 630, alt: "Render", type: "image/png" };
    const meta = pageMetadata("T", "D", "/p", image);
    expect(meta.openGraph?.images).toEqual([image]);
    expect(meta.twitter?.images).toEqual([{ url: "/og/muse/x", alt: "Render", width: 1200, height: 630 }]);
  });
});

describe("render surfaces", () => {
  it("hero uses the render as a sized, high-priority image and keeps the vendor photo", () => {
    put(`public/renders/${BOARD}/hero.webp`, webp(1600, 1200));
    put(`public/renders/${BOARD}/poster.webp`, webp(960, 720));
    const render = getBoardRender(BOARD);
    if (!render) throw new Error("render expected");
    const html = renderToStaticMarkup(
      createElement(RenderHero, { render, deviceId: BOARD, name: "Orb", alt: "Studio render of the Orb", hasVendorPhoto: true }),
    );
    expect(html).toContain(`src="/renders/${BOARD}/hero.webp"`);
    expect(html).toContain('width="1600"');
    expect(html).toContain('height="1200"');
    expect(html).toMatch(/fetchPriority="high"|fetchpriority="high"/);
    expect(html).not.toContain("srcSet");
    expect(html).toContain("Vendor photo");
    expect(html).toContain(`/api/img?slug=${BOARD}`);
  });

  it("board See inside shows the poster for boards with a render", () => {
    put(`public/renders/${BOARD}/hero.webp`, webp(1600, 1200));
    put(`public/renders/${BOARD}/poster.webp`, webp(960, 720));
    const html = renderToStaticMarkup(createElement(BoardSeeInside, { deviceId: BOARD, name: "Orb" }));
    expect(html).toContain('data-testid="viewer-poster"');
    expect(html).toContain(`src="/renders/${BOARD}/poster.webp"`);
    expect(html).toContain("Take the Orb apart");
  });

  it("board See inside is unchanged for boards without a render", () => {
    const html = renderToStaticMarkup(createElement(BoardSeeInside, { deviceId: PLAIN, name: "Stick" }));
    const before = renderToStaticMarkup(createElement(SeeInside, { deviceId: PLAIN, name: "Stick" }));
    expect(html).toBe(before);
    expect(html).not.toContain("viewer-poster");
  });

  it("viewer without a poster still starts on the skeleton", () => {
    const model = getBoardModel(PLAIN);
    if (!model) throw new Error("model expected");
    const html = renderToStaticMarkup(createElement(ExplodedViewerLazy, { model }));
    expect(html).toContain("Loading 3D model");
    expect(html).not.toContain("viewer-poster");
  });

  it("no-WebGL fallback prefers a supplied image and defaults to the local device poster", () => {
    const model = getBoardModel(BOARD);
    if (!model) throw new Error("model expected");
    const withRender = renderToStaticMarkup(
      createElement(ModelFallback, { model, image: { src: "/renders/x/poster.webp", width: 960, height: 720, alt: "Render" } }),
    );
    expect(withRender).toContain('src="/renders/x/poster.webp"');
    expect(withRender).not.toContain("/api/img");
    const plain = renderToStaticMarkup(createElement(ModelFallback, { model }));
    expect(plain).toContain(`src="/renders/${BOARD}/poster.webp"`);
    expect(plain).not.toContain("/api/img");
  });
});
