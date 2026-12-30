import { clientIp, createRateLimiter, HOUR_MS } from "../../../../lib/ideas/rate-limit";
import { reminderBuildUrl } from "../../../../lib/reminders/email";
import { reminderPage } from "../../../../lib/reminders/page";
import { isUuid } from "../../../../lib/reminders/request";
import { confirmReminder } from "../../../../lib/reminders/store";
import { anonymousRequestId, captureServerEvent } from "../../../../lib/serverAnalytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = createRateLimiter(60, HOUR_MS);

function read(request: Request) {
  const params = new URL(request.url).searchParams;
  return { token: params.get("token"), ja: params.get("lang") === "ja" };
}

const notValid = (ja: boolean) => reminderPage({
  status: 400, ja,
  title: ja ? "リンクが無効です" : "This link no longer works",
  message: ja ? "期限切れ（7日間）か、配信が停止されています。製作ページからもう一度登録できます。" : "It expired after 7 days or reminders were turned off. You can ask again from your build's page.",
});

export async function GET(request: Request) {
  const { token, ja } = read(request);
  if (!isUuid(token)) return notValid(ja);
  return reminderPage({
    ja,
    title: ja ? "リマインダーを受け取りますか？" : "Turn on build reminders?",
    message: ja ? "作業が止まったときに次の工程をメールでお知らせします。最大3回で、いつでも停止できます。" : "We'll email you the next step when the build goes quiet. Three emails at most, and you can stop any time.",
    form: { action: `/api/reminders/confirm?token=${token}${ja ? "&lang=ja" : ""}`, label: ja ? "受け取る" : "Turn on reminders" },
  });
}

export async function POST(request: Request) {
  const { token, ja } = read(request);
  if (!isUuid(token)) return notValid(ja);
  if (!limiter.take(clientIp(request))) {
    return reminderPage({ status: 429, ja, title: ja ? "しばらくしてからお試しください" : "Too many requests", message: ja ? "数分後にもう一度開いてください。" : "Wait a few minutes and open the link again." });
  }
  try {
    const row = await confirmReminder(token);
    if (row.status === "none") return notValid(ja);
    const reminder = row as Exclude<typeof row, { status: "none" }>;
    void captureServerEvent({
      event: "build_reminder_confirmed",
      distinctId: anonymousRequestId(request),
      properties: { device_id: reminder.device_id, locale: reminder.locale },
    }).catch(() => undefined);
    return reminderPage({
      ja,
      title: ja ? "登録しました" : "Reminders are on",
      message: ja ? "作業が2日ほど止まったら、次の工程をメールでお知らせします。工程にチェックを入れると、次のお知らせは先に延びます。" : "We'll write if the build goes quiet for about 2 days. Checking off a step pushes the next email back.",
      link: { href: reminderBuildUrl(reminder), label: ja ? "製作の続きに戻る" : "Back to my build" },
    });
  } catch {
    return reminderPage({ status: 503, ja, title: ja ? "登録できませんでした" : "Couldn't turn on reminders", message: ja ? "少し時間をおいて、もう一度リンクを開いてください。" : "Something went wrong. Open the link again in a minute." });
  }
}
