import { NextResponse } from "next/server";
import { clerkEnabled } from "../../../lib/auth-config";
import { ideasJson as kitsJson, requireIdeasUser } from "../../../lib/ideas/auth";
import { clientIp, createRateLimiter, HOUR_MS } from "../../../lib/ideas/rate-limit";
import { notifyNewKit } from "../../../lib/kits/notify";
import { parseKit, slugifyTitle, unwrapKitPaste } from "../../../lib/kits/parse";
import { kitPath } from "../../../lib/kits/present";
import { kitsDatabaseConfigured, newKitSlug, submitKit, userKitsClient } from "../../../lib/kits/store";
import { KIT_LIMITS } from "../../../lib/kits/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KIT_SUBMITS_PER_HOUR = 5;
const KIT_SUBMITS_PER_IP_PER_HOUR = 20;
const submitLimiter = createRateLimiter(KIT_SUBMITS_PER_HOUR, HOUR_MS);
const ipLimiter = createRateLimiter(KIT_SUBMITS_PER_IP_PER_HOUR, HOUR_MS);

const UNAVAILABLE = {
  error: "kits_unavailable",
  message: "Kit sharing isn't switched on yet. Your kit.md is fine; try again later.",
};

/**
 * POST /api/kits { kit_md }: signed in only. Validates and lints the kit,
 * stores it as pending and emails the owner to approve it. 201 { status: "pending" }.
 */
export async function POST(request: Request) {
  if (!clerkEnabled || !kitsDatabaseConfigured()) return kitsJson(UNAVAILABLE, 503);

  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;

  if (!ipLimiter.take(clientIp(request)) || !submitLimiter.take(user.userId)) {
    return kitsJson({ error: "rate_limited", message: "Too many tries in a short time. Wait a bit and try again." }, 429);
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return kitsJson({ error: "invalid_json" }, 400);
  }
  if (raw.length > KIT_LIMITS.kitChars * 2 + 1000) {
    return kitsJson({ error: "too_large", message: `Keep kit.md under ${KIT_LIMITS.kitChars.toLocaleString("en-US")} characters.` }, 413);
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return kitsJson({ error: "invalid_json" }, 400);
  }
  const kitMdIn = (body as { kit_md?: unknown } | null)?.kit_md;
  if (typeof kitMdIn !== "string") {
    return kitsJson({ error: "invalid_kit", errors: [{ field: "kit", message: "Paste your kit.md first." }] }, 400);
  }

  const parsed = parseKit(kitMdIn);
  if (!parsed.ok) {
    return kitsJson({ error: "invalid_kit", errors: parsed.errors.slice(0, 50) }, 400);
  }
  const kitMd = unwrapKitPaste(kitMdIn);
  const client = userKitsClient(user.getToken);
  const base = slugifyTitle(parsed.kit.header.title);

  let result = await submitKit(client, {
    slug: newKitSlug(base),
    kitMd,
    kit: parsed.kit,
    displayName: parsed.kit.header.made_by ?? null,
  });
  if (!result.ok && result.error === "slug_taken") {
    result = await submitKit(client, {
      slug: newKitSlug(base),
      kitMd,
      kit: parsed.kit,
      displayName: parsed.kit.header.made_by ?? null,
    });
  }
  if (!result.ok) {
    switch (result.error) {
      case "sign_in_required":
        return kitsJson({ error: "sign_in_required" }, 401);
      case "daily_limit":
        return kitsJson({ error: "daily_limit", message: "You can share 5 kits a day. Try again tomorrow." }, 429);
      case "kits_unavailable":
        return kitsJson(UNAVAILABLE, 503);
      default:
        return kitsJson({ error: "submit_failed", message: "Could not save your kit. Try again in a minute." }, 500);
    }
  }

  // The kit is saved; email problems are logged inside and never fail this.
  try {
    await notifyNewKit({ id: result.id, slug: result.slug, token: result.token, kit: parsed.kit, kitMd });
  } catch {
    // ignore
  }

  return kitsJson({ status: "pending", slug: result.slug, path: kitPath(result.slug) }, 201);
}
