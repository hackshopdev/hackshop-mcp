"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { SignInButton, useUser } from "@/components/auth/ClientAuth";
import ui from "@/components/ui.module.css";
import { track } from "@/lib/analytics";
import { clerkEnabled } from "@/lib/auth-config";
import { parseKit, partsTotal, readKitFile } from "@/lib/kits/parse";
import { costLabel, formatUsd, madeByLabel } from "@/lib/kits/present";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, KIT_LIMITS, STATUS_LABELS, type KitIssue } from "@/lib/kits/types";
import styles from "./kits.module.css";

const ERROR_TEXT: Record<string, string> = {
  rate_limited: "Too many tries in a short time. Wait a bit and try again.",
  daily_limit: "You can share 5 kits a day. Try again tomorrow.",
  sign_in_required: "Your session ended. Sign in again, then share.",
  kits_unavailable: "Kit sharing is unavailable right now. Keep your kit.md and try again later.",
  too_large: `Keep kit.md under ${KIT_LIMITS.kitChars.toLocaleString("en-US")} characters.`,
  format: "Choose a plain UTF-8 Markdown file ending in .md or .markdown.",
  empty: "This file is empty. Choose a kit with some text.",
  read: "Couldn’t read that file. You can paste the text instead.",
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
  const [reading, setReading] = useState(false);
  const [method, setMethod] = useState<"editor" | "file">("editor");
  const validated = useRef(false);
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

  const current = text === deferred && !reading;
  useEffect(() => {
    if (!current || !result?.ok || validated.current) return;
    validated.current = true;
    track("kit_validated", { method });
  }, [current, result, method]);

  async function openFile(file: File) {
    if (text || reading || status !== "idle") return;
    setReading(true);
    setError(null);
    track("kit_file_selected");
    const selection = await readKitFile(file);
    setReading(false);
    if (!selection.ok) {
      track("kit_file_rejected", { reason: selection.error });
      setError(ERROR_TEXT[selection.error]);
      return;
    }
    setMethod("file");
    setText(selection.text);
    setServerIssues(null);
    track("kit_file_loaded");
  }

  if (status === "done") {
    return (
      <div className={styles.success} role="status" data-kit-submitted="">
        <h2 ref={thanks} tabIndex={-1}>Your kit is awaiting review</h2>
        <p>If approved, it will appear on the starter kits page.</p>
        <div className={ui.actions}>
          <Link className={ui.btnPrimary} href="/kits">
            Back to kits
          </Link>
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={() => {
              setText("");
              setMethod("editor");
              validated.current = false;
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
    if (!current || !result?.ok || status !== "idle") return;
    setStatus("sending");
    track("kit_submit_started", { method });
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
        track("kit_submitted", { method, parts: result.kit.header.parts.length, category: result.kit.header.category });
        setStatus("done");
        return;
      }
      track("kit_submit_failed", { method, reason: response.status === 429 ? "limit" : response.status === 401 ? "auth" : response.status >= 500 ? "server" : "invalid" });
      if (data.error === "invalid_kit" && Array.isArray(data.errors)) setServerIssues(data.errors);
      else setError(data.message ?? ERROR_TEXT[data.error ?? ""] ?? "Could not share your kit. Try again.");
      setStatus("idle");
    } catch {
      track("kit_submit_failed", { method, reason: "network" });
      setError("Could not reach hackshop. Check your connection and try again.");
      setStatus("idle");
    }
  };

  const issues = current ? serverIssues ?? (result && !result.ok ? result.errors : null) : null;
  const kit = current && result?.ok ? result.kit : null;
  const total = kit ? partsTotal(kit) : null;

  return (
    <div className={`${styles.formCard} ph-no-capture ph-mask`}>
      <div className={styles.importRow}>
        <label htmlFor="kit-file">Open a Markdown file</label>
        <input
          id="kit-file"
          type="file"
          accept=".md,.markdown"
          aria-describedby="kit-import-note"
          disabled={reading || Boolean(text) || status === "sending"}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void openFile(file);
          }}
        />
        <p id="kit-import-note" role="status">
          {reading ? "Reading on this device…" : text
            ? "Clear the editor before opening another file."
            : "The file stays on this device. Only the text is sent when you choose Share this kit."}
        </p>
      </div>
      <label className={ui.field} htmlFor="kit-md">
        Paste your kit.md
        <textarea
          id="kit-md"
          className={ui.textarea}
          readOnly={reading || status === "sending"}
          value={text}
          spellCheck={false}
          placeholder={"---\nformat: hackshop-kit/1\ntitle: …\n---\n\n## What it does\n…"}
          onChange={(event) => {
            if (!event.target.value) {
              setMethod("editor");
              validated.current = false;
            }
            setText(event.target.value);
            setServerIssues(null);
            setError(null);
          }}
          aria-describedby="kit-md-help"
          aria-invalid={Boolean(issues?.length)}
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
            Format checks passed. Review the preview and remove any personal details or secrets before sharing.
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
      <p>Sign-in is unavailable right now. Your kit.md passes the format checks. Keep a copy to share later.</p>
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
