"use client";

import { useId, useState } from "react";
import { track } from "@/lib/analytics";
import type { BuildGuideKind } from "@/lib/build-guide";
import styles from "./EmailBuildChecklist.module.css";

export function EmailBuildChecklist({
  deviceId,
  deviceName,
  kind,
  uiSurface = "model_page",
  className,
  locale = "en",
}: {
  deviceId: string;
  deviceName?: string;
  kind?: BuildGuideKind;
  uiSurface?: string;
  className?: string;
  locale?: "en" | "ja";
}) {
  const ja = locale === "ja";
  const checklist = kind === "flash" ? "parts list & flash checklist"
    : kind === "setup" ? "parts list & setup checklist"
    : kind === "research" ? "device checklist"
    : "build checklist";
  const contents = kind === "flash" ? "parts, safety checks and flash steps"
    : kind === "setup" ? "parts and setup commands"
    : kind === "research" ? "model references and seller links"
    : "parts list and build plan";
  const inputId = useId();
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setStatus("error");
      setMessage(ja ? "メールアドレスを入力してください。" : "Enter an email address first.");
      return;
    }

    setStatus("sending");
    setMessage(null);

    try {
      const response = await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmed,
          device_id: deviceId,
          ui_surface: uiSurface,
          company,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { to?: string; error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "email_failed");
      }
      setStatus("sent");
      setMessage(ja ? "送信しました。受信トレイをご確認ください。" : `Sent to ${data.to ?? "your email"}. Check your inbox for the ${checklist}.`);
      track("checklist_emailed", { device_id: deviceId, ui_surface: uiSurface });
    } catch (err) {
      setStatus("error");
      const code = err instanceof Error ? err.message : "email_failed";
      if (code === "invalid_email") {
        setMessage(ja ? "メールアドレスの形式を確認してください。" : "That doesn't look like a valid email address.");
      } else if (code === "rate_limited") {
        setMessage(ja ? "送信回数の上限に達しました。1時間後に再度お試しいただくか、下のリンクから手順を開いてください。" : "Too many checklist emails right now. Try again in an hour, or download build.md below.");
      } else {
        setMessage(ja ? "送信できませんでした。下のリンクから手順を開けます。" : "Couldn't send the email right now. You can download build.md below instead.");
      }
    }
  };

  return (
    <section
      className={`${styles.box} ${className ?? ""}`}
      aria-labelledby={`${inputId}-title`}
      data-testid="email-build-checklist"
    >
      <div className={styles.head}>
        <h2 id={`${inputId}-title`} className={styles.title}>
          {ja ? "製作チェックリストをメールで受け取る" : `Email me this ${checklist}`}
        </h2>
        <p className={styles.sub}>
          {ja ? "部品リストと製作プランを英語でお送りします。アカウント登録は不要です。" : <>Get the {contents} for {deviceName ?? "this device"} in one email. No account needed.</>}
        </p>
      </div>

      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.trap} aria-hidden="true">
          Company
          <input
            type="text"
            name="company"
            tabIndex={-1}
            autoComplete="off"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
          />
        </label>
        <input
          id={inputId}
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          aria-label={ja ? "送信先メールアドレス" : `Email address for the ${checklist}`}
          className={styles.input}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={status === "sending"}
        />
        <button type="submit" className={styles.button} disabled={status === "sending"}>
          {status === "sending" ? (ja ? "送信中…" : "Sending…") : status === "sent" ? (ja ? "もう一度送る" : "Send again") : (ja ? "メールで受け取る" : "Email checklist")}
        </button>
      </form>

      <div className={styles.foot}>
        {message ? (
          <p className={status === "error" ? styles.statusErr : styles.statusOk} role="status" aria-live="polite">
            {message}
          </p>
        ) : null}
        <a className={styles.altLink} href={`/build/${deviceId}/build.md`}>
          {ja ? "ビルド手順を直接開く（英語）" : "Or open build.md directly"}
        </a>
      </div>
    </section>
  );
}
