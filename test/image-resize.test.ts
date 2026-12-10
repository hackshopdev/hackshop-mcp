import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_IMG_WIDTH,
  IMG_WIDTHS,
  imageSrc,
  imageSrcSet,
  parseImageWidth,
} from "../site/lib/image-resize";
import { transformImage } from "../site/lib/image-transform";

async function loadSharp() {
  try {
    // Resolved from site/node_modules (sharp is Next's optional dependency).
    return (await import("../site/node_modules/sharp/dist/index.mjs")).default as typeof import("sharp").default;
  } catch {
    return null;
  }
}

describe("image proxy widths", () => {
  it("defaults a missing or empty w to the default width", () => {
    expect(parseImageWidth(null)).toBe(DEFAULT_IMG_WIDTH);
    expect(parseImageWidth("")).toBe(DEFAULT_IMG_WIDTH);
  });

  it("snaps requested widths up to an allowed width and caps at the largest", () => {
    expect(parseImageWidth("1")).toBe(IMG_WIDTHS[0]);
    expect(parseImageWidth("320")).toBe(320);
    expect(parseImageWidth("321")).toBe(480);
    expect(parseImageWidth("99999")).toBe(IMG_WIDTHS[IMG_WIDTHS.length - 1]);
  });

  it("rejects non-numeric or zero widths", () => {
    expect(parseImageWidth("0")).toBeNull();
    expect(parseImageWidth("-5")).toBeNull();
    expect(parseImageWidth("640px")).toBeNull();
    expect(parseImageWidth("1e3")).toBeNull();
    expect(parseImageWidth("123456")).toBeNull();
  });

  it("builds encoded src and srcset URLs", () => {
    expect(imageSrc("m5stack-sticks3", 480)).toBe("/api/img?slug=m5stack-sticks3&w=480");
    expect(imageSrcSet("a-b", [320, 640])).toBe(
      "/api/img?slug=a-b&w=320 320w, /api/img?slug=a-b&w=640 640w",
    );
  });
});

describe("image proxy transform", () => {
  it("passes SVG and GIF through untouched", async () => {
    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>");
    const out = await transformImage(svg, "image/svg+xml", 320);
    expect(out.contentType).toBe("image/svg+xml");
    expect(out.body).toBe(svg);
  });

  it("returns the original bytes when decoding fails", async () => {
    const junk = new Uint8Array([1, 2, 3, 4]);
    const out = await transformImage(junk, "image/png", 320);
    expect(out.contentType).toBe("image/png");
    expect(out.body).toBe(junk);
  });

  it("downsizes a large PNG to WebP at the requested width", async () => {
    const sharp = await loadSharp();
    if (!sharp) return; // sharp not installed in this checkout
    const png = await sharp({
      create: { width: 2400, height: 1800, channels: 3, background: { r: 30, g: 120, b: 200 } },
    })
      .png({ compressionLevel: 0 })
      .toBuffer();
    const out = await transformImage(new Uint8Array(png), "image/png", 480);
    expect(out.contentType).toBe("image/webp");
    expect(out.body.byteLength).toBeLessThan(png.byteLength);
    const meta = await sharp(Buffer.from(out.body)).metadata();
    expect(meta.width).toBe(480);
    expect(meta.height).toBe(360);
  });
});

describe("homepage bundle stays three-free", () => {
  it("DemoForm loads SimViewer lazily, not with a static import", () => {
    const source = readFileSync(join(process.cwd(), "site", "components", "DemoForm.tsx"), "utf8");
    expect(source).not.toMatch(/^import\s+\{\s*SimViewer\s*\}\s+from/m);
    expect(source).toMatch(/dynamic\(\s*\(\)\s*=>\s*import\("\.\/SimViewer"\)/);
  });
});
