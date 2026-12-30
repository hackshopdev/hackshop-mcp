import { NextResponse } from "next/server";
import { isEmailConfigured, sendEmail } from "../../../lib/email";
import { maskEmail } from "../../../lib/email-templates";
import { clientIp, createRateLimiter, HOUR_MS } from "../../../lib/ideas/rate-limit";
import { confirmationEmail } from "../../../lib/reminders/email";
import { emailLooksValid, guideSource, isUuid, jsonBody, knownSteps } from "../../../lib/reminders/request";
import { remindersConfigured, requestReminder } from "../../../lib/reminders/store";
import { anonymousRequestId, captureServerEvent } from "../../../lib/serverAnalytics";

export const runtime = "nodejs";

const limiter = createRateLimiter(8, HOUR_MS);

/**
 * POST /api/reminders: someone asks for reminders on a saved build. Sends one
 * confirmation email; reminders start only after they press Confirm in it.
 */
export async function POST(request: Request) {
  const body = await jsonBody(request);
  if (!body) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  // Silent honeypot for bots.
  if (typeof body.company === "string" && body.company.trim()) return NextResponse.json({ ok: true, status: "pending" });

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!emailLooksValid(email)) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  const deviceId = typeof body.device_id === "string" ? body.device_id : "";
  const source = guideSource(deviceId, body.source);
  const done = knownSteps(deviceId, source, body.done);
  if (!isUuid(body.project_id) || !done) return NextResponse.json({ error: "unknown_build" }, { status: 400 });
  if (!isEmailConfigured() || !remindersConfigured()) {
    return NextResponse.json({ error: "reminders_unavailable" }, { status: 503 });
  }
  if (!limiter.take(clientIp(request))) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const locale = body.locale === "ja" ? "ja" : "en";
  try {
    const row = await requestReminder({ projectId: body.project_id, email, locale, deviceId, source, done });
    if (row.status === "limited") return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    if (!row.email_token) {
      return NextResponse.json({ ok: true, status: "active", token: row.browser_token, to: maskEmail(email) });
    }
    const message = confirmationEmail(row);
    const result = message && await sendEmail({
      to: email,
      ...message,
      idempotencyKey: `reminder-confirm-${row.id}-${row.confirm_count}`,
      tags: [{ name: "kind", value: "build_reminder_confirm" }],
    });
    void captureServerEvent({
      event: "build_reminder_requested",
      distinctId: anonymousRequestId(request),
      properties: { device_id: deviceId, locale, ok: Boolean(result && result.ok) },
    }).catch(() => undefined);
    if (!result || !result.ok) return NextResponse.json({ error: "email_failed" }, { status: 502 });
    return NextResponse.json({ ok: true, status: "pending", token: row.browser_token, to: maskEmail(email) });
  } catch {
    return NextResponse.json({ error: "reminders_unavailable" }, { status: 503 });
  }
}
