import { NextResponse } from "next/server";
import { IMAGE_SOURCES } from "@/lib/image-sources";
import { parseImageWidth } from "@/lib/image-resize";
import { transformImage } from "@/lib/image-transform";

export const runtime = "nodejs";

// Vercel Fluid Compute respects this for the function timeout. Image fetches
// are quick (<2s); 30s ceiling is plenty even for cold starts.
export const maxDuration = 30;

// Image proxy. Front-end links to /api/img?slug=<device_id>[&w=<width>]; we
// fetch the upstream URL server-side (no browser referer), resize it to an
// allowed width (default 800px, see lib/image-resize.ts), re-encode as WebP and
// serve it with long CDN caching. This works around Wikipedia/manufacturer
// hotlink blocking, keeps multi-megabyte vendor PNGs off the page, and gives us
// one stable URL pattern across the site. Only slugs in IMAGE_SOURCES are ever
// fetched (no caller-supplied URLs).

const FETCH_HEADERS: HeadersInit = {
  // Many CDNs (including Wikipedia's Varnish layer) reject default fetch UA.
  "User-Agent":
    "Mozilla/5.0 hackshop/1.0 (+https://github.com/hackshopdev/hackshop-mcp)",
  Accept: "image/avif,image/webp,image/png,image/jpeg,image/*",
};

// Successful images: 30d in the browser, 1y on the CDN (Vercel's edge cache is
// reset on each deploy, so a changed IMAGE_SOURCES entry still goes live).
// Once an image is in the CDN, subsequent requests don't hit our function.
const IMAGE_CACHE_HEADERS: HeadersInit = {
  "Cache-Control":
    "public, max-age=2592000, s-maxage=31536000, stale-while-revalidate=31536000",
};

// Misses and upstream errors: 24h, so a fixed source recovers within a day.
const CACHE_HEADERS: HeadersInit = {
  "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
};

// Bound the upstream fetch so a slow/hung CDN can't pin the function until its
// maxDuration ceiling. Device thumbnails are small; 8s is generous.
const UPSTREAM_TIMEOUT_MS = 8_000;
// Reject oversized payloads (defends the function from buffering a huge file
// and from being used as a generic proxy). 10 MB is far above any device photo.
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");

  if (!slug) {
    return NextResponse.json({ error: "slug query param required" }, { status: 400 });
  }
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json({ error: "invalid slug format" }, { status: 400 });
  }
  const width = parseImageWidth(searchParams.get("w"));
  if (width === null) {
    return NextResponse.json({ error: "invalid w (expected a pixel width)" }, { status: 400 });
  }

  const sourceUrl = IMAGE_SOURCES[slug];
  if (!sourceUrl) {
    // No source mapped. UI should hide the <img> when this 404s.
    return new Response(null, { status: 404, headers: CACHE_HEADERS });
  }

  let upstream: Response;
  try {
    upstream = await fetch(sourceUrl, {
      headers: FETCH_HEADERS,
      // Follow Wikipedia's Special:FilePath redirect chain.
      redirect: "follow",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    const aborted =
      err instanceof Error &&
      (err.name === "AbortError" || err.name === "TimeoutError");
    return NextResponse.json(
      {
        error: aborted
          ? `upstream image fetch timed out after ${UPSTREAM_TIMEOUT_MS / 1000}s`
          : `upstream fetch failed: ${(err as Error).message}`,
      },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    return new Response(null, { status: upstream.status, headers: CACHE_HEADERS });
  }

  const contentType = upstream.headers.get("Content-Type") ?? "image/jpeg";
  if (!contentType.startsWith("image/")) {
    return NextResponse.json(
      { error: `upstream returned non-image content-type: ${contentType}` },
      { status: 502 },
    );
  }

  // Reject anything that declares itself too large before we buffer it.
  const declaredLength = Number(upstream.headers.get("Content-Length") ?? "");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: `upstream image too large (${declaredLength} bytes > ${MAX_IMAGE_BYTES})` },
      { status: 502 },
    );
  }

  const bytes = await upstream.arrayBuffer();
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: `upstream image too large (${bytes.byteLength} bytes > ${MAX_IMAGE_BYTES})` },
      { status: 502 },
    );
  }

  const image = await transformImage(new Uint8Array(bytes), contentType, width);
  return new Response(image.body as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": image.contentType,
      "Content-Length": String(image.body.byteLength),
      ...IMAGE_CACHE_HEADERS,
    },
  });
}
