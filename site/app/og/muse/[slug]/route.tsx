import { readFile } from "node:fs/promises";
import { ImageResponse } from "next/og";
import { allBoardSlugs, deviceIdForSlug } from "@/lib/board-slugs";
import { getMusePageData } from "@/lib/muse-page";
import { getBoardRender, type BoardRender } from "@/lib/renders";

// 1200x630 share card for Muse board pages that have a studio render: the
// render on the right, the board name on the left. Prerendered at build time
// for exactly the boards with renders; every other slug 404s (their pages keep
// the site-wide /opengraph-image card).

export const dynamicParams = false;

const SIZE = { width: 1200, height: 630 };
const RENDER_WIDTH = 840;

export function generateStaticParams() {
  return allBoardSlugs()
    .filter((slug) => {
      const deviceId = deviceIdForSlug(slug);
      return deviceId ? getBoardRender(deviceId) !== null : false;
    })
    .map((slug) => ({ slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const deviceId = deviceIdForSlug(slug);
  const render = deviceId ? getBoardRender(deviceId) : null;
  if (!deviceId || !render) return new Response("Not found", { status: 404 });
  const name = boardName(deviceId);
  const still = await renderDataUri(render);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: "#0a0a0a",
        color: "#f4f4f2",
        fontFamily: "Arial, sans-serif",
      }}
    >
      {still ? (
        <img
          src={still}
          width={RENDER_WIDTH}
          height={SIZE.height}
          alt=""
          style={{ position: "absolute", right: 0, top: 0, width: RENDER_WIDTH, height: SIZE.height, objectFit: "cover" }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: SIZE.width,
          height: SIZE.height,
          display: "flex",
          background: "linear-gradient(90deg, #0a0a0a 0%, #0a0a0a 34%, rgba(10,10,10,0.6) 48%, rgba(10,10,10,0) 62%)",
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 600,
          height: "100%",
          padding: "64px 0 64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 800 }}>
          <div style={{ display: "flex", width: 16, height: 16, borderRadius: 4, background: "#ff7a00" }} />
          hackshop
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", color: "#ff7a00", fontSize: 22, textTransform: "uppercase", letterSpacing: 4 }}>
            Muse gadget · build guide
          </div>
          <div style={{ display: "flex", fontSize: name.length > 34 ? 52 : 62, lineHeight: 1.05, fontWeight: 800 }}>{name}</div>
          <div style={{ display: "flex", color: "#a3a39d", fontSize: 26 }}>Parts, printable stand and build steps</div>
        </div>
      </div>
    </div>,
    SIZE,
  );
}

function boardName(deviceId: string): string {
  const data = getMusePageData();
  const rows = [...data.esp32.boards, ...data.linux.officialBoards, ...data.linux.possibleBoards];
  return rows.find((row) => row.device.id === deviceId)?.device.name ?? deviceId;
}

/** next/og cannot decode WebP: hand it a PNG of the hero, cropped to the card's right side. */
async function renderDataUri(render: BoardRender): Promise<string | null> {
  try {
    const sharp = (await import("sharp")).default;
    const png = await sharp(render.heroPath)
      .resize({ width: RENDER_WIDTH, height: SIZE.height, fit: "cover", position: "centre" })
      .png({ compressionLevel: 9 })
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    if (!render.rasterPath) return null;
    try {
      const bytes = await readFile(render.rasterPath);
      const type = render.rasterPath.endsWith(".png") ? "image/png" : "image/jpeg";
      return `data:${type};base64,${bytes.toString("base64")}`;
    } catch {
      return null;
    }
  }
}
