"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { observeGuide } from "./use-cases/GuideTracking";
import type { Project } from "@/lib/projects/types";
import { rememberReminder, reminderFor, watchReminder, type ReminderRecord, type ReminderStatus } from "@/lib/reminders/client";
import { guideSource } from "@/lib/reminders/request";
import styles from "./BuildReminder.module.css";

const COPY = {
  en: {
    title: "Email reminders",
    invite: "Set up email reminders",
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
    title: "メールでのお知らせ",
    invite: "続きの手順をメールで受け取る",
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

type Props = {
  project: Pick<Project, "id" | "checklist" | "status" | "source" | "device_ids">;
  stepIds: string[];
  locale: "en" | "ja";
};

/** Keep form state and in-flight requests scoped to one saved build. */
export function BuildReminder(props: Props) {
  return <ReminderForm key={props.project.id} {...props} />;
}

function ReminderForm({ project, stepIds, locale }: Props) {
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
  const progress = useRef<ReturnType<typeof watchReminder> | null>(null);
  const mounted = useRef(false);
  const invite = useRef<HTMLElement>(null);
  const latest = useRef({ doneKey, finished });

  // Read after mount: the server can't know what this browser stores.
  useEffect(() => {
    mounted.current = true;
    setRecord(reminderFor(project.id));
    return () => { mounted.current = false; };
  }, [project.id]);

  // Tell the reminder what is ticked, so it names the right step or stops.
  const token = record?.token;
  useEffect(() => {
    if (!token) return;
    const watcher = watchReminder(project.id, token, (next) => {
      if (!next) {
        setMessage({ text: copy.offFailed, error: true });
        return;
      }
      setStatus(next);
      if (next === "stopped" || next === "none") setRecord(null);
    });
    progress.current = watcher;
    return () => {
      progress.current = null;
      watcher.dispose();
    };
  }, [token, project.id, copy.offFailed]);

  useEffect(() => {
    latest.current = { doneKey, finished };
    progress.current?.update(doneKey ? doneKey.split(",") : [], finished);
  }, [token, doneKey, finished, copy.offFailed]);

  // An offer, opening the form, a server response and confirmation are separate.
  const offering = !record && !finished && stepIds.length > 0;
  useEffect(() => {
    if (offering) return observeGuide(invite.current, () => track("build_reminder_offered", { locale }));
  }, [locale, offering]);

  if (!stepIds.length || (finished && !(record && message?.error))) return null;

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
          source: guideSource(project.device_ids[0], project.source), done, locale, company,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { token?: string; to?: string; status?: ReminderStatus; error?: string };
      if (!response.ok || !data.token) {
        const reason = data.error === "invalid_email" ? "invalid" : data.error === "rate_limited" ? "limited" : "unavailable";
        track("build_reminder_form_failed", { locale, reason });
        const text = reason === "invalid" ? copy.invalid : reason === "limited" ? copy.limited : copy.failed;
        setMessage({ text, error: true });
        return;
      }
      const saved = { token: data.token, to: data.to ?? "" };
      if (!mounted.current) {
        const last = latest.current;
        rememberReminder(project.id, saved, { done: last.doneKey ? last.doneKey.split(",") : [], finished: last.finished });
        return;
      }
      rememberReminder(project.id, saved);
      setRecord(saved);
      setStatus(data.status ?? "pending");
      setEmail("");
      track("build_reminder_form_sent", { locale });
    } catch {
      track("build_reminder_form_failed", { locale, reason: "network" });
      setMessage({ text: copy.failed, error: true });
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    if (!record || !progress.current) return;
    setBusy(true);
    const next = await progress.current.stop(finished ? "finished" : "turned_off", finished ? done : undefined);
    setBusy(false);
    if (!next) return;
    setMessage({ text: copy.turnedOff, error: false });
    track("build_reminder_turned_off", { locale });
  }

  return (
    <section className={record ? styles.box : styles.offer} aria-labelledby={`${inputId}-title`} data-testid="build-reminder">
      {record && <h2 id={`${inputId}-title`}>{finished ? copy.off : copy.title}</h2>}
      {record ? (
        <div className={styles.on} data-private="">
          {!finished && <p role="status">{status === "active" ? copy.active(record.to) : copy.pending(record.to)}</p>}
          <button type="button" className={styles.quiet} disabled={busy} onClick={() => void turnOff()}>{copy.off}</button>
        </div>
      ) : (
        <details onToggle={event => {
          if (event.currentTarget.open) track("build_reminder_expanded", { locale });
        }}>
          <summary ref={invite} id={`${inputId}-title`}>{copy.invite}</summary>
          <div className={styles.fields}>
            <p>{copy.body} <Link href={locale === "ja" ? "/ja/privacy" : "/privacy"}>{copy.privacy}</Link></p>
            <form data-private="" className={styles.form} onSubmit={submit} noValidate>
              <label className={styles.trap} aria-hidden="true">
                Company
                <input type="text" name="company" tabIndex={-1} autoComplete="off" value={company} onChange={(event) => setCompany(event.target.value)} />
              </label>
              <input type="email" name="email" required autoComplete="email" placeholder="you@example.com" aria-label={copy.label}
                aria-describedby={message ? `${inputId}-message` : undefined}
                value={email} disabled={busy} onChange={(event) => setEmail(event.target.value)} />
              <button type="submit" disabled={busy}>{busy ? copy.busy : copy.button}</button>
            </form>
          </div>
        </details>
      )}
      {message && <p id={`${inputId}-message`} role={message.error ? "alert" : "status"} className={message.error ? styles.error : undefined}>{message.text}</p>}
    </section>
  );
}
