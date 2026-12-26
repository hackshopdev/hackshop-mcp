"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { SignInButton, useUser } from "@/components/auth/ClientAuth";
import ui from "@/components/ui.module.css";
import { track } from "@/lib/analytics";
import { clerkEnabled } from "@/lib/auth-config";
import { parseKit, partsTotal } from "@/lib/kits/parse";
import { costLabel, formatUsd, madeByLabel } from "@/lib/kits/present";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, KIT_LIMITS, STATUS_LABELS, type KitIssue } from "@/lib/kits/types";
import styles from "./kits.module.css";

const ERROR_TEXT: Record<string, string> = {
  rate_limited: "Too many tries in a short time. Wait a bit and try again.",
  daily_limit: "You can share 5 kits a day. Try again tomorrow.",
  sign_in_required: "Your session ended. Sign in again, then share.",
  kits_unavailable: "Kit sharing isn't switched on yet. Your kit.md is fine; try again later.",
  too_large: `Keep kit.md under ${KIT_LIMITS.kitChars.toLocaleString("en-US")} characters.`,
  invalid_json: "Something went wrong sending the form. Try again.",
};

function IssueList({ issues }: { issues: ReadonlyArray<KitIssue> }) {
  return (
    <ul className={styles.errors} aria-label="Problems to fix">
      {issues.slice(0, 30).map((issue, index) => (
        <li key={index}>
          {issue.field && issue.field !== "kit" && issue.field !== "body" ? <code>{issue.field}</code> : null}
          {issue.field && issue.field !== "kit" && issue.field !== "body" ? ": " : null}
          {issue.message}
        </li>
      ))}
      {issues.length > 30 ? <li>…and {issues.length - 30} more.</li> : null}
    </ul>
  );
}

export function KitForm() {
  const [text, setText] = useState("");
  const [serverIssues, setServerIssues] = useState<KitIssue[] | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const thanks = useRef<HTMLHeadingElement>(null);
  // The long form is gone after sharing, so bring the thank-you into view.
  useEffect(() => {
    if (status !== "done") return;
    thanks.current?.focus({ preventScroll: true });
    thanks.current?.scrollIntoView({ block: "center" });
  }, [status]);
  const deferred = useDeferredValue(text);
  const result = useMemo(() => (deferred.trim() ? parseKit(deferred) : null), [deferred]);

  if (status === "done") {
    return (
      <div className={styles.success} role="status" data-kit-submitted="">
        <h2 ref={thanks} tabIndex={-1}>Thanks, your kit is in</h2>
        <p>We&apos;ll review it and publish it soon. It shows up on the kits page once it&apos;s approved.</p>
        <div className={ui.actions}>
          <Link className={ui.btnPrimary} href="/kits">
            Back to kits
          </Link>
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={() => {
              setText("");
              setStatus("idle");
            }}
          >
            Share another
          </button>
        </div>
      </div>
    );
  }

  const submit = async () => {
    if (!result?.ok || status === "sending") return;
    setStatus("sending");
    setError(null);
    setServerIssues(null);
    try {
      const response = await fetch("/api/kits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kit_md: text }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        status?: string;
        error?: string;
        message?: string;
        errors?: KitIssue[];
      };
      if (response.ok && data.status === "pending") {
        track("kit_submitted", { parts: result.kit.header.parts.length, category: result.kit.header.category });
        setStatus("done");
        return;
      }
      if (data.error === "invalid_kit" && Array.isArray(data.errors)) setServerIssues(data.errors);
      else setError(data.message ?? ERROR_TEXT[data.error ?? ""] ?? "Could not share your kit. Try again.");
      setStatus("idle");
    } catch {
      setError("Could not reach hackshop. Check your connection and try again.");
      setStatus("idle");
    }
  };

  const issues = serverIssues ?? (result && !result.ok ? result.errors : null);
  const kit = result?.ok ? result.kit : null;
  const total = kit ? partsTotal(kit) : null;

  return (
    <div className={styles.formCard}>
      <label className={ui.field} htmlFor="kit-md">
        Paste your kit.md
        <textarea
          id="kit-md"
          className={ui.textarea}
          value={text}
          spellCheck={false}
          placeholder={"---\nformat: hackshop-kit/1\ntitle: …\n---\n\n## What it does\n…"}
          onChange={(event) => {
            setText(event.target.value);
            setServerIssues(null);
            setError(null);
          }}
          aria-describedby="kit-md-help"
        />
      </label>
      <p id="kit-md-help" className={`${ui.muted} ${ui.small}`} style={{ margin: "8px 0 0" }}>
        Checked as you paste, in your browser. {text.length.toLocaleString("en-US")} /{" "}
        {KIT_LIMITS.kitChars.toLocaleString("en-US")} characters.
      </p>

      {issues && issues.length > 0 ? <IssueList issues={issues} /> : null}

      {kit && total ? (
        <>
          <p className={styles.okLine} role="status">
            Looks good: the format checks pass and no secrets or personal details were found.
          </p>
          <div className={styles.preview} aria-label="Preview">
            <div className={ui.pillRow}>
              <span className={ui.pill}>{CATEGORY_LABELS[kit.header.category]}</span>
              <span className={ui.pill}>{DIFFICULTY_LABELS[kit.header.difficulty]}</span>
              <span className={ui.pill}>{STATUS_LABELS[kit.header.status]}</span>
            </div>
            <h3 style={{ marginTop: 10 }}>{kit.header.title}</h3>
            <p>{kit.header.summary}</p>
            <p className={ui.small}>
              {costLabel(kit.header)} · {kit.header.build_time} · by {madeByLabel(kit.header)} ·{" "}
              {kit.header.parts.length} {kit.header.parts.length === 1 ? "part" : "parts"} (priced parts add up to{" "}
              {formatUsd(total.required)}) · {kit.header.accounts.length}{" "}
              {kit.header.accounts.length === 1 ? "account" : "accounts"} · {kit.header.connections.length}{" "}
              {kit.header.connections.length === 1 ? "connection" : "connections"} · {kit.sections.length} sections
            </p>
          </div>
          {clerkEnabled ? <SubmitArea onSubmit={submit} sending={status === "sending"} /> : <NotAvailable />}
        </>
      ) : null}

      {error ? (
        <p className={ui.formError} role="alert" style={{ marginTop: 12, color: "#ffd2ab" }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function NotAvailable() {
  return (
    <div className={styles.signIn}>
      <p>Sign-in is not available right now, so kits can&apos;t be shared yet. Your kit.md is valid; keep it for later.</p>
    </div>
  );
}

function SubmitArea({ onSubmit, sending }: { onSubmit: () => void; sending: boolean }) {
  const { isLoaded, isSignedIn } = useUser();
  if (!isLoaded) return <p className={ui.muted}>Loading…</p>;
  if (!isSignedIn) {
    return (
      <div className={styles.signIn}>
        <p>Sign in to share it. Kits are public once approved, and signing in keeps spam out.</p>
        <SignInButton mode="modal">
          <button
            type="button"
            className={ui.btnPrimary}
            onClick={() => track("sign_in_clicked", { surface: "kit_submit" })}
          >
            Sign in to share
          </button>
        </SignInButton>
      </div>
    );
  }
  return (
    <div className={ui.actions} style={{ marginTop: 16 }}>
      <button type="button" className={ui.btnPrimary} onClick={onSubmit} disabled={sending}>
        {sending ? "Sharing…" : "Share this kit"}
      </button>
      <span className={`${ui.muted} ${ui.small}`}>We review every kit before it goes live.</span>
    </div>
  );
}
