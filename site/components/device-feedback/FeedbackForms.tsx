"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { SignInButton, useUser } from "@/components/auth/ClientAuth";
import { clerkEnabled } from "@/lib/auth-config";
import { track } from "@/lib/analytics";
import { BuildReportFields, ReportDetails, noteTooLong } from "../device-builds/BuildReport";
import type { BuildReport } from "@/lib/device-builds/report";
import reports from "../device-builds/report.module.css";
import type { ReviewPage } from "@/lib/device-feedback/validation";
import { matchesActiveAccount } from "@/lib/device-interest/session";
import styles from "./devices.module.css";

type Locale = "en" | "ja";
function Gate({ locale, label, path }: { locale: Locale; label: string; path?: string }) {
  if (!clerkEnabled) return <p>{locale === "ja" ? "ログインは現在利用できません。" : "Sign-in is currently unavailable."}</p>;
  return <SignInButton forceRedirectUrl={path}><button className={styles.button}>{label}</button></SignInButton>;
}

async function save(url: string, data: unknown, locale: Locale) {
  const ja = locale === "ja";
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (response.ok) {
    const result = await response.json().catch(() => null);
    if (result?.[url.endsWith("/reviews") ? "saved" : "received"] === true && !result.error) return;
    throw new Error(ja ? "保存を確認できません。再読み込みしてご確認ください。" : "Could not confirm the save. Refresh to check before retrying.");
  }
  if (response.status === 401) throw new Error(ja ? "もう一度ログインしてください。" : "Please sign in again.");
  if (response.status === 429) throw new Error(ja ? "時間をおいてもう一度お試しください。" : "Please wait before submitting again.");
  if (response.status === 400) throw new Error(ja ? "入力内容や確認日を見直してください。本文にリンク、連絡先、宣伝文は含めないでください。" : "Check the fields and test date. Keep links, contact details and promotional text out of your notes.");
  throw new Error(ja ? "保存できませんでした。再度お試しください。" : "Could not save. Please try again.");
}
function failure(error: unknown, ja: boolean) {
  return error instanceof TypeError ? (ja ? "接続を確認して再度お試しください。" : "Check your connection and try again.") : (error as Error).message;
}

// A direct Clerk account switch can leave isSignedIn true. Key the whole
// editor, including pending reads and status messages, to the settled session.
// React keeps this key local. Neither form posts an account identifier.
function useFeedbackOwner() {
  const { isLoaded, isSignedIn, userId } = useUser();
  const owner = isLoaded && isSignedIn && userId && matchesActiveAccount(userId) ? userId : null;
  const canEdit = useCallback(() => !!owner && matchesActiveAccount(owner), [owner]);
  return { owner, canEdit };
}

export function DeviceReviews({ id, locale }: { id: string; locale: Locale }) {
  const { owner, canEdit } = useFeedbackOwner();
  return <ReviewPanel key={`${id}/${owner ?? ""}`} id={id} locale={locale} canEdit={canEdit} />;
}

function ReviewPanel({ id, locale, canEdit }: { id: string; locale: Locale; canEdit: () => boolean }) {
  const isSignedIn = canEdit();
  const ja = locale === "ja";
  const url = "/api/devices/" + encodeURIComponent(id) + "/reviews";
  const [page, setPage] = useState(0);
  const [data, setData] = useState<ReviewPage | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, reload] = useState(0);
  const [rating, setRating] = useState("");
  const [body, setBody] = useState("");
  const [report, setReport] = useState<BuildReport | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [hasReview, setHasReview] = useState(false);
  const [mineRevision, retryMine] = useState(0);
  const [mineReady, setMineReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoadFailed(false); setData(null);
    fetch(url + "?page=" + page, { signal: controller.signal }).then(r => {
      if (!r.ok) throw new Error();
      return r.json();
    }).then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [url, page, revision]);

  useEffect(() => {
    const controller = new AbortController();
    setMineReady(false); setHasReview(false); setRating(""); setBody(""); setReport(null); setMessage("");
    if (canEdit()) fetch(url + "?mine=1", { signal: controller.signal, cache: "no-store" }).then(async res => {
      if (!res.ok) throw new Error();
      const { review } = await res.json();
      if (controller.signal.aborted || !canEdit()) return;
      if (review) { setHasReview(true); setRating(String(review.rating)); setBody(review.body); setReport(review.report ?? null); }
      setMineReady(true);
    }).catch(() => { if (!controller.signal.aborted) setMessage(ja ? "自分の評価を読み込めませんでした。" : "Could not load your existing rating."); });
    return () => controller.abort();
  }, [url, canEdit, ja, mineRevision]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit() || saving || !mineReady || noteTooLong(body, report)) return;
    setSaving(true); setMessage("");
    try {
      await save(url, { rating: Number(rating), body, report: report ?? undefined }, locale);
      if (!canEdit()) return;
      if (report) track("device_report_submitted", { device_id: id, locale, kind: "text", status: "saved" });
      setHasReview(true); setMessage(ja ? "評価を保存しました。" : "Rating saved.");
      setPage(0); reload(v => v + 1);
    } catch (err) { setMessage(failure(err, ja)); }
    finally { setSaving(false); }
  }
  async function remove() {
    if (!window.confirm(ja ? "自分の評価とレビューを削除しますか？" : "Remove your rating and review?")) return;
    if (!canEdit()) return;
    setSaving(true);
    try {
      const result = await fetch(url, { method: "DELETE" });
      if (!result.ok || (await result.json().catch(() => null))?.removed !== true)
        throw new Error(ja ? "削除できませんでした。" : "Could not remove your review.");
      if (!canEdit()) return;
      setRating(""); setBody(""); setReport(null); setHasReview(false); setPage(0); reload(v => v + 1);
      setMessage(ja ? "評価を削除しました。" : "Rating removed.");
    } catch (err) { setMessage(failure(err, ja)); }
    finally { setSaving(false); }
  }
  return <section id="reviews" className={`${styles.panel} ph-no-capture ph-mask`} data-private="">
    <h2>{ja ? "ユーザーの評価・レビュー" : "Owner ratings & reviews"}</h2>
    <p className={styles.intro}>{ja ? "写真なしで、型番、実機での結果、解決方法を評価に添えて公開できます。ここでの動作報告は投稿者によるものです。" :
      "Add the model, results and fix to a public rating without uploading a photo. These are readers’ own observations."}</p>
    <div aria-live="polite">{loadFailed ? <><p>{ja ? "評価を取得できませんでした。" : "Ratings could not be loaded."}</p>
      <button type="button" onClick={() => reload(v => v + 1)}>{ja ? "再読み込み" : "Try again"}</button></>
      : !data ? <p>{ja ? "読み込み中…" : "Loading ratings…"}</p>
      : data.count === 0 ? <p>{ja ? "まだ評価はありません。この機器を使った感想をお寄せください。" : "No ratings yet. Have you used this device? Share how it went."}</p>
      : <><p className={styles.score}><strong>{data.average?.toLocaleString(locale, { minimumFractionDigits: 1 })} / 5</strong> · {ja ? `${data.count} 件の評価` : `${data.count} ${data.count === 1 ? "rating" : "ratings"}`}</p>
        <ul className={styles.reviews}>{data.items.map((r, i) => <li key={i}><strong>{r.rating} / 5</strong><time dateTime={r.updated_at}>{new Date(r.updated_at).toLocaleDateString(locale)}</time>
          {r.report && <ReportDetails report={r.report} locale={locale} />}
          {r.body && <p>{r.body}</p>}</li>)}</ul>
        {(page > 0 || data.count > (page + 1) * 10) && <div className={styles.actions}>
          <button disabled={page === 0} onClick={() => setPage(v => v - 1)}>{ja ? "前へ" : "Previous"}</button>
          <button disabled={data.count <= (page + 1) * 10} onClick={() => setPage(v => v + 1)}>{ja ? "次へ" : "Next"}</button></div>}</>}
    </div>
    {isSignedIn ? <form onSubmit={submit} className={`${styles.form} ph-no-capture ph-mask`} data-private=""><fieldset disabled={!mineReady || saving}><legend>{ja ? "あなたの評価" : "Your rating"}</legend><div className={styles.ratings}>
      {[1,2,3,4,5].map(value => <label key={value}><input type="radio" name="rating" required value={value} checked={rating === String(value)} onChange={e => setRating(e.target.value)} />{value}</label>)}</div>
      <label>{ja ? "使用した感想（任意・公開）" : "Your experience (optional, public)"}<textarea rows={3} maxLength={1200} value={body} onChange={e => setBody(e.target.value)} /></label>
      <BuildReportFields key={revision} mode="text" report={report} notes={body} onChange={setReport} locale={locale} />
      <div className={styles.actions}><button disabled={noteTooLong(body, report)} className={styles.button}>{ja ? "評価を保存" : "Save rating"}</button>
        {hasReview && <button type="button" data-agent-danger="true" onClick={remove}>{ja ? "自分の評価を削除" : "Remove my rating"}</button>}</div></fieldset></form>
      : <Gate locale={locale} path={`${ja ? "/ja" : ""}/devices/${id}#reviews`} label={ja ? "ログインして評価する" : "Sign in to rate this device"} />}
    <a href="#built-this" className={reports.reportLink} data-report-link="photo">
      {ja ? "完成写真を添えて編集部に送る" : "Share a finished build with photos for review"}</a>
    <p role="status">{message}</p>
    {isSignedIn && !mineReady && message && <button onClick={() => retryMine(v => v + 1)}>{ja ? "再読み込み" : "Try again"}</button>}
  </section>;
}

export function DeviceSuggestion({ locale }: { locale: Locale }) {
  const { owner, canEdit } = useFeedbackOwner();
  return <SuggestionPanel key={owner ?? ""} locale={locale} canEdit={canEdit} />;
}

function SuggestionPanel({ locale, canEdit }: { locale: Locale; canEdit: () => boolean }) {
  const isSignedIn = canEdit();
  const ja = locale === "ja";
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canEdit()) return;
    const form = e.currentTarget;
    setSaving(true); setMessage("");
    try {
      await save("/api/devices/suggestions", Object.fromEntries(new FormData(form)), locale);
      form.reset(); setMessage(ja ? "候補を受け付けました。編集部が確認します。" : "Suggestion received for editorial review.");
    } catch (err) { setMessage(failure(err, ja)); }
    finally { setSaving(false); }
  }
  return <section id="suggest" className={styles.panel}><h2>{ja ? "機器を提案する" : "Suggest a device"}</h2>
    <p>{ja ? "掲載したい機器の型番と工作で役立つ点を教えてください。編集部が確認します。" : "Which model should we cover? Tell the editors what someone could build with it."}</p>
    {isSignedIn ? <form className={`${styles.form} ph-no-capture ph-mask`} data-private="" onSubmit={submit}>
      <label>{ja ? "メーカー・型番" : "Manufacturer and model"}<input name="model" required minLength={2} maxLength={140} /></label>
      <label>{ja ? "この機器を選んだ理由" : "What makes it useful?"}<textarea name="reason" required minLength={5} maxLength={1200} rows={3} /></label>
      <label>{ja ? "資料のURL（任意）" : "Source URL (optional)"}<input type="url" name="source" maxLength={600} placeholder="https://" /></label>
      <button className={styles.button} disabled={saving}>{ja ? "候補を送る" : "Send suggestion"}</button>
    </form> : <Gate locale={locale} label={ja ? "ログインして提案する" : "Sign in to suggest a device"} />}
    <p role="status">{message}</p></section>;
}
