"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { GalleryItem, GalleryLocale } from "@/lib/gallery";
import { track } from "@/lib/analytics";
import styles from "./gallery.module.css";

const Viewer = dynamic(() => import("../bench/BenchViewer"), {
  ssr: false, loading: () => <progress aria-label="Loading 3D / 3Dを読み込み中" />,
});

export function ShareGallery({ locale, title, id }: { locale: GalleryLocale; title: string; id?: string }) {
  const [copied, setCopied] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const ja = locale === "ja";
  const label = id ? (ja ? "この機種を共有" : "Share device") : (ja ? "ギャラリーを共有" : "Share gallery");
  async function share() {
    const url = new URL(location.pathname, location.origin);
    if (id) url.hash = "view=" + id;
    if (navigator.share) {
      try { await navigator.share({ title, url: url.href }); return; }
      catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url.href); setCopied(true); }
    catch { setManualUrl(url.href); }
  }
  return <div className={styles.share}>
    <button className={styles.shareBtn} type="button" onClick={share}>
      <span aria-hidden="true">↗</span> {copied ? (ja ? "リンクをコピーしました" : "Link copied") : label}
    </button>
    <span className={styles.srOnly} role="status">{copied && (ja ? "リンクをコピーしました" : "Link copied")}</span>
    {manualUrl && <input aria-label={ja ? "共有用リンク" : "Share link"} readOnly autoFocus value={manualUrl} onFocus={e => e.currentTarget.select()} />}
  </div>;
}

function Inspector({ item, locale, close }: { item: GalleryItem; locale: GalleryLocale; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return <dialog className={styles.inspector} ref={dialog} aria-labelledby="inspect-title" onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className={styles.inspectorContent}>
      <div className={styles.inspectHeader}>
        <div><span>{item.categoryLabel}</span><h2 id="inspect-title">{item.name}</h2></div>
        <button type="button" className={styles.close} onClick={close} aria-label={ja ? "閉じる" : "Close"} autoFocus>×</button>
      </div>
      <div className={styles.stage}>
        {item.model ? <Viewer label={item.name} folder={item.modelFolder} ja={ja} file={item.model} gallery />
          : item.motion ? <video controls playsInline preload="metadata" poster={item.image}
            aria-label={ja ? item.name + "の回転映像" : "Turntable view of " + item.name} src={item.motion} />
            : <img src={item.image} alt={ja ? item.name + "の3Dイラスト" : "Illustration of " + item.name} />}
      </div>
      <div className={styles.inspectBody}>
        {item.model && <p>{ja ? "ドラッグまたは左右キーで回転、ピンチまたは＋／−で拡大縮小。" : "Drag or use the arrow keys to turn. Pinch or use + and − to zoom."}</p>}
        <p>{ja ? "形状を説明するための3Dイラストです。寸法や端子の位置は実機の資料でご確認ください。" : "Illustrative model. Check the hardware reference for exact dimensions and connector locations."}</p>
        {item.detail && <p lang={item.detailLang}>{item.detail}</p>}
        {item.credit && <p><a href={item.credit.href} rel="license noopener">{item.credit.text}</a></p>}
        <div className={styles.inspectActions}>
          <Link href={base + "/devices/" + item.id}>{ja ? "機器の詳細" : "Device profile"} ↗</Link>
          {item.guide && <Link href={base + "/reverse-engineering/" + item.guide}>{ja ? "工作ガイド" : "Build guide"} ↗</Link>}
          <a href={item.image}>{ja ? "画像を原寸で開く" : "Open full-size image"} ↗</a>
          {item.model && <a href={item.model} download onClick={() => track("project_model_downloaded", {device_id: item.id, cta_surface: "gallery", locale})}>
            {ja ? "GLBを保存" : "Download GLB"} ↓</a>}
          {item.motion && <a href={item.motion}>{ja ? "回転動画を開く（MP4）" : "Open turntable video (MP4)"} ↗</a>}
          {item.source && <a href={item.source}>{ja ? "モデルの参考資料" : "Model reference"} ↗</a>}
          <ShareGallery locale={locale} title={item.name} id={item.id} />
        </div>
      </div>
    </div>
  </dialog>;
}

function normalize(value: string) { return value.normalize("NFKC").trim().toLowerCase(); }

export function GalleryBrowser({ items, locale }: { items: GalleryItem[]; locale: GalleryLocale }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("popular");
  const [selected, select] = useState("");
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  useEffect(() => {
    const syncHash = () => select(location.hash.startsWith("#view=") ? location.hash.slice(6) : "");
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);
  function inspect(item: GalleryItem) {
    history.replaceState(history.state, "", location.pathname + location.search + "#view=" + item.id);
    select(item.id);
    track("gallery_device_opened", { device_id: item.id, locale, has_model: Boolean(item.model) });
  }
  function close() {
    history.replaceState(history.state, "", location.pathname + location.search);
    select("");
  }
  const current = items.find(item => item.id === selected);
  const categories = Array.from(new Map(items.map(item => [item.category, item.categoryLabel])).entries())
    .sort((a, b) => a[1].localeCompare(b[1], locale));
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const results = items.filter(item => {
    const words = normalize([item.id, item.name, item.category, item.categoryLabel, item.modelNumbers].join(" "));
    return (!category || item.category === category) && terms.every(term => words.includes(term));
  });
  if (sort === "name") results.sort((a, b) => a.name.localeCompare(b.name, locale, { numeric: true }));
  return <section className={styles.collection} aria-labelledby="gallery-heading">
    <h2 id="gallery-heading">{ja ? "すべての機器" : "All hardware"}</h2>
    <div className={styles.filters}>
      <label>{ja ? "機種を検索" : "Find a device"}
        <input value={query} type="search" placeholder={ja ? "機種名、型番、カテゴリー" : "Model, manufacturer or category"} onChange={e => setQuery(e.target.value)} />
      </label>
      <label>{ja ? "カテゴリー" : "Category"}
        <select value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">{ja ? "すべて" : "All categories"}</option>
          {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>{ja ? "並べ替え" : "Sort by"}
        <select value={sort} onChange={e => setSort(e.target.value)}>
          <option value="popular">{ja ? "最近よく見られた順" : "Recently popular"}</option>
          <option value="name">{ja ? "機種名順" : "Model name"}</option>
        </select>
      </label>
    </div>
    <p className={styles.count} role="status">{ja ? `${items.length}件中 ${results.length}件` : `${results.length} of ${items.length} devices`}</p>
    {!results.length && <div className={styles.empty}><p>{ja ? "条件に合う機器がありません。" : "No devices match your search."}</p>
      <button type="button" onClick={() => { setQuery(""); setCategory(""); }}>{ja ? "検索条件をクリア" : "Clear search and filters"}</button>
    </div>}
    <ul className={styles.grid}>{results.map(item =>
      <li key={item.id} className={styles.card} id={item.id}>
        <a className={styles.visual} href={item.model ?? item.motion ?? item.image}
          onClick={e => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); inspect(item); } }}
          aria-label={(ja ? item.name + "の" : item.name + ": ") + (item.model ? (ja ? "3Dモデルを見る" : "inspect in 3D") : (ja ? "レンダリングを見る" : "view render"))}>
          <img src={item.poster} width={720} height={540} loading="lazy" alt="" />
          <span>{item.model ? (ja ? "3Dで見る" : "Inspect 3D") : (ja ? "拡大表示" : "View render")} <span aria-hidden="true">↗</span></span>
        </a>
        <div className={styles.cardText}><span>{item.categoryLabel}</span>
          <h3><Link prefetch={false} href={base + "/devices/" + item.id}>{item.name}</Link></h3>
          {item.guide && <Link prefetch={false} className={styles.guideLink} href={base + "/reverse-engineering/" + item.guide}>{ja ? "工作ガイド" : "Build guide"} ↗</Link>}
        </div>
      </li>)}</ul>
    {current && <Inspector key={current.id} locale={locale} item={current} close={close} />}
  </section>;
}
