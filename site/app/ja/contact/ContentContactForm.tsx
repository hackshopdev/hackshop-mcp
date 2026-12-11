"use client";

import { useState, type FormEvent } from "react";
import ui from "@/components/ui.module.css";

const errors: Record<string, string> = {
  invalid_message: "本文は10〜5,000文字で入力してください。",
  invalid_email: "返信用メールアドレスの形式を確認してください。",
  rate_limited: "送信回数の上限に達しました。しばらく時間をおいてからお試しください。",
  contact_not_configured: "現在、お問い合わせを受け付けられません。",
  email_not_configured: "現在、お問い合わせを受け付けられません。",
};
export function ContentContactForm() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError("");
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      if (res.ok) {
        form.reset();
        setSent(true);
      } else {
        const failure = await res.json();
        setError(errors[failure.error] ?? "送信できませんでした。時間をおいて再度お試しください。");
      }
    } catch {
      setError("送信できませんでした。接続を確認して再度お試しください。");
    } finally {
      setSending(false);
    }
  }
  return <form className={ui.form} onSubmit={submit}>
    <label className={ui.field}>お名前（任意）<input className={ui.input} name="name" autoComplete="name" maxLength={120}/></label>
    <label className={ui.field}>メールアドレス（返信を希望する場合）<input className={ui.input} type="email" name="email" autoComplete="email" maxLength={254}/></label>
    <label className={ui.field}>お問い合わせ内容（10〜5,000文字）<textarea className={ui.textarea} required minLength={10} maxLength={5000} name="message" rows={7}/></label>
    <label className={ui.formTrap} aria-hidden="true">会社名<input name="company" tabIndex={-1} autoComplete="off"/></label>
    <button className={ui.btnPrimary} type="submit" disabled={sending || sent}>{sending ? "送信中…" : sent ? "送信済み" : "メッセージを送信"}</button>
    <p role="status" className={error ? ui.formError : ui.formStatus}>{error || (sent ? "お問い合わせを送信しました。" : "")}</p>
  </form>;
}
