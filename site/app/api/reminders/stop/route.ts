import { reminderPage } from "../../../../lib/reminders/page";
import { isUuid } from "../../../../lib/reminders/request";
import { unsubscribeReminders } from "../../../../lib/reminders/store";
import { anonymousRequestId, captureServerEvent } from "../../../../lib/serverAnalytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function read(request: Request) {
  const params = new URL(request.url).searchParams;
  return { token: params.get("token"), ja: params.get("lang") === "ja" };
}

const notValid = (ja: boolean) => reminderPage({
  status: 400, ja,
  title: ja ? "リンクが無効です" : "Link not valid",
  message: ja ? "リンクの一部が欠けています。メールからもう一度開いてください。" : "This link is missing a part. Open it from the email again.",
});

export async function GET(request: Request) {
  const { token, ja } = read(request);
  if (!isUuid(token)) return notValid(ja);
  return reminderPage({
    ja,
    title: ja ? "配信を停止しますか？" : "Stop build reminders?",
    message: ja ? "このメールアドレスへの製作リマインダーをすべて停止します。" : "This stops every build reminder to this email address.",
    form: { action: `/api/reminders/stop?token=${token}${ja ? "&lang=ja" : ""}`, label: ja ? "停止する" : "Unsubscribe" },
  });
}

/** The page's button, and one-click unsubscribe from mail apps (RFC 8058). Safe to repeat. */
export async function POST(request: Request) {
  const { token, ja } = read(request);
  if (!isUuid(token)) return notValid(ja);
  try {
    const stopped = await unsubscribeReminders(token);
    if (stopped > 0) {
      void captureServerEvent({
        event: "build_reminder_unsubscribed",
        distinctId: anonymousRequestId(request),
        properties: { locale: ja ? "ja" : "en" },
      }).catch(() => undefined);
    }
    return reminderPage({
      ja,
      title: ja ? "配信を停止しました" : "You're unsubscribed",
      message: ja ? "製作リマインダーは今後送信されません。保存した工作はそのまま残っています。" : "We won't send more build reminders. Your saved builds are still there.",
    });
  } catch {
    return reminderPage({ status: 503, ja, title: ja ? "停止できませんでした" : "Couldn't unsubscribe", message: ja ? "少し時間をおいて、もう一度リンクを開いてください。" : "Something went wrong. Open the link again in a minute." });
  }
}
