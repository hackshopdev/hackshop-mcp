import { after, NextResponse } from "next/server";
import { loadCatalog } from "@/lib/catalog";
import { requireSameOrigin } from "@/lib/discoveries/auth";
import { ideasJson, requireIdeasUser } from "@/lib/ideas/auth";
import { createRateLimiter, HOUR_MS } from "@/lib/ideas/rate-limit";
import { notifyNewBuild } from "@/lib/device-builds/notify";
import { cleanPhoto } from "@/lib/device-builds/photo";
import { buildsBy, createBuild, publishedBuilds, removeBuild } from "@/lib/device-builds/store";
import { buildSchema, isBuildId, MAX_PHOTOS, MAX_UPLOAD_BYTES } from "@/lib/device-builds/validation";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
const limiter = createRateLimiter(12, HOUR_MS);
const findDevice = (id: string) => loadCatalog().devices.find(device => device.id === id);

export async function GET(req: Request, ctx: Context) {
  const { id } = await ctx.params;
  if (!findDevice(id)) return ideasJson({ error: "unknown_device" }, 404);
  try {
    if (new URL(req.url).searchParams.get("mine") === "1") {
      const user = await requireIdeasUser();
      if (user instanceof NextResponse) return user;
      return ideasJson({ builds: await buildsBy(user.userId, id) });
    }
    return ideasJson({ builds: await publishedBuilds(id) }, 200, { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" });
  } catch { return ideasJson({ error: "unavailable" }, 503); }
}

export async function POST(req: Request, ctx: Context) {
  const blocked = requireSameOrigin(req);
  if (blocked) return blocked;
  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  const device = findDevice(id);
  if (!device) return ideasJson({ error: "unknown_device" }, 404);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES) return ideasJson({ error: "too_large" }, 413);
  if (!limiter.take(user.userId)) return ideasJson({ error: "rate_limited" }, 429);

  const form = await req.formData().catch(() => null);
  if (!form) return ideasJson({ error: "invalid_build" }, 400);
  const files = form.getAll("photos").filter((file): file is File => typeof file !== "string" && file.size > 0);
  form.delete("photos");
  const parsed = buildSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return ideasJson({ error: "invalid_build" }, 400);
  if (files.length < 1 || files.length > MAX_PHOTOS) return ideasJson({ error: "invalid_photo" }, 400);
  if (files.reduce((total, file) => total + file.size, 0) > MAX_UPLOAD_BYTES) return ideasJson({ error: "too_large" }, 413);

  try {
    const photos = [];
    for (const file of files) {
      const photo = await cleanPhoto(new Uint8Array(await file.arrayBuffer()));
      if (!photo) return ideasJson({ error: "invalid_photo" }, 400);
      photos.push(photo);
    }
    const { title, body, maker_name, link, locale } = parsed.data;
    const result = await createBuild({
      device_id: id, author_id: user.userId, title, body, maker_name, locale,
      link_url: link ? new URL(link).href : null,
    }, photos);
    if (result === "limited") return ideasJson({ error: "rate_limited" }, 429);
    after(() => notifyNewBuild(device.name, title, photos.length));
    return ideasJson({ received: true });
  } catch (error) {
    console.error(`[device-builds] submit failed: ${(error as Error).message}`);
    return ideasJson({ error: "unavailable" }, 503);
  }
}

export async function DELETE(req: Request, ctx: Context) {
  const blocked = requireSameOrigin(req);
  if (blocked) return blocked;
  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!findDevice(id)) return ideasJson({ error: "unknown_device" }, 404);
  const build = new URL(req.url).searchParams.get("build");
  if (!isBuildId(build)) return ideasJson({ error: "invalid_build" }, 400);
  try {
    return await removeBuild(build, user.userId) ? ideasJson({ removed: true }) : ideasJson({ error: "not_found" }, 404);
  } catch { return ideasJson({ error: "unavailable" }, 503); }
}
