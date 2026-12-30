import { NextResponse } from "next/server";
import { clientIp, createRateLimiter, HOUR_MS } from "../../../../lib/ideas/rate-limit";
import { isUuid, jsonBody, stepSlugs } from "../../../../lib/reminders/request";
import { remindersConfigured, updateReminder } from "../../../../lib/reminders/store";

export const runtime = "nodejs";

const limiter = createRateLimiter(240, HOUR_MS);

/**
 * POST /api/reminders/progress: the saved build's page reports ticked steps,
 * or stops the reminder ("finished" or "turned_off"). Answers its status.
 */
export async function POST(request: Request) {
  const body = await jsonBody(request);
  if (!body || !isUuid(body.token)) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  if (!remindersConfigured()) return NextResponse.json({ error: "reminders_unavailable" }, { status: 503 });
  if (!limiter.take(clientIp(request))) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const stop = body.stop === "finished" || body.stop === "turned_off" ? body.stop : null;
  try {
    const status = await updateReminder(body.token, Array.isArray(body.done) ? stepSlugs(body.done) : null, stop);
    return NextResponse.json({ ok: true, status });
  } catch {
    return NextResponse.json({ error: "reminders_unavailable" }, { status: 503 });
  }
}
