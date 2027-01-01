import { NextResponse } from "next/server";
import { isDirectoryDeviceId as knownDevice } from "@/lib/directory";
import { ideasJson, requireIdeasUser } from "@/lib/ideas/auth";
import { createRateLimiter, HOUR_MS } from "@/lib/ideas/rate-limit";
import { anonIdeasClient } from "@/lib/ideas/store";
import { reviewSchema, type ReviewPage } from "@/lib/device-feedback/validation";
import { feedbackWriter } from "@/lib/device-feedback/store";
import { encodeNote } from "@/lib/device-builds/report";
import { decodeNote } from "@/lib/device-builds/report-validation";
import { requireSameOrigin } from "@/lib/discoveries/auth";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
const limiter = createRateLimiter(30, HOUR_MS);

function checkRequest(req: Request) {
  // Existing non-browser clients may omit both headers.
  return req.headers.has("origin") || req.headers.has("sec-fetch-site") ? requireSameOrigin(req) : null;
}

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
      return ideasJson({ review: data ? { rating: data.rating, ...decodeNote(data.body) } : null });
    }
    const page = Number(query.get("page") ?? "0");
    if (!Number.isInteger(page) || page < 0 || page > 100000) return ideasJson({ error: "invalid_page" }, 400);
    const { data, error } = await anonIdeasClient().rpc("device_review_page", { p_device: id, p_page: page });
    if (error || !data) throw new Error("read_failed");
    const { count, average, items } = data as ReviewPage;
    return ideasJson({ count, average, items: items.map(({ rating, updated_at, body }) =>
      ({ rating, updated_at, ...decodeNote(body) })) });
  } catch { return ideasJson({ error: "unavailable" }, 503); }
}

export async function POST(req: Request, ctx: Context) {
  const blocked = checkRequest(req);
  if (blocked) return blocked;
  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!knownDevice(id)) return ideasJson({ error: "unknown_device" }, 404);
  if (!limiter.take(user.userId)) return ideasJson({ error: "rate_limited" }, 429);
  if (Number(req.headers.get("content-length")) > 16000) return ideasJson({ error: "invalid_review" }, 400);
  const parsed = reviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return ideasJson({ error: "invalid_review" }, 400);
  try {
    const { rating, body, report } = parsed.data;
    const { error } = await feedbackWriter().from("device_reviews").upsert({
      device_id: id, author_id: user.userId, rating, body: encodeNote(body, report), updated_at: new Date().toISOString(),
    }, { onConflict: "device_id,author_id", defaultToNull: false });
    if (error) throw error;
    return ideasJson({ saved: true });
  } catch { return ideasJson({ error: "unavailable" }, 503); }
}

export async function DELETE(req: Request, ctx: Context) {
  const blocked = checkRequest(req);
  if (blocked) return blocked;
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
