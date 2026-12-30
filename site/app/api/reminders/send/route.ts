import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isEmailConfigured, sendEmail } from "../../../../lib/email";
import { reminderEmail } from "../../../../lib/reminders/email";
import { claimReminders, releaseReminder } from "../../../../lib/reminders/store";
import { captureServerEvent } from "../../../../lib/serverAnalytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const BATCH = 100;
// Resend accepts a few requests a second on the shared team key.
const PAUSE_MS = 400;

const digest = (value: string) => createHash("sha256").update(value).digest();

/** GET /api/reminders/send: the daily Vercel cron (site/vercel.json). Needs CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isEmailConfigured()) return NextResponse.json({ error: "email_not_configured" }, { status: 503 });

  let rows;
  try {
    rows = await claimReminders(BATCH);
  } catch {
    return NextResponse.json({ error: "reminders_unavailable" }, { status: 503 });
  }
  let sent = 0;
  let failed = 0;
  for (const [index, row] of rows.entries()) {
    if (index) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    const message = reminderEmail(row);
    const result = message
      ? await sendEmail({
          to: row.email,
          ...message,
          idempotencyKey: `reminder-${row.id}-${row.sent_count}`,
          tags: [{ name: "kind", value: "build_reminder" }, { name: "number", value: String(row.sent_count) }],
        })
      : null;
    if (result?.ok) {
      sent += 1;
      await captureServerEvent({
        event: "build_reminder_sent",
        distinctId: `reminder-${row.id}`,
        properties: { device_id: row.device_id, locale: row.locale, number: row.sent_count },
      }).catch(() => undefined);
    } else {
      failed += 1;
      await releaseReminder(row).catch(() => undefined);
    }
  }
  return NextResponse.json({ ok: true, claimed: rows.length, sent, failed });
}
