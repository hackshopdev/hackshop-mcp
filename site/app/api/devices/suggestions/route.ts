import { NextResponse } from "next/server";
import { ideasJson, requireIdeasUser } from "@/lib/ideas/auth";
import { createRateLimiter, HOUR_MS } from "@/lib/ideas/rate-limit";
import { feedbackWriter } from "@/lib/device-feedback/store";
import { suggestionSchema } from "@/lib/device-feedback/validation";

const limiter = createRateLimiter(8, HOUR_MS);
export async function POST(req: Request) {
  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;
  if (!limiter.take(user.userId)) return ideasJson({ error: "rate_limited" }, 429);
  const parsed = suggestionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return ideasJson({ error: "invalid_suggestion" }, 400);
  const { model, reason, source } = parsed.data;
  try {
    const { error } = await feedbackWriter().from("device_suggestions").upsert({
      author_id: user.userId, model_key: model.normalize("NFKC").toLowerCase().replace(/\s+/g, " "),
      model, reason, status: "pending", source_url: source ? new URL(source).href : null,
    }, { onConflict: "author_id,model_key" });
    if (error?.message.includes("suggestion_daily_limit")) return ideasJson({ error: "rate_limited" }, 429);
    if (error) throw error;
    return ideasJson({ received: true });
  } catch { return ideasJson({ error: "unavailable" }, 503); }
}
