import { NextResponse } from "next/server";
import { buildPlanForDevice } from "../../../lib/build-plan-data";
import { isEmailConfigured, sendEmail } from "../../../lib/email";
import { buildChecklistEmail, maskEmail } from "../../../lib/email-templates";
import { anonymousRequestId, captureServerEvent } from "../../../lib/serverAnalytics";

// Emails a deterministic server-generated parts list & flash checklist for a
// known device_id. No arbitrary user text is ever placed in the email body or
// subject, and both requester IP and recipient address are strictly rate-limited.

export const runtime = "nodejs";

const requesterBuckets = new Map<string, { count: number; resetAt: number }>();
const recipientBuckets = new Map<string, { count: number; resetAt: number }>();
const REQUESTER_LIMIT_PER_HOUR = 5;
const RECIPIENT_LIMIT_PER_HOUR = 2;
const HOUR_MS = 60 * 60 * 1000;

function takeSlot(
  buckets: Map<string, { count: number; resetAt: number }>,
  key: string,
  limit: number,
): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + HOUR_MS });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}

function emailLooksValid(email: string): boolean {
  return (
    email.length > 0 &&
    email.length <= 254 &&
    !/[\r\n]/.test(email) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const input = body as Record<string, unknown>;

  // Silent honeypot for bots.
  if (typeof input.company === "string" && input.company.trim().length > 0) {
    return NextResponse.json({ ok: true, to: "your email" });
  }

  const email = typeof input.email === "string" ? input.email.trim() : "";
  if (!emailLooksValid(email)) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }

  const deviceId = typeof input.device_id === "string" ? input.device_id.trim() : "";
  const plan = buildPlanForDevice(deviceId);
  if (!plan) {
    return NextResponse.json({ error: "unknown_device" }, { status: 400 });
  }

  const rawSurface = typeof input.ui_surface === "string" ? input.ui_surface.trim() : "";
  const uiSurface = /^[a-z0-9_-]{1,40}$/i.test(rawSurface) ? rawSurface : "build_checklist";

  if (!isEmailConfigured()) {
    return NextResponse.json({ error: "email_not_configured" }, { status: 503 });
  }

  const distinctId = anonymousRequestId(request);
  const recipientKey = email.toLowerCase();
  if (
    !takeSlot(requesterBuckets, distinctId, REQUESTER_LIMIT_PER_HOUR) ||
    !takeSlot(recipientBuckets, recipientKey, RECIPIENT_LIMIT_PER_HOUR)
  ) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const message = buildChecklistEmail(plan);
  const result = await sendEmail({
    to: email,
    subject: message.subject,
    html: message.html,
    text: message.text,
    tags: [
      { name: "kind", value: "build_checklist" },
      { name: "device", value: deviceId.replace(/[^a-z0-9_-]/gi, "_").slice(0, 60) },
    ],
  });

  void captureServerEvent({
    event: "checklist_emailed",
    distinctId,
    properties: {
      device_id: deviceId,
      ui_surface: uiSurface,
      ok: result.ok,
      items: plan.shopping_list.items.length,
    },
  }).catch(() => undefined);

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error === "email_not_configured" ? "email_not_configured" : "email_failed" },
      { status: result.status === 503 ? 503 : 502 },
    );
  }

  return NextResponse.json({ ok: true, to: maskEmail(email) });
}
