import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { newDevices } from "@/lib/directory";

// A language-neutral product card with the original model name and artwork.
// Prerendered URLs are restricted to the same IDs as the source-backed profiles.
export const dynamicParams = false;
export function generateStaticParams() { return newDevices.map(d => ({ id: d.id })); }

export async function GET(_request: Request, {params}: {params: Promise<{id:string}>}) {
  const { id } = await params;
  const item = newDevices.find(d => d.id === id);
  if (!item) return new Response("Unknown device", {status:404});
  // The default card font has no CJK coverage. Preserve the full maker name
  // in the page title and use the Latin product name or exact model on the card.
  const cardName = item.name.replace(/\s*[(][^()]*[一-龯ァ-ンぁ-ん][^()]*[)]/gu, "")
    .replace(/″/g, " in").replace("心力球", "Heart Ball").trim();
  const file = await readFile(join(process.cwd(), "public", "directory-art", item.id+".svg"));
  // Satori's nested SVG handling can discard transforms and gradient references.
  // Hand the compositor one bounded raster, as the Muse share cards do.
  const sharp = (await import("sharp")).default;
  const raster = await sharp(file).resize(622,466).png().toBuffer();
  const source = "data:image/png;base64," + raster.toString("base64");
  return new ImageResponse(
    <div style={{ display:"flex", width:"100%", height:"100%", alignItems:"center", background:"#0b0e0c", color:"#f4f4f2", padding:"50px" }}>
      <div style={{ display:"flex", flexDirection:"column", justifyContent:"space-between", width:478, height:445, paddingRight:34 }}>
        <div style={{ display:"flex", alignItems:"center", fontSize:38, letterSpacing:-1 }}><div style={{ display:"flex", width:18, height:18, background:"#ff7a00", borderRadius:5, marginRight:12 }}/>hackshop</div>
        <div style={{ display:"flex", fontWeight:700, fontSize:cardName.length > 42 ? 44 : cardName.length > 25 ? 53 : 65, lineHeight:1.1, letterSpacing:-1.8 }}>{cardName}</div>
        <div style={{ display:"flex", fontSize:27, color:"#ffb066" }}>hackshop.dev/gadgets</div>
      </div>
      <img src={source} width={622} height={466} alt="" style={{ width:622, height:466, borderRadius:26 }} />
    </div>, { width:1200, height:630 },
  );
}
