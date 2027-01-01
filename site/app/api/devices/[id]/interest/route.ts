import { NextResponse } from "next/server";
import { z } from "zod";
import { qaVisit } from "@/lib/analytics-context";
import { feedbackWriter } from "@/lib/device-feedback/store";
import { isCounts, type Interest } from "@/lib/device-interest/types";
import { isDirectoryDeviceId } from "@/lib/directory";
import { requireSameOrigin } from "@/lib/discoveries/auth";
import { ideasJson, requireIdeasUser } from "@/lib/ideas/auth";
import { createRateLimiter, HOUR_MS } from "@/lib/ideas/rate-limit";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
const change = z.object({ choice: z.enum(["own", "want"]).nullable() }).strict();
const limiter = createRateLimiter(120, HOUR_MS);

function qaRequest(request: Request): boolean {
  const headers = request.headers;
  if (headers.get("x-hackshop-qa") === "1" ||
      qaVisit(new URL(request.url).searchParams, headers.get("user-agent") ?? "")) return true;
  const referrer = headers.get("referer");
  if (!referrer) return false;
  try { return qaVisit(new URL(referrer).searchParams); } catch { return false; }
}

async function totals(device: string, update?: { userId: string; choice: Interest | null }) {
  try {
    const { data, error } = await feedbackWriter().rpc("device_interest_totals", {
      p_device: device, p_account: update?.userId ?? null, p_action: update ? update.choice ?? "clear" : "read",
    });
    if (error || !isCounts(data)) throw new Error("invalid_counts");
    const counts = { own: data.own, want: data.want };
    if (!update) return ideasJson(counts);
    if (!("mine" in data) || data.mine !== update.choice || (update.choice && !counts[update.choice])) {
      throw new Error("unconfirmed_choice");
    }
    return ideasJson({ ...counts, mine: update.choice });
  } catch {
    return ideasJson({ error: "unavailable" }, 503);
  }
}

export async function GET(_request: Request, ctx: Context) {
  const { id } = await ctx.params;
  if (!isDirectoryDeviceId(id)) return ideasJson({ error: "unknown_device" }, 404);
  return totals(id);
}

export async function PUT(request: Request, ctx: Context) {
  const forbidden = requireSameOrigin(request);
  if (forbidden) return forbidden;
  if (qaRequest(request)) return ideasJson({ error: "qa_local_only" }, 403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
    return ideasJson({ error: "json_required" }, 415);
  }
  const { id } = await ctx.params;
  if (!isDirectoryDeviceId(id)) return ideasJson({ error: "unknown_device" }, 404);
  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;
  if (!limiter.take(user.userId)) {
    return ideasJson({ error: "rate_limited" }, 429, {
      "Retry-After": String(Math.max(1, Math.ceil(limiter.retryAfterMs(user.userId) / 1000))),
    });
  }
  if (Number(request.headers.get("content-length") ?? 0) > 128) return ideasJson({ error: "too_large" }, 413);
  const raw = await request.text().catch(() => "");
  if (Buffer.byteLength(raw) > 128) return ideasJson({ error: "too_large" }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return ideasJson({ error: "invalid_choice" }, 400); }
  const result = change.safeParse(body);
  if (!result.success) return ideasJson({ error: "invalid_choice" }, 400);
  return totals(id, { userId: user.userId, choice: result.data.choice });
}
