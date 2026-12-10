import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Studio product renders (Blender) live in public/renders/<board-model-id>/:
// hero.webp (1600x1200), poster.webp, turntable.mp4 and turntable.webm, with an
// optional public/renders/manifest.json describing them. Everything here is
// read at build time and is tolerant of a missing manifest, missing files and
// unexpected manifest shapes: a board without a usable hero simply has no
// render, and pages fall back to the vendor photo.

export interface RenderImage {
  /** Public URL, e.g. /renders/<id>/hero.webp */
  src: string;
  width: number;
  height: number;
}

export interface BoardRender {
  modelId: string;
  hero: RenderImage;
  /** Smaller still of the same framing; null when not rendered. */
  poster: RenderImage | null;
  /** Turntable clips, when present. */
  video: { mp4: string | null; webm: string | null };
  /** Absolute path of a PNG/JPEG still on disk (for next/og), when one exists. */
  rasterPath: string | null;
  /** Absolute path of the hero WebP on disk. */
  heroPath: string;
  /** Alt text from the manifest, when it provides one. */
  alt: string | null;
}

type FileRole = "hero" | "poster" | "mp4" | "webm" | "raster";

const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/;

let manifestCache: { root: string; boards: Record<string, unknown> } | null = null;
const renderCache = new Map<string, BoardRender | null>();

/** Studio render for a board model id (same as the catalog device id), or null. */
export function getBoardRender(modelId: string): BoardRender | null {
  if (!SAFE_ID.test(modelId)) return null;
  if (renderCache.has(modelId)) return renderCache.get(modelId) ?? null;
  let render: BoardRender | null = null;
  try {
    render = resolveRender(modelId);
  } catch {
    render = null;
  }
  renderCache.set(modelId, render);
  return render;
}

/** Plain-language alt text for a board's studio render (the manifest's, when given). */
export function renderAlt(name: string, render?: BoardRender | null): string {
  return render?.alt ?? `Studio render of the ${name}`;
}

/** Test hook: forget cached lookups (the manifest may change between builds). */
export function resetRenderCache(): void {
  manifestCache = null;
  renderCache.clear();
}

function resolveRender(modelId: string): BoardRender | null {
  const root = siteRoot();
  const files = new Map<FileRole, string>();
  for (const url of manifestFileUrls(root, modelId)) {
    const role = roleFor(url);
    if (role && !files.has(role)) files.set(role, url);
  }
  // Conventional names fill any gap the manifest leaves.
  const base = `/renders/${modelId}`;
  const defaults: Array<[FileRole, string]> = [
    ["hero", `${base}/hero.webp`],
    ["poster", `${base}/poster.webp`],
    ["mp4", `${base}/turntable.mp4`],
    ["webm", `${base}/turntable.webm`],
    ["raster", `${base}/hero.png`],
    ["raster", `${base}/hero.jpg`],
  ];
  for (const [role, url] of defaults) {
    if (!files.has(role) && existsSync(diskPath(root, url))) files.set(role, url);
  }

  const heroUrl = files.get("hero");
  if (!heroUrl) return null;
  const heroPath = diskPath(root, heroUrl);
  const heroSize = imageSize(heroPath);
  if (!heroSize) return null;

  const posterUrl = files.get("poster");
  const posterSize = posterUrl ? imageSize(diskPath(root, posterUrl)) : null;
  const existing = (role: FileRole) => {
    const url = files.get(role);
    return url && existsSync(diskPath(root, url)) ? url : null;
  };
  const raster = existing("raster");

  return {
    modelId,
    hero: { src: heroUrl, ...heroSize },
    poster: posterUrl && posterSize ? { src: posterUrl, ...posterSize } : null,
    video: { mp4: existing("mp4"), webm: existing("webm") },
    rasterPath: raster ? diskPath(root, raster) : null,
    heroPath,
    alt: manifestAlt(root, modelId),
  };
}

function manifestAlt(root: string, modelId: string): string | null {
  const entry = loadManifest(root)[modelId];
  if (!entry || typeof entry !== "object") return null;
  const alt = (entry as Record<string, unknown>).alt;
  return typeof alt === "string" && alt.trim().length > 0 ? alt.trim() : null;
}

/** File URLs the manifest lists for a board, whatever shape `files` takes. */
function manifestFileUrls(root: string, modelId: string): string[] {
  const boards = loadManifest(root);
  const entry = boards[modelId];
  if (!entry || typeof entry !== "object") return [];
  const record = entry as Record<string, unknown>;
  const out: string[] = [];
  collectStrings(record.files ?? record, out, 0);
  return out
    .map((value) => toPublicUrl(value, modelId))
    .filter((url): url is string => url !== null && existsSync(diskPath(root, url)));
}

function loadManifest(root: string): Record<string, unknown> {
  if (manifestCache && manifestCache.root === root) return manifestCache.boards;
  let boards: Record<string, unknown> = {};
  const path = join(root, "public", "renders", "manifest.json");
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
      if (parsed && typeof parsed === "object") {
        const candidate = (parsed as Record<string, unknown>).boards;
        if (candidate && typeof candidate === "object") boards = candidate as Record<string, unknown>;
      }
    } catch {
      boards = {};
    }
  }
  manifestCache = { root, boards };
  return boards;
}

function collectStrings(value: unknown, out: string[], depth: number): void {
  if (depth > 3 || value === null || value === undefined) return;
  if (typeof value === "string") {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out, depth + 1);
    return;
  }
  if (typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) collectStrings(item, out, depth + 1);
  }
}

/** Normalise a manifest path ("hero.webp", "renders/x/hero.webp", "/renders/x/hero.webp", "site/public/...") to a public URL. */
function toPublicUrl(value: string, modelId: string): string | null {
  if (!/\.(webp|png|jpe?g|mp4|webm)$/i.test(value)) return null;
  if (/^[a-z]+:\/\//i.test(value) || value.includes("..")) return null;
  const clean = value.replace(/\\/g, "/");
  const marker = clean.indexOf("renders/");
  if (marker >= 0) return `/${clean.slice(marker)}`;
  if (!clean.includes("/")) return `/renders/${modelId}/${clean}`;
  return null;
}

function roleFor(url: string): FileRole | null {
  const name = url.split("/").pop()?.toLowerCase() ?? "";
  if (name.endsWith(".mp4")) return "mp4";
  if (name.endsWith(".webm")) return "webm";
  if (name.includes("poster") && name.endsWith(".webp")) return "poster";
  if (name.includes("hero") && name.endsWith(".webp")) return "hero";
  if (name.includes("hero") && /\.(png|jpe?g)$/.test(name)) return "raster";
  return null;
}

function siteRoot(): string {
  const cwd = process.cwd();
  if (existsSync(join(cwd, "public", "renders")) || existsSync(join(cwd, "app"))) return cwd;
  if (existsSync(join(cwd, "site", "public"))) return join(cwd, "site");
  return cwd;
}

function diskPath(root: string, publicUrl: string): string {
  return join(root, "public", publicUrl.replace(/^\//, ""));
}

/** Width and height from a WebP, PNG or JPEG header; null when unreadable. */
export function imageSize(path: string): { width: number; height: number } | null {
  if (!existsSync(path)) return null;
  let buf: Buffer;
  try {
    buf = readFileSync(path);
  } catch {
    return null;
  }
  return webpSize(buf) ?? pngSize(buf) ?? jpegSize(buf);
}

function webpSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
    return null;
  }
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  }
  if (chunk === "VP8 ") {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  return null;
}

function pngSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function jpegSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) return null;
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}
