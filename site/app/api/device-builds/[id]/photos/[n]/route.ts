import { publishedPhoto } from "@/lib/device-builds/store";
import { isBuildId } from "@/lib/device-builds/validation";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string; n: string }> };

/** Photos of published builds only. The short cache lets a removed photo disappear within the hour. */
export async function GET(_req: Request, ctx: Context) {
  const { id, n } = await ctx.params;
  const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!isBuildId(id) || !/^[0-2]$/.test(n)) return missing();
  try {
    const photo = await publishedPhoto(id, Number(n));
    if (!photo) return missing();
    return new Response(photo, { headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=600, s-maxage=3000",
    } });
  } catch { return new Response("Unavailable", { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
