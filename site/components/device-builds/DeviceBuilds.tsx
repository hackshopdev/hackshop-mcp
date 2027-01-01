"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { SignInButton, useUser } from "@/components/auth/ClientAuth";
import { finishedBuildMetrics, observeBuildCta } from "@/lib/device-builds/metrics";
import { PHOTO_FORM_ID, photoSignIn } from "@/lib/device-builds/photo-sign-in";
import { clerkEnabled } from "@/lib/auth-config";
import { track } from "@/lib/analytics";
import { matchesActiveAccount } from "@/lib/device-interest/session";
import type { BuildReport } from "@/lib/device-builds/report";
import { buildLink } from "@/lib/device-builds/link";
import { BuildReportFields, ReportDetails, noteTooLong } from "./BuildReport";
import reports from "./report.module.css";
import { MAX_PHOTOS, photoUrl, type MyBuild, type PublicBuild } from "@/lib/device-builds/validation";
import panel from "../device-feedback/devices.module.css";
import styles from "./device-builds.module.css";
import { MIN_EDGE, shrinkPhoto } from "./shrink";

type Locale = "en" | "ja";
type Picked = { key: string; blob: Blob };

const copy = {
  en: {
    heading: "Built by readers", note: "Sent in by the people who made them. We check each one before it appears, but Hackshop hasn't tested these builds.",
    empty: "No reader photos yet. Share a finished build, its model number and what worked for you.",
    failedLoad: "Reader builds could not be loaded.", retry: "Try again",
    open: "I built this", signIn: "Sign in to show your build", noSignIn: "Sign-in is currently unavailable.",
    intro: "Add one to three photos of the real thing. Crop out faces, addresses, serial numbers and keys. Your submission stays private until a reviewer publishes it.",
    photos: "Photos", photosHint: `Up to ${MAX_PHOTOS} JPEG, PNG or WebP photos. Each side must be at least ${MIN_EDGE} pixels after resizing. Location data is removed.`, remove: "Remove",
    title: "What did you make?", titleHint: "A desk clock that shows my next meeting",
    body: "How did it go? (optional)", bodyHint: "What you changed, what was hard, what you'd do differently",
    maker: "Name to show (optional)", link: "Public demo clip, post or code (optional)",
    clip: "You can include a short public YouTube or Vimeo demo with your photo. We review the link before publishing it.",
    linkHint: "One public HTTPS link. For clips, use YouTube or Vimeo and include at least one photo. Videos play on the original site.",
    badLink: "Use a public HTTPS page or a YouTube or Vimeo video link. Remove private sharing codes.",
    consent: "I have permission to share these photos, my report and any link. Hackshop may publish them.",
    send: "Send for review", sending: "Sending…", preparing: "Preparing photos…",
    sent: "Thank you! Your build is waiting for review.",
    unconfirmed: "We couldn't confirm your submission. Check Your builds before trying again.",
    mineUnavailable: "We couldn't check your builds. Reconnect and refresh the list before resending.",
    refresh: "Refresh your builds", noneYet: "No submissions found for this device yet.", checking: "Checking your builds…",
    older: "Older builds", newer: "Newer builds", pages: "Your build pages", page: (n: number) => "Page " + n,
    needPhoto: "Add at least one photo.", tooMany: `You can add up to ${MAX_PHOTOS} photos.`,
    badPhoto: `Try a JPEG, PNG or WebP with at least ${MIN_EDGE} pixels on each side. Crop very long or wide photos first.`,
    e400: "Check the fields and test date. Keep contact details out of the report. Use the link field for an https address.",
    e401: "Please sign in again.", e413: "Those photos are too large. Try fewer or smaller ones.",
    e429: "You've sent several builds today. Please try again tomorrow.", other: "Could not send your build. Please try again.",
    mine: "Your builds", status: { pending: "Waiting for review", published: "On this page", declined: "Not published" },
    confirm: "Remove this build and its photos?", removeFailed: "Could not remove your build.", removed: "Build removed.",
    by: (name: string) => `By ${name}`, anonymous: "a Hackshop reader", published: "Published",
    see: (host: string) => `See the maker’s page on ${host} ↗`, watch: (provider: string) => `Watch the reader’s clip on ${provider} ↗`,
    alt: (title: string, n: number, total: number) => total > 1 ? `${title}, photo ${n} of ${total}` : title,
  },
  ja: {
    heading: "読者の完成作品", note: "製作した方から届いた作品です。掲載前に編集部が内容を確認していますが、Hackshopでの動作確認はしていません。",
    empty: "まだ完成写真はありません。作品の型番やうまくいったことを、写真と一緒に教えてください。",
    failedLoad: "読者の作品を読み込めませんでした。", retry: "再読み込み",
    open: "完成した作品を投稿する", signIn: "ログインして作品を投稿する", noSignIn: "ログインは現在利用できません。",
    intro: "実物の写真を1〜3枚添えてください。顔、住所、シリアル番号、認証情報が写らないようにしてください。編集部が確認して掲載するまでは非公開です。",
    photos: "写真", photosHint: `JPEG・PNG・WebP、${MAX_PHOTOS}枚まで。縮小後も縦横ともに${MIN_EDGE}ピクセル以上の写真を選んでください。位置情報は削除されます。`, remove: "削除",
    title: "何を作りましたか？", titleHint: "次の予定を表示する卓上時計",
    body: "作ってみた感想（任意）", bodyHint: "変更した点、苦労した点、次に作るなら変えたい点など",
    maker: "表示する名前（任意）", link: "公開中のデモ動画・記事・コードのURL（任意）",
    clip: "写真と一緒に、YouTube や Vimeo で一般公開している短いデモ動画のリンクも送れます。編集部が確認してから掲載します。",
    linkHint: "一般公開の HTTPS リンクを1件まで。動画は YouTube または Vimeo のリンクを指定し、写真も1枚以上添えてください。動画はリンク先で再生します。",
    badLink: "一般公開の HTTPS ページ、または YouTube・Vimeo の動画のURLを入力してください。限定公開用のコードは削除してください。",
    consent: "写真・投稿内容・リンクを共有する権利があり、Hackshop が掲載することに同意します。",
    send: "確認に送る", sending: "送信中…", preparing: "写真を準備中…",
    sent: "ありがとうございます。投稿を受け付けました。現在、編集部の確認待ちです。",
    unconfirmed: "投稿の受付を確認できませんでした。再送する前に、ご自分の投稿一覧をご確認ください。",
    mineUnavailable: "投稿一覧を確認できませんでした。接続を確認し、再送する前に一覧を更新してください。",
    refresh: "投稿一覧を更新する", noneYet: "この機種への投稿はまだ見つかりません。", checking: "投稿を確認しています…",
    older: "以前の投稿", newer: "新しい投稿", pages: "自分の投稿のページ", page: (n: number) => n + "ページ目",
    needPhoto: "写真を1枚以上追加してください。", tooMany: `写真は${MAX_PHOTOS}枚まで追加できます。`,
    badPhoto: `縦横ともに${MIN_EDGE}ピクセル以上のJPEG・PNG・WebPをお試しください。細長い写真は先にトリミングしてください。`,
    e400: "入力内容や確認日を見直してください。本文には連絡先やリンクを入れず、URL欄に https のアドレスを入力してください。",
    e401: "もう一度ログインしてください。", e413: "写真のサイズが大きすぎます。枚数を減らすか、小さい写真をお試しください。",
    e429: "本日の投稿数の上限に達しました。明日もう一度お試しください。", other: "送信できませんでした。再度お試しください。",
    mine: "自分の投稿", status: { pending: "確認待ち", published: "掲載中", declined: "掲載見送り" },
    confirm: "この作品と写真を削除しますか？", removeFailed: "削除できませんでした。", removed: "作品を削除しました。",
    by: (name: string) => `製作：${name}`, anonymous: "Hackshopの読者", published: "掲載日",
    see: (host: string) => `${host} で作者のページを見る ↗`, watch: (provider: string) => `${provider} で投稿者の動画を見る ↗`,
    alt: (title: string, n: number, total: number) => total > 1 ? `${title}（写真 ${n}/${total}）` : title,
  },
} as const;

export function BuildCard({ build, locale, deviceName }: { build: PublicBuild; locale: Locale; deviceName: string }) {
  const t = copy[locale];
  const lang = build.locale === locale ? undefined : build.locale;
  const [loaded, setLoaded] = useState<number>();
  const link = buildLink(build.link_url);
  return <li className={styles.card}>
    <div className={styles.photos} data-count={build.photos.length}>
      {build.photos.map((photo, i) => <a key={i} href={photoUrl(build.id, i)} target="_blank" rel="noreferrer">
        <img src={photoUrl(build.id, i)} width={photo.w} height={photo.h} alt={t.alt(build.title, i + 1, build.photos.length)}
          loading="lazy" decoding="async" onLoad={() => { if (i === build.checked_photo) setLoaded(i); }}
          onError={() => { if (i === build.checked_photo) setLoaded(undefined); }} />
      </a>)}
    </div>
    <h3 lang={lang}>{build.title}</h3>
    <p className={styles.by}><bdi>{deviceName}</bdi> · <bdi>{t.by(build.maker_name || t.anonymous)}</bdi><br />
      {t.published} <time dateTime={build.reviewed_at}>{new Date(build.reviewed_at).toLocaleDateString(locale)}</time></p>
    {build.report && <ReportDetails report={build.report} checkedPhoto={loaded === build.checked_photo ? loaded : undefined} locale={locale} />}
    {build.body && <p className={styles.body} lang={lang}>{build.body}</p>}
    {link && <a href={link.href} target="_blank" rel="nofollow ugc noopener noreferrer" data-build-clip={link.provider?.toLowerCase()}>
      {link.provider ? t.watch(link.provider) : t.see(link.host)}</a>}
  </li>;
}

// A pending decode may finish after sign-out. Only mounted previews own URLs.
function PhotoPreview({ blob, alt }: { blob: Blob; alt: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return src ? <img src={src} alt={alt} /> : null;
}

export function DeviceBuilds({ id, locale, deviceName = id }: { id: string; locale: Locale; deviceName?: string }) {
  const { userId, isLoaded, isSignedIn } = useUser();
  const owner = isLoaded && isSignedIn !== false && userId && matchesActiveAccount(userId) ? userId : null;
  const canEdit = useCallback(() => !!owner && matchesActiveAccount(owner), [owner]);
  // Only the public return destination survives the account-keyed panel.
  const signIn = useMemo(() => photoSignIn(id, locale), [id, locale]);
  // Never carry a private photo draft, consent or review list across sessions.
  return <BuildsPanel key={`${id}:${owner ?? ""}`} id={id} locale={locale} ready={isLoaded}
    canEdit={canEdit} signIn={signIn} deviceName={deviceName} />;
}

function BuildsPanel({ id, locale, ready, canEdit, signIn, deviceName }: {
  id: string; locale: Locale; ready: boolean; canEdit: () => boolean; signIn: ReturnType<typeof photoSignIn>; deviceName: string;
}) {
  const isSignedIn = canEdit();
  const t = copy[locale];
  const url = "/api/devices/" + encodeURIComponent(id) + "/builds";
  const [builds, setBuilds] = useState<PublicBuild[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, reload] = useState(0);
  const [mine, setMine] = useState<MyBuild[]>([]);
  const [minePage, setMinePage] = useState(1);
  const [moreMine, setMoreMine] = useState(false);
  const [mineRevision, reloadMine] = useState(0);
  const [mineState, setMineState] = useState<"loading" | "ready" | "failed">("loading");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [notes, setNotes] = useState("");
  const [report, setReport] = useState<BuildReport | null>(null);
  const [submitted, resetReport] = useState(0);
  const [busy, setBusy] = useState<"" | "preparing" | "sending">("");
  const [message, setMessage] = useState("");
  const metrics = useMemo(() => finishedBuildMetrics(id, locale, isSignedIn), [id, locale, isSignedIn]);
  const cta = useRef<HTMLElement | null>(null);
  const photoForm = useRef<HTMLDetailsElement>(null);
  const mounted = useRef(true);
  const working = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => observeBuildCta(cta.current, ready, metrics.view), [ready, metrics]);
  useEffect(() => {
    if (ready && isSignedIn && photoForm.current) {
      signIn?.resume(window.location.pathname, window.location.hash, photoForm.current);
    }
  }, [ready, isSignedIn, signIn]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadFailed(false);
    fetch(url, { signal: controller.signal }).then(res => {
      if (!res.ok) throw new Error();
      return res.json();
    }).then(result => { if (!controller.signal.aborted) setBuilds(result.builds); })
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [url, revision]);

  useEffect(() => {
    const controller = new AbortController();
    if (!canEdit()) return;
    const page = minePage > 1 ? "&page=" + minePage : "";
    fetch(url + "?mine=1" + page, { signal: controller.signal, cache: "no-store" }).then(res => {
      if (!res.ok) throw new Error("build_list_unavailable");
      return res.json();
    }).then(result => {
      if (!Array.isArray(result?.builds)) throw new Error("build_list_unavailable");
      if (!controller.signal.aborted && canEdit()) {
        setMine(result.builds);
        setMoreMine(result.has_more === true);
        setMineState("ready");
      }
    }).catch(() => { if (!controller.signal.aborted) setMineState("failed"); });
    return () => controller.abort();
  }, [url, canEdit, mineRevision, minePage]);

  function refreshMine(page = 1) {
    setMinePage(page);
    setMineState("loading");
    reloadMine(v => v + 1);
  }

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = [...input.files ?? []];
    input.value = "";
    if (!files.length || working.current || busy || !canEdit()) return;
    working.current = true;
    const room = MAX_PHOTOS - picked.length;
    metrics.selected(files.length, room);
    setMessage(files.length > room ? t.tooMany : "");
    setBusy("preparing");
    const added: Picked[] = [];
    try {
      for (const file of files.slice(0, room)) {
        try {
          const blob = await shrinkPhoto(file);
          if (!mounted.current || !canEdit()) return;
          added.push({ key: crypto.randomUUID(), blob });
        } catch (error) {
          if (!mounted.current || !canEdit()) return;
          metrics.photoError(error);
          setMessage(t.badPhoto);
        }
      }
      setPicked(current => [...current, ...added]);
      metrics.prepared(added.length);
    } finally {
      working.current = false;
      if (mounted.current) setBusy("");
    }
  }
  function unpick(photo: Picked) {
    if (working.current) return;
    setPicked(current => current.filter(item => item !== photo));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working.current || busy || !ready || !canEdit() || noteTooLong(notes, report)) return;
    working.current = true;
    const form = event.currentTarget;
    try {
      const result = await metrics.submit(picked.length, async () => {
        const data = new FormData(form);
        data.set("locale", locale);
        if (report) data.set("report", JSON.stringify(report));
        picked.forEach((photo, i) => data.append("photos", photo.blob, `photo-${i + 1}.jpg`));
        setBusy("sending"); setMessage("");
        return fetch(url, { method: "POST", body: data });
      }, () => mounted.current && canEdit());
      if (!mounted.current || !canEdit() || !result) return;
      if (result !== "sent") {
        // A disconnected response can still have committed. Keep the draft
        // intact and check the queue before suggesting a second upload.
        if (result === "unconfirmed" || result === "network" || result === "unavailable") refreshMine();
        setMessage({
          missing_photo: t.needPhoto, invalid_photo: t.badPhoto, invalid_build: t.e400,
          sign_in_required: t.e401, too_large: t.e413, rate_limited: t.e429,
          unconfirmed: t.unconfirmed, network: t.unconfirmed,
          unknown_device: t.other, forbidden: t.other, unavailable: t.unconfirmed, other: t.other,
        }[result]);
        return;
      }
      if (report) track("device_report_submitted", { device_id: id, locale, kind: "photo", status: "pending" });
      setPicked([]); setNotes(""); setReport(null); resetReport(v => v + 1);
      form.reset(); setMessage(t.sent); refreshMine();
    } finally {
      working.current = false;
      if (mounted.current) setBusy("");
    }
  }

  async function remove(build: MyBuild) {
    if (!window.confirm(t.confirm) || !canEdit()) return;
    try {
      const res = await fetch(`${url}?build=${build.id}`, { method: "DELETE" });
      if (!res.ok || (await res.json().catch(() => null))?.removed !== true) throw new Error();
      setBuilds(current => current?.filter(item => item.id !== build.id) ?? null);
      setMessage(t.removed); refreshMine(mine.length === 1 && minePage > 1 ? minePage - 1 : minePage);
    } catch { setMessage(t.removeFailed); }
  }

  return <section id="built-this" className={`${panel.panel} ph-no-capture ph-mask`} data-private>
    <h2>{t.heading}</h2>
    <div aria-live="polite">
      {loadFailed ? <div className={panel.actions}><p>{t.failedLoad}</p><button type="button" onClick={() => reload(v => v + 1)}>{t.retry}</button></div>
        : builds?.length ? <><p className={panel.intro}>{t.note}</p>
          <ul className={styles.grid}>{builds.map(build => <BuildCard key={build.id + build.reviewed_at} build={build} locale={locale} deviceName={deviceName} />)}</ul></>
        : builds && <p>{t.empty}</p>}
    </div>
    <p className={panel.intro} data-clip-help="">{t.clip}</p>
    <a href="#reviews" className={reports.reportLink} data-report-link="text">
      {locale === "ja" ? "写真なしで評価と製作記録を投稿する" : "Leave a rating and build report without photos"}
    </a>
    {!ready ? null : isSignedIn ? <details ref={photoForm} id={PHOTO_FORM_ID} className={styles.send} onToggle={event => {
      if (event.currentTarget.open) metrics.open();
    }}>
      <summary ref={node => { cta.current = node; }} className={panel.button}>{t.open}</summary>
      <p>{t.intro}</p>
      <form className={panel.form} onSubmit={submit} onInvalid={event => {
        // Native validation fires once per invalid control. Count the attempt once.
        if (event.target === event.currentTarget.querySelector("input:invalid, textarea:invalid")) metrics.invalid();
      }}>
        <fieldset disabled={busy !== ""}>
          <label>{t.photos}<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pick} disabled={picked.length >= MAX_PHOTOS}
            aria-describedby="built-this-photos" /></label>
          <small id="built-this-photos">{t.photosHint}</small>
          {picked.length > 0 && <ul className={styles.picked}>{picked.map((photo, i) => <li key={photo.key}>
            <PhotoPreview blob={photo.blob} alt={`${t.photos} ${i + 1}`} />
            <button type="button" onClick={() => unpick(photo)} aria-label={`${t.remove}: ${t.photos} ${i + 1}`}>{t.remove}</button></li>)}</ul>}
          <label>{t.title}<input name="title" required minLength={3} maxLength={100} placeholder={t.titleHint} /></label>
          <BuildReportFields key={submitted} mode="photo" report={report} onChange={setReport} notes={notes} locale={locale} />
          <label>{t.body}<textarea name="body" rows={3} maxLength={1200} value={notes} onChange={e => setNotes(e.target.value)} placeholder={t.bodyHint} /></label>
          <label>{t.maker}<input name="maker_name" maxLength={60} autoComplete="nickname" /></label>
          <label>{t.link}<input name="link" type="url" maxLength={600} placeholder="https://" autoComplete="off" data-build-link=""
            aria-describedby="built-this-link" onChange={e => {
              const value = e.currentTarget.value.trim();
              e.currentTarget.setCustomValidity(!value || buildLink(value) ? "" : t.badLink);
            }} onBlur={e => {
              const link = buildLink(e.currentTarget.value.trim());
              if (link) e.currentTarget.value = link.href;
            }} /></label>
          <small id="built-this-link">{t.linkHint}</small>
          <div className={styles.consent}><input id="built-this-consent" type="checkbox" name="consent" value="yes" required />
            <label htmlFor="built-this-consent">{t.consent}</label></div>
          <button className={panel.button} disabled={noteTooLong(notes, report)}>{busy === "sending" ? t.sending : busy === "preparing" ? t.preparing : t.send}</button>
        </fieldset>
      </form>
    </details>
      : clerkEnabled && signIn ? <SignInButton mode="modal" forceRedirectUrl={signIn.redirect}>
          <button ref={node => { cta.current = node; }} className={panel.button}
            type="button" onClick={() => { signIn.request(); metrics.signIn(); }}>{t.signIn}</button>
        </SignInButton> : <p>{t.noSignIn}</p>}
    <p role="status">{message}</p>
    {isSignedIn && (mine.length > 0 || minePage > 1 || mineState === "failed" || message === t.unconfirmed) &&
      <div className={styles.mine} aria-live="polite">
        <h3>{t.mine}</h3>
        {mineState === "failed" ? <p>{t.mineUnavailable}</p> :
          mineState === "loading" ? <p>{t.checking}</p> :
          mine.length === 0 ? <p>{t.noneYet}</p> :
          <ul>{mine.map(build => <li key={build.id}>
            <span>{build.title}</span><small>{t.status[build.status]}</small>
            <button type="button" data-agent-danger="true" onClick={() => remove(build)}>{t.remove}</button>
          </li>)}</ul>}
        {mineState === "ready" && (minePage > 1 || moreMine) && <nav className={panel.actions} aria-label={t.pages} data-my-build-pages="">
          {minePage > 1 && <button type="button" onClick={() => refreshMine(minePage - 1)}>{t.newer}</button>}
          <span>{t.page(minePage)}</span>
          {moreMine && <button type="button" onClick={() => refreshMine(minePage + 1)}>{t.older}</button>}
        </nav>}
        {mineState !== "loading" && (mineState === "failed" || message === t.unconfirmed) &&
          <button type="button" data-mine-retry={mineState === "failed" ? "" : undefined} onClick={() => refreshMine(minePage)}>{t.refresh}</button>}
      </div>}
  </section>;
}
