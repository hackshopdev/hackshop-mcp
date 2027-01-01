"use client";

import { DeviceInterest } from "../device-interest/DeviceInterest";
import { SharePublic } from "@/components/SharePublic";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { GalleryItem, GalleryLocale } from "@/lib/gallery";
import { filterDevices } from "@/lib/devices/search";
import { modelGuideFor } from "@/lib/search/match";
import { LessonLink } from "@/components/lessons/LessonLinks";
import { track } from "@/lib/analytics";
import { Turntable } from "./Turntable";
import styles from "./gallery.module.css";

const Viewer = dynamic(() => import("../bench/BenchViewer"), {
  ssr: false, loading: () => <progress aria-label="Loading 3D / 3Dを読み込み中" />,
});

export function ShareGallery({ locale, id }: { locale: GalleryLocale; title: string; id?: string }) {
  const ja = locale === "ja";
  const label = id ? (ja ? "この機種を共有" : "Share device") : (ja ? "ギャラリーを共有" : "Share gallery");
  const path = (ja ? "/ja/gallery" : "/gallery") + (id ? "#view=" + id : "");
  return <SharePublic path={path} label={label} className={styles.shareBtn} />;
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
      <Turntable deviceId={item.id} name={item.name} locale={locale} surface="gallery_inspector"
        clip={item.motion} poster={item.image} model={!!item.model}>
        <div className={styles.stage}>
          {item.model ? <Viewer label={item.name} folder={item.modelFolder} ja={ja} file={item.model} deviceId={item.id} gallery />
            : <img src={item.image} alt={ja ? item.name + "の3Dイラスト" : "Illustration of " + item.name} />}
        </div>
        {item.model && <p className={styles.viewHint}>{ja ? "ドラッグまたは左右キーで回転、ピンチまたは＋／−で拡大縮小。" : "Drag or use the arrow keys to turn. Pinch or use + and − to zoom."}</p>}
      </Turntable>
      <div className={styles.inspectBody}>
        <p>{ja ? "形状を説明するための3Dイラストです。寸法や端子の位置は実機の資料でご確認ください。" : "Illustrative model. Check the hardware reference for exact dimensions and connector locations."}</p>
        {item.detail && <p lang={item.detailLang}>{item.detail}</p>}
        {item.credit && <p><a href={item.credit.href} rel="license noopener">{item.credit.text}</a></p>}
        <div className={styles.inspectActions}>
          <LessonLink id={item.id} locale={locale} surface="gallery" />
          {item.exploded && <><a href={base + "/models/" + item.id}>{ja ? "部品名と解説" : "Annotated parts"} ↗</a>
            <a href={base + "/models/" + item.id + "#drawing"}>{ja ? "分解図を保存" : "Export drawing"} ↓</a></>}
          {!item.reference && <Link href={base + "/build/" + item.id} prefetch={false} data-plan-preview="gallery_inspector">
            {ja ? "製作計画・部品表" : "Build plan & parts"} →
          </Link>}
          <a href={base + "/gadgets#view=" + item.id}>{ja ? "コード・資料と比較" : "Code, sources & comparison"} ↗</a>
          <Link href={base + "/devices/" + item.id}>{ja ? "機器の詳細" : "Device profile"} ↗</Link>
          {item.guide && <Link href={base + "/reverse-engineering/" + item.guide}>{ja ? "工作ガイド" : "Build guide"} ↗</Link>}
          <a href={item.image}>{ja ? "画像を原寸で開く" : "Open full-size image"} ↗</a>
          {item.model && <a href={item.model} download={"hackshop-" + item.id + ".glb"} onClick={() => track("project_model_downloaded", {device_id: item.id, cta_surface: "gallery", locale})}>
            {ja ? "GLBを保存" : "Download GLB"} ↓</a>}
          {item.source && <a href={item.source}>{ja ? "モデルの参考資料" : "Model reference"} ↗</a>}
          <ShareGallery locale={locale} title={item.name} id={item.id} />
        </div>
        <DeviceInterest deviceId={item.id} locale={locale} onSignIn={close}/>
      </div>
    </div>
  </dialog>;
}

export function setGalleryView(history: Pick<History, "state" | "replaceState" | "pushState" | "back">,
  location: Pick<Location, "pathname" | "search" | "hash">, id?: string) {
  const page = location.pathname + location.search;
  if (id) {
    const galleryView = "#view=" + id;
    history.pushState({ ...history.state, galleryView }, "", page + galleryView);
  } else if (location.hash && history.state?.galleryView === location.hash) {
    // Only pop entries created here. A shared URL can be the tab's first page.
    history.back();
  } else {
    history.replaceState(history.state, "", page);
  }
}

// React can remove the dialog before the browser's native focus restoration.
// A shared model can also be opened without an initiating click.
export function restoreGalleryFocus(id: string, find: (key: string) => HTMLElement | null, viewportHeight: number) {
  // A shared URL can target a product outside the current filters. Keep those
  // filters and focus the results heading just above them in that case.
  const link = find("view=" + id) ?? find("gallery-heading");
  if (!link) return;
  link.focus({ preventScroll: true });
  const bounds = link.getBoundingClientRect();
  if (bounds.top < 72 || bounds.bottom > viewportHeight) {
    link.scrollIntoView({ block: "center", behavior: "instant" });
  }
}

export function GalleryBrowser({ items, locale }: { items: GalleryItem[]; locale: GalleryLocale }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("popular");
  const [selected, select] = useState("");
  const lastInspected = useRef("");
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  useEffect(() => {
    const syncHash = () => select(location.hash.startsWith("#view=") ? location.hash.slice(6) : "");
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);
  function inspect(item: GalleryItem) {
    setGalleryView(history, location, item.id);
    select(item.id);

  }
  function close() {
    setGalleryView(history, location);
    select("");
  }
  const current = items.find(item => item.id === selected);
  useEffect(() => {
    if (!current && lastInspected.current) {
      restoreGalleryFocus(lastInspected.current, id => document.getElementById(id), window.innerHeight);
    }
    if (current && current.id !== lastInspected.current) {
      track("gallery_device_opened", {device_id: current.id, locale, has_model: Boolean(current.model)});
    }
    lastInspected.current = current?.id ?? "";
  }, [current,locale]);
  const categories = Array.from(new Map(items.map(item => [item.category, item.categoryLabel])).entries())
    .sort((a, b) => a[1].localeCompare(b[1], locale));
  const results = filterDevices(items, query).filter(item => !category || item.category === category);
  const help = !results.length && modelGuideFor(query, locale);
  if (sort === "name") results.sort((a, b) => a.name.localeCompare(b.name, locale, { numeric: true }));
  return <section className={styles.collection} aria-labelledby="gallery-heading">
    <h2 id="gallery-heading" tabIndex={-1}>{ja ? "すべての機器" : "All hardware"}</h2>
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
    {!results.length && <div className={styles.empty}>
      {help ? <p>{help.message} <Link href={help.href} prefetch={false}>{help.label}</Link></p>
        : <p>{ja ? "条件に合う機器がありません。" : "No devices match your search."}</p>}
      <button type="button" onClick={() => { setQuery(""); setCategory(""); }}>{ja ? "検索条件をクリア" : "Clear search and filters"}</button>
    </div>}
    <ul className={styles.grid}>{results.map(item =>
      <li key={item.id} className={styles.card} id={item.id}>
        <a className={styles.visual} href={base + "/gallery#view=" + item.id} id={"view=" + item.id}
          onClick={e => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); inspect(item); } }}
          aria-label={(ja ? item.name + "の" : item.name + ": ") + (item.model ? (ja ? "3Dモデルを見る" : "inspect in 3D") : (ja ? "レンダリングを見る" : "view render"))}>
          <img src={item.poster} width={720} height={540} loading="lazy" alt="" />
          <span>{item.model ? (ja ? "3Dで見る" : "Inspect 3D") : (ja ? "拡大表示" : "View render")} <span aria-hidden="true">↗</span></span>
        </a>
        <div className={styles.cardText}><span>{item.categoryLabel}</span>
          <h3><Link prefetch={false} href={base + "/devices/" + item.id}>{item.name}</Link></h3>
          {item.id === "brilliant-labs-halo" ?
            <Link prefetch={false} className={styles.guideLink} href={base + "/models/" + item.id + "#drawing=microdisplay"}>{ja ? "表示部の分解図を見る" : "Find the microdisplay"} →</Link>
            : item.reference ?
            <Link prefetch={false} className={styles.guideLink} href={base + "/devices/" + item.id}>{ja ? "資料と使い方" : "Sources & first steps"} →</Link>
            : item.guide
            ? <Link prefetch={false} className={styles.guideLink} href={base + "/reverse-engineering/" + item.guide}>{ja ? "工作ガイド" : "Build guide"} ↗</Link>
            : <Link prefetch={false} className={styles.guideLink} href={base + "/build/" + item.id} data-plan-preview="gallery">
              {ja ? "製作計画・部品表" : "Build plan & parts"} →
            </Link>}
        </div>
      </li>)}</ul>
    {current && <Inspector key={current.id} locale={locale} item={current} close={close} />}
  </section>;
}
