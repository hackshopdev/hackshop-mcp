"use client";

import { useId, useState } from "react";
import { track } from "@/lib/analytics";
import styles from "./EmailBuildChecklist.module.css";

export function EmailBuildChecklist({
  deviceId,
  deviceName,
  uiSurface = "model_page",
  className,
}: {
  deviceId: string;
  deviceName?: string;
  uiSurface?: string;
  className?: string;
}) {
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
      setMessage("Enter an email address first.");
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
      setMessage(`Sent to ${data.to ?? "your email"}. Check your inbox for the parts list and flash checklist.`);
      track("checklist_emailed", { device_id: deviceId, ui_surface: uiSurface });
    } catch (err) {
      setStatus("error");
      const code = err instanceof Error ? err.message : "email_failed";
      if (code === "invalid_email") {
        setMessage("That doesn't look like a valid email address.");
      } else if (code === "rate_limited") {
        setMessage("Too many checklist emails right now. Try again in an hour, or download build.md below.");
      } else {
        setMessage("Couldn't send the email right now. You can download build.md below instead.");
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
          Email me this parts list &amp; flash checklist
        </h2>
        <p className={styles.sub}>
          Get the seller links, preflight warnings, and flash steps for {deviceName ?? "this board"} in one email. No
          account needed.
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
          aria-label="Email address for parts list and flash checklist"
          className={styles.input}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={status === "sending"}
        />
        <button type="submit" className={styles.button} disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : status === "sent" ? "Send again" : "Email checklist"}
        </button>
      </form>

      <div className={styles.foot}>
        {message ? (
          <p className={status === "error" ? styles.statusErr : styles.statusOk} role="status" aria-live="polite">
            {message}
          </p>
        ) : null}
        <a className={styles.altLink} href={`/build/${deviceId}/build.md`}>
          Or open build.md directly
        </a>
      </div>
    </section>
  );
}
