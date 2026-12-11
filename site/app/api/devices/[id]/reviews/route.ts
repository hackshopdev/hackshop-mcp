import { NextResponse } from "next/server";
import { loadCatalog } from "@/lib/catalog";
import { ideasJson, requireIdeasUser } from "@/lib/ideas/auth";
import { createRateLimiter, HOUR_MS } from "@/lib/ideas/rate-limit";
import { anonIdeasClient } from "@/lib/ideas/store";
import { reviewSchema } from "@/lib/device-feedback/validation";
import { feedbackWriter } from "@/lib/device-feedback/store";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
const limiter = createRateLimiter(30, HOUR_MS);
const knownDevice = (id: string) => loadCatalog().devices.some(device => device.id === id);

export async function GET(req: Request, ctx: Context) {
  const { id } = await ctx.params;
  if (!knownDevice(id)) return ideasJson({ error: "unknown_device" }, 404);
  const query = new URL(req.url).searchParams;
  try {
    if (query.get("mine") === "1") {
      const user = await requireIdeasUser();
      if (user instanceof NextResponse) return user;
      const { data, error } = await feedbackWriter().from("device_reviews").select("rating,body")
        .eq("device_id", id).eq("author_id", user.userId).maybeSingle();
      if (error) throw error;
      return ideasJson({ review: data });
    }
    const page = Number(query.get("page") ?? "0");
    if (!Number.isInteger(page) || page < 0 || page > 100000) return ideasJson({ error: "invalid_page" }, 400);
    const { data, error } = await anonIdeasClient().rpc("device_review_page", { p_device: id, p_page: page });
    if (error || !data) throw new Error("read_failed");
    return ideasJson(data);
  } catch { return ideasJson({ error: "unavailable" }, 503); }
}

export async function POST(req: Request, ctx: Context) {
  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!knownDevice(id)) return ideasJson({ error: "unknown_device" }, 404);
  if (!limiter.take(user.userId)) return ideasJson({ error: "rate_limited" }, 429);
  const parsed = reviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return ideasJson({ error: "invalid_review" }, 400);
  try {
    const { error } = await feedbackWriter().from("device_reviews").upsert({
      device_id: id, author_id: user.userId, ...parsed.data, updated_at: new Date().toISOString(),
    }, { onConflict: "device_id,author_id", defaultToNull: false });
    if (error) throw error;
    return ideasJson({ saved: true });
  } catch { return ideasJson({ error: "unavailable" }, 503); }
}

export async function DELETE(_req: Request, ctx: Context) {
  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!knownDevice(id)) return ideasJson({ error: "unknown_device" }, 404);
  try {
    const { error } = await feedbackWriter().from("device_reviews").delete()
      .eq("device_id", id).eq("author_id", user.userId);
    if (error) throw error;
    return ideasJson({ removed: true });
  } catch { return ideasJson({ error: "unavailable" }, 503); }
}
