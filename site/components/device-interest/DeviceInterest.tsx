"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { SignInButton, useUser } from "@/components/auth/ClientAuth";
import { track } from "@/lib/analytics";
import { clerkEnabled } from "@/lib/auth-config";
import { isCounts, type Counts, type Interest } from "@/lib/device-interest/types";
import { useDeviceInterests } from "./useDeviceInterests";
import styles from "./interest.module.css";

type Props = { deviceId: string; locale: "en" | "ja"; onSignIn?: () => void };

export function DeviceInterest(props: Props) {
  const { userId } = useUser();
  return <Choices key={`${props.deviceId}/${userId ?? ""}`} {...props} />;
}

function Choices({ deviceId, locale, onSignIn }: Props) {
  const ja = locale === "ja";
  const hint = useId();
  const { choices, pending, loading, unavailable, qa, account, save, retry, countsRevision } = useDeviceInterests();
  const mine = choices.get(deviceId);
  const saving = pending.has(deviceId);
  const [counts, setCounts] = useState<Counts | "loading" | "unavailable">("loading");
  const reading = useRef<AbortController | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<"limit" | "save" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    reading.current = controller;
    async function read() {
      try {
        const response = await fetch(`/api/devices/${encodeURIComponent(deviceId)}/interest`, {
          cache: "no-store", signal: controller.signal,
        });
        const data = response.ok && await response.json();
        if (!isCounts(data)) throw new Error("invalid_counts");
        if (!controller.signal.aborted) setCounts(data);
      } catch {
        if (!controller.signal.aborted) setCounts(previous => previous === "loading" ? "unavailable" : previous);
      }
    }
    void read();
    return () => controller.abort();
  }, [deviceId, attempt, countsRevision]);

  async function choose(choice: Interest) {
    setError(null);
    try {
      const totals = await save(deviceId, mine === choice ? null : choice);
      if (totals) {
        // A slower public read must not overwrite fresher confirmed totals.
        reading.current?.abort();
        setCounts(totals);
      }
      if (!qa) track("device_interest_changed", { locale, synced: !!totals });
    } catch (failure) {
      const limited = failure instanceof Error && failure.message === "rate_limited";
      setError(limited ? "limit" : "save");
      if (!qa) track("device_interest_error", { locale, account, rate_limited: limited });
    }
  }

  const note = qa
    ? (ja ? "テスト中。選択はこのタブのみに保存されます。" : "QA mode. Choices stay in this tab.")
    : account
      ? (ja ? "選択はアカウントに保存され、人数だけが公開されます。" : "Choices sync to your account. Only totals are public.")
      : (ja ? "選択はこのブラウザに保存されます。人数は会員のみです。" : "Choices stay in this browser. Totals count members only.");
  const message = unavailable
    ? (ja ? "選択を読み込めませんでした。" : "Couldn’t load your choices.")
    : error === "limit"
      ? (ja ? "しばらくしてからお試しください。" : "Too many changes. Try again later.")
      : error
        ? (ja ? "保存を確認できませんでした。" : "Couldn’t confirm your change.")
        : counts === "unavailable"
          ? (ja ? "人数を読み込めませんでした。" : "Counts unavailable.") : null;

  return <div className={`${styles.root} ph-no-capture ph-mask`} data-private>
    <div role="group" className={styles.options} aria-busy={saving || loading}
      aria-label={ja ? "このデバイスの選択" : "Your device list"} aria-describedby={hint}>
      {(["own", "want"] as const).map(choice => {
        const label = choice === "own" ? (ja ? "持っている" : "I own this") : (ja ? "欲しい" : "I want this");
        const active = mine === choice;
        return <button key={choice} className={styles.choice} type="button" aria-pressed={active}
          disabled={loading || saving || unavailable} onClick={() => void choose(choice)}>
          <span>{active && <span aria-hidden>✓ </span>}{label}</span>
          <span className={styles.count}>{typeof counts === "object"
            ? <>{counts[choice].toLocaleString(locale)}<span className="sr-only">{ja ? "人" : counts[choice] === 1 ? " member" : " members"}</span></>
            : <span aria-hidden>–</span>}</span>
        </button>;
      })}
    </div>
    <p id={hint} className={styles.note}>
      {loading ? (ja ? "読み込み中…" : "Loading…") : note}{" "}
      {!loading && !qa && !account && clerkEnabled && <SignInButton mode="modal">
        <button className={styles.link} type="button" onClick={onSignIn}>{ja ? "ログイン" : "Sign in"}</button>
      </SignInButton>}
      {!loading && !qa && !account && clerkEnabled && mine && (ja ? "後に再選択すると集計に加わります。" : " and choose again to count.")}
    </p>
    <div className={styles.footer}>
      <Link href={ja ? "/ja/inventory" : "/inventory"} prefetch={false} className={styles.link}>
        {ja ? "非公開の在庫は別管理です" : "Manage private inventory separately"}
      </Link>
      <span role="status">{saving ? (ja ? "保存中…" : "Saving…") : mine && (ja ? "再タップで解除" : "Select again to remove")}</span>
    </div>
    {message && <div role="alert" className={styles.error}>{message}{" "}
      {error !== "limit" && <button type="button" className={styles.link} onClick={() => {
        setError(null);
        if (unavailable || account) void retry();
        // The account refresh already invalidates public totals on success.
        if (!account) {
          setCounts("loading");
          setAttempt(value => value + 1);
        }
      }}>{ja ? "再読み込み" : "Reload"}</button>}
    </div>}
  </div>;
}
