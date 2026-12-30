"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { track } from "@/lib/analytics";
import type { Project } from "@/lib/projects/types";
import { forgetReminder, rememberReminder, reminderFor, sendProgress, type ReminderRecord, type ReminderStatus } from "@/lib/reminders/client";
import styles from "./BuildReminder.module.css";

const COPY = {
  en: {
    title: "Get reminders for this build",
    body: "We'll email you the next step if the build goes quiet for about 2 days. Three emails at most, none once it's done, and you can unsubscribe any time.",
    label: "Email address for build reminders",
    button: "Email me reminders",
    busy: "Sending…",
    privacy: "Privacy",
    pending: (to: string) => `Check ${to} and press Turn on reminders in our email. Nothing else is sent until you do.`,
    active: (to: string) => `Reminders are on for ${to}.`,
    off: "Turn off",
    turnedOff: "Reminders are off for this build.",
    offFailed: "Couldn't turn them off. Try again, or use the unsubscribe link in the email.",
    invalid: "That doesn't look like an email address.",
    limited: "Too many emails to that address today. Try again tomorrow.",
    failed: "Couldn't send the email. Try again in a minute.",
  },
  ja: {
    title: "続きをメールでお知らせ",
    body: "作業が2日ほど止まったら、次の工程をメールでお知らせします。最大3回で、完成にすると止まり、いつでも配信を停止できます。",
    label: "リマインダーの送信先メールアドレス",
    button: "リマインダーを登録",
    busy: "送信中…",
    privacy: "プライバシー",
    pending: (to: string) => `${to} に確認メールを送りました。メール内の「リマインダーを受け取る」を押すと登録が完了します。`,
    active: (to: string) => `${to} にリマインダーを送ります。`,
    off: "停止する",
    turnedOff: "この製作のリマインダーを停止しました。",
    offFailed: "停止できませんでした。もう一度お試しいただくか、メール内の配信停止リンクをご利用ください。",
    invalid: "メールアドレスの形式を確認してください。",
    limited: "このアドレスへの送信回数が本日の上限に達しました。明日もう一度お試しください。",
    failed: "送信できませんでした。少し時間をおいてお試しください。",
  },
} as const;

/** Opt-in reminders for one saved build. Only step ids and the board leave the page, never the title, idea or notes. */
export function BuildReminder({ project, stepIds, locale }: {
  project: Pick<Project, "id" | "checklist" | "status" | "source" | "device_ids">;
  stepIds: string[];
  locale: "en" | "ja";
}) {
  const copy = COPY[locale];
  const inputId = useId();
  const [record, setRecord] = useState<ReminderRecord | null>(null);
  const [status, setStatus] = useState<ReminderStatus>("none");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const finished = project.status === "done";
  const done = stepIds.filter((id) => project.checklist[id] === true);
  const doneKey = done.join(",");

  // Read after mount: the server can't know what this browser stores.
  useEffect(() => {
    setRecord(reminderFor(project.id));
  }, [project.id]);

  // Tell the reminder what is ticked, so it names the right step or stops.
  const token = record?.token;
  useEffect(() => {
    if (!token) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const next = await sendProgress(token, { done: doneKey ? doneKey.split(",") : [], ...(finished && { stop: "finished" as const }) });
      if (next === "stopped" || next === "none") forgetReminder(project.id);
      if (!active || !next) return;
      setStatus(next);
      if (next === "stopped" || next === "none") setRecord(null);
    }, 1200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [token, doneKey, finished, project.id]);

  if (finished || !stepIds.length) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(), project_id: project.id, device_id: project.device_ids[0],
          source: project.source, done, locale, company,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { token?: string; to?: string; status?: ReminderStatus; error?: string };
      if (!response.ok || !data.token) {
        const text = data.error === "invalid_email" ? copy.invalid : data.error === "rate_limited" ? copy.limited : copy.failed;
        setMessage({ text, error: true });
        return;
      }
      const saved = { token: data.token, to: data.to ?? "" };
      rememberReminder(project.id, saved);
      setRecord(saved);
      setStatus(data.status ?? "pending");
      setEmail("");
      track("build_reminder_form_sent", { locale });
    } catch {
      setMessage({ text: copy.failed, error: true });
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    if (!record) return;
    setBusy(true);
    const next = await sendProgress(record.token, { stop: "turned_off" });
    setBusy(false);
    if (!next) {
      setMessage({ text: copy.offFailed, error: true });
      return;
    }
    forgetReminder(project.id);
    setRecord(null);
    setMessage({ text: copy.turnedOff, error: false });
    track("build_reminder_turned_off", { locale });
  }

  return (
    <section className={styles.box} aria-labelledby={`${inputId}-title`} data-testid="build-reminder">
      <h2 id={`${inputId}-title`}>{copy.title}</h2>
      {record ? (
        <div className={styles.on}>
          <p role="status">{status === "active" ? copy.active(record.to) : copy.pending(record.to)}</p>
          <button type="button" className={styles.quiet} disabled={busy} onClick={() => void turnOff()}>{copy.off}</button>
        </div>
      ) : (
        <>
          <p>{copy.body} <Link href={locale === "ja" ? "/ja/privacy" : "/privacy"}>{copy.privacy}</Link></p>
          <form className={styles.form} onSubmit={submit} noValidate>
            <label className={styles.trap} aria-hidden="true">
              Company
              <input type="text" name="company" tabIndex={-1} autoComplete="off" value={company} onChange={(event) => setCompany(event.target.value)} />
            </label>
            <input type="email" name="email" required autoComplete="email" placeholder="you@example.com" aria-label={copy.label}
              aria-describedby={message ? `${inputId}-message` : undefined}
              value={email} disabled={busy} onChange={(event) => setEmail(event.target.value)} />
            <button type="submit" disabled={busy}>{busy ? copy.busy : copy.button}</button>
          </form>
        </>
      )}
      {message && <p id={`${inputId}-message`} role={message.error ? "alert" : "status"} className={message.error ? styles.error : undefined}>{message.text}</p>}
    </section>
  );
}
