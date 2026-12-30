import { benchProjects } from "../bench-projects";
import { buildPlanForProject } from "../build-plan-data";
import { japaneseBench } from "../japanese/BenchJapanese";
import { hardwareSteps } from "../japanese/HardwareSteps";
import { hardwareWarnings } from "../japanese/HardwareWarnings";

// Reminder emails, built only from catalog copy: the board, its steps and
// public links. A person's own title, idea and notes never reach us.

const SITE = "https://www.hackshop.dev";

export interface ReminderEmailInput {
  project_id: string;
  locale: "en" | "ja";
  device_id: string;
  source: string | null;
  done_steps: string[];
  email_token: string;
  sent_count: number;
}

export interface ReminderEmail {
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
}

function buildFor(input: ReminderEmailInput) {
  const plan = buildPlanForProject(input.device_id, input.source);
  if (!plan) return null;
  const ja = input.locale === "ja";
  const bench = benchProjects.find((item) => item.slug === input.source && item.device === input.device_id);
  const jaBench = ja && bench ? japaneseBench(bench) : null;
  const index = plan.steps.findIndex((step) => !input.done_steps.includes(step.id));
  const step = plan.steps[index];
  const warning = step?.id === "flash" ? plan.flash?.warning : undefined;
  return {
    name: jaBench?.title ?? plan.name,
    total: plan.steps.length,
    done: plan.steps.filter((item) => input.done_steps.includes(item.id)).length,
    next: step
      ? {
          id: step.id,
          number: index + 1,
          title: (ja && (jaBench?.steps[index]?.title ?? hardwareSteps[step.id]?.[0])) || step.title,
          detail: ja ? jaBench?.steps[index]?.text ?? hardwareSteps[step.id]?.[1] ?? "" : step.why,
          warning: ja ? (warning && hardwareWarnings[warning]) || null : warning ?? null,
        }
      : null,
  };
}

/** Opens the saved build at the next step. `board` lets another device offer the guide instead. */
export function reminderBuildUrl(input: Omit<ReminderEmailInput, "email_token" | "sent_count">): string {
  const next = buildFor({ ...input, email_token: "", sent_count: 0 })?.next;
  const anchor = next ? `#step-${next.number}` : "#build-status";
  return `${SITE}${input.locale === "ja" ? "/ja" : ""}/projects/${input.project_id}?board=${encodeURIComponent(input.device_id)}${anchor}`;
}

function actionUrl(action: "confirm" | "stop", input: ReminderEmailInput) {
  return `${SITE}/api/reminders/${action}?token=${input.email_token}${input.locale === "ja" ? "&lang=ja" : ""}`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function render(input: ReminderEmailInput, copy: {
  subject: string; heading: string; paragraphs: string[]; note?: string | null;
  button: { label: string; url: string }; after?: string; links?: Array<{ label: string; url: string }>;
  reason: string; stop: string;
}): ReminderEmail {
  const ja = input.locale === "ja";
  const stopUrl = actionUrl("stop", input);
  const contact = { label: ja ? "お問い合わせ" : "Contact us", url: `${SITE}${ja ? "/ja" : ""}/contact` };
  const p = (value: string, style = "") => `<p style="margin:0 0 14px;font-size:16px;line-height:1.65;${style}">${escapeHtml(value)}</p>`;
  const a = (link: { label: string; url: string }, color = "#c25e00") => `<a href="${escapeHtml(link.url)}" style="color:${color}">${escapeHtml(link.label)}</a>`;
  const html = `<!doctype html><html lang="${input.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:24px 12px;background:#f6f6f4;font-family:-apple-system,Segoe UI,Helvetica,Arial,'Hiragino Sans','Noto Sans JP',sans-serif;color:#111">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:24px">
<p style="margin:0 0 4px;color:#c25e00;font-size:12px;font-weight:700;letter-spacing:.08em">HACKSHOP</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.35">${escapeHtml(copy.heading)}</h1>
${copy.paragraphs.map((value) => p(value)).join("\n")}
${copy.note ? p(copy.note, "padding:12px 14px;border-left:3px solid #ff7a00;background:#fff6ee") : ""}
<p style="margin:22px 0"><a href="${escapeHtml(copy.button.url)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#ff7a00;color:#111;font-size:16px;font-weight:700;text-decoration:none">${escapeHtml(copy.button.label)}</a></p>
${copy.after ? p(copy.after, "color:#555;font-size:14px") : ""}
${copy.links?.length ? `<p style="margin:0 0 14px;font-size:14px;line-height:1.9">${copy.links.map((link) => a(link)).join("<br>")}</p>` : ""}
<p style="margin:24px 0 0;padding-top:14px;border-top:1px solid #eee;color:#666;font-size:12px;line-height:1.7">${escapeHtml(copy.reason)}<br>${a({ label: copy.stop, url: stopUrl }, "#666")} · ${a(contact, "#666")} · ${a({ label: "hackshop.dev", url: SITE + (ja ? "/ja" : "") }, "#666")}</p>
</div></body></html>`;
  const text = [
    copy.heading, "", ...copy.paragraphs.flatMap((value) => [value, ""]),
    ...(copy.note ? [copy.note, ""] : []),
    `${copy.button.label}: ${copy.button.url}`, "",
    ...(copy.after ? [copy.after, ""] : []),
    ...(copy.links ?? []).map((link) => `${link.label}: ${link.url}`),
    "", copy.reason, `${copy.stop}: ${stopUrl}`, `${contact.label}: ${contact.url}`,
  ].join("\n").replace(/\n{3,}/g, "\n\n");
  return {
    subject: copy.subject,
    html,
    text,
    headers: {
      "List-Unsubscribe": `<${stopUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

export function confirmationEmail(input: ReminderEmailInput): ReminderEmail | null {
  const build = buildFor(input);
  if (!build) return null;
  const url = actionUrl("confirm", input);
  return input.locale === "ja"
    ? render(input, {
        subject: `リマインダーの確認：${build.name}`,
        heading: "リマインダーを受け取りますか？",
        paragraphs: [
          `hackshop の製作ページで「${build.name}」のリマインダー登録に、このメールアドレスが入力されました。`,
          "登録すると、作業が2日ほど止まったときに次の工程をお知らせします。送信は最大3回で、完成にすると止まります。",
        ],
        button: { label: "リマインダーを受け取る", url },
        after: "心当たりがない場合は、このメールを無視してください。登録しない限り、リマインダーは送信されません。",
        reason: "製作ページで入力されたアドレスの確認のため、hackshop が送信しました。",
        stop: "今後受け取らない",
      })
    : render(input, {
        subject: `Confirm your build reminders: ${build.name}`,
        heading: "Want reminders for this build?",
        paragraphs: [
          `Someone entered this address on hackshop to get reminders for a ${build.name} build.`,
          "If that was you, confirm below. We'll email you the next step when the build goes quiet for about 2 days: three emails at most, and none once you mark it done.",
        ],
        button: { label: "Turn on reminders", url },
        after: "Not you? Ignore this email. We won't send reminders unless you confirm.",
        reason: "hackshop sent this once to check the address typed on a build page.",
        stop: "Don't email me",
      });
}

export function reminderEmail(input: ReminderEmailInput): ReminderEmail | null {
  const build = buildFor(input);
  if (!build) return null;
  const { next, name, done, total } = build;
  const ja = input.locale === "ja";
  const last = input.sent_count >= 3;
  const url = reminderBuildUrl(input);
  const guide = { label: ja ? "別の端末で開く場合は公開ガイドへ" : "On another device? Open the public guide", url: `${SITE}${ja ? "/ja" : ""}/build/${input.device_id}` };

  if (ja) {
    const progress = done > 0 ? `「${name}」は${total}工程のうち${done}工程が完了しています。` : `「${name}」の製作を始めてから、まだ完了した工程がありません。`;
    return render(input, {
      subject: !next ? `動作は確認できましたか？ ${name}` : last ? `最後のお知らせ：${name} の続き` : `次の工程：${next.title}（${name}）`,
      heading: next ? `次は工程${next.number}：${next.title}` : "動作は確認できましたか？",
      paragraphs: next
        ? [progress, next.id === "parts" ? `${next.detail}部品の到着待ちなら、届いてから続きを始めれば大丈夫です。` : next.detail].filter(Boolean)
        : [`「${name}」のすべての工程にチェックが入っています。実機で動いたら、進行状況を「完成」に変更してください。`],
      note: next?.warning,
      button: { label: next ? `工程${next.number}から続ける` : "進行状況を開く", url },
      after: "チェックの記録は、製作を始めたブラウザー（またはサインインしたアカウント）に保存されています。",
      links: [guide],
      reason: last ? "この製作についてのお知らせは、これで最後です。" : "製作ページでリマインダーを登録し、確認された方にお送りしています。",
      stop: "配信を停止する",
    });
  }
  const progress = done > 0 ? `You've checked off ${done} of ${total} steps on your ${name} build.` : `You started a ${name} build and haven't checked off a step yet.`;
  return render(input, {
    subject: !next ? `Did it work? ${name}` : last ? `Last reminder: pick up ${name}` : `Next step: ${next.title} (${name})`,
    heading: next ? `Next is step ${next.number}: ${next.title}` : "Did it work?",
    paragraphs: next
      ? [progress, next.detail, next.id === "parts" ? "Still waiting for a delivery? No rush, the checklist will be there when it arrives." : ""].filter(Boolean)
      : [`Every step of your ${name} build is checked off. If it runs on your device, set the build's status to Done.`],
    note: next?.warning,
    button: { label: next ? `Continue at step ${next.number}` : "Open my build", url },
    after: "Your checklist is saved in the browser where you started, or in your account if you signed in.",
    links: [guide],
    reason: last ? "This is the last reminder for this build." : "You're getting this because you asked for reminders on this build and confirmed your address.",
    stop: "Unsubscribe",
  });
}
