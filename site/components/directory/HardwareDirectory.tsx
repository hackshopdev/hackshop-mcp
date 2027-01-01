"use client";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import {
  cleanIds, directoryFields as fields, directoryQueryKeys as queryFields, directoryResults, directoryView,
  publicDirectoryPath, resetFilter, specialties, type DirectoryCard, type DirectoryFilter, type DirectoryView,
} from "@/lib/directory-ui";
import type { DirectoryOptions } from "@/lib/directory-facets";
import { featureLabel } from "@/lib/directory-labels";
import { readFilters, toggle } from "@/lib/gadget-wall/filter";
import type { WallFilter, WallLocale } from "@/lib/gadget-wall/types";
import { track } from "@/lib/analytics";
import { observeDirectoryCards, observeDirectoryGrid } from "@/lib/ui/directory-metrics";
import { modelGuideFor } from "@/lib/search/match";
import { GadgetWall } from "../gadget-wall/GadgetWall";
import { useDeviceInterests } from "../device-interest/useDeviceInterests";
import { SharePublic } from "../SharePublic";
import { LanguageSwitchLink } from "../lang/LanguageSwitchLink";
import { usePublishDirectoryLanguage } from "../lang/DirectoryLanguage";
import { DeviceCompare } from "./DeviceCompare";
import { DeviceSheet } from "./DeviceSheet";
import s from "./directory.module.css";

const copy = {
  en: { all: "All", kinds: ["Robots","Smart glasses","Wearables","Interactive lessons","Build plans","Code","3D models","Parts diagrams","Rotations","Reference only"],
    option: ["Category","Form","Brand","Chip","Feature","Up to (USD)"], sort: ["Featured","Name A–Z","Price ↑","Price ↓","Last checked","Most repos"] },
  ja: { all: "すべて", kinds: ["ロボット","スマートグラス","ウェアラブル","体験講座","製作計画","コード","3Dモデル","分解図","回転動画","資料のみ"],
    option: ["カテゴリー","形状","メーカー","チップ","機能","予算（米ドル）"], sort: ["おすすめ順","名前順","価格の安い順","価格の高い順","確認日の新しい順","リポジトリ数順"] },
};
const sorts = ["","az","price","high","recent","repos"];
type Entry = "link" | "history" | "card" | "browse" | "comparison" | "related";

function spin(event: PointerEvent<HTMLAnchorElement>, id: string) {
  if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const strip = event.currentTarget.querySelector<HTMLElement>("[data-spin]");
  if (!strip) return;
  const rect = strip.getBoundingClientRect();
  if (event.clientY > rect.bottom) { strip.style.opacity = "0"; return; }
  const frame = Math.min(11, Math.max(0, Math.floor(12 * (event.clientX - rect.left) / rect.width)));
  strip.style.backgroundImage = "url(/gadgets/spin/" + id + ".webp)";
  strip.style.backgroundPositionX = (100 * frame / 11) + "%";
  strip.style.opacity = "1";
}
type Props = { title: string; locale: WallLocale; items: DirectoryCard[]; options: DirectoryOptions; filters: WallFilter[]; picture: string; sheet: { cols: number; rows: number } };
export function HardwareDirectory({ locale, title, items, options, filters, picture, sheet }: Props) {
  const ja = locale === "ja";
  const root = ja ? "/ja" : "";
  const l = copy[locale];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(resetFilter);
  const [privateView, setList] = useState<""|"own"|"want">("");
  const [listOwner, setListOwner] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [classic, setClassic] = useState(false);
  const [mode, setMode] = useState<DirectoryView>("cards");
  const images = mode === "images";
  const [kindsOpen, setKindsOpen] = useState(false);
  const tabStrip = useRef<HTMLDivElement>(null);
  const [linksOpen, setLinksOpen] = useState(false);
  const [picks, setSelected] = useState<string[]>([]);
  const [shown, setShown] = useState<string[]>([]);
  const [limit, setLimit] = useState(false);
  const filterStart = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const gridReported = useRef(false);
  const cardsReported = useRef(new Set<string>());
  const entry = useRef<Entry>("link");
  const initialFocus = useRef<HTMLElement | null>(null);
  const { choices, unavailable, loading, retry, scope } = useDeviceInterests();
  // Never carry the previous viewer's private comparisons into a new list or account.
  function setPrivate(list: typeof privateView) {
    if (privateView === list) return;
    setList(list);
    setListOwner(list ? scope : null);
    setSelected([]);
    setShown([]);
    setLimit(false);
  }
  if (privateView && listOwner !== scope) setPrivate("");
  const selected = privateView ? picks.filter(key => choices.get(key) === privateView) : picks;
  const counts = useMemo(() => ({
    "3d": items.filter(item => item.hasModel).length,
    drawing: items.filter(item => item.hasExploded).length,
    lesson: items.filter(item => item.practice).length,
    rotation: items.filter(item => item.rotationPath).length,
  }), [items]);
  const wall = useMemo(() => items.flatMap(d => d.legacy ? [d.legacy] : []), [items]);
  const filtered = useMemo(() => directoryResults(items, query, filter), [items, query, filter]);
  const results = privateView ? filtered.filter(item => choices.get(item.id) === privateView) : filtered;
  const id = shown[0];
  const current = shown.length === 1 && items.find(d => d.id === id);
  const matched = results.findIndex(d => d.id === id);
  const pool = matched === -1 && !privateView ? items : results;
  const index = pool.findIndex(d => d.id === id);
  const comparing = shown.length > 1;
  const heading = comparing ? (ja ? "機器を比較" : "Compare devices") : current && current.name;
  const extra = filter.tags.length + fields.filter(key => filter[key]).length;
  const help = !results.length && query && modelGuideFor(query,locale);
  const open = shown.length > 0;
  const leftList = !!privateView && !loading && !unavailable && shown.some(key => choices.get(key) !== privateView);
  useEffect(() => {
    if (leftList) close();
  }, [leftList]);
  const publicGridCount = !classic && !privateView && !query && !open ? results.length : 0;
  useEffect(() => {
    if (grid.current && publicGridCount) return observeDirectoryGrid(grid.current, publicGridCount, locale, gridReported);
  }, [publicGridCount, locale]);
  useEffect(() => {
    if (grid.current && publicGridCount) return observeDirectoryCards(grid.current, filtered, locale, cardsReported.current);
  }, [publicGridCount, filtered, locale]);
  const share = root + "/gadgets" + (comparing ? "#compare=" + shown.join(",") : current ? "#view=" + id : "");
  const otherLocale = ja ? "en" : "ja";
  const gridTranslation = classic ? null : publicDirectoryPath(otherLocale, filter, mode, [], !!privateView);
  usePublishDirectoryLanguage(gridTranslation);
  const translation = open ? publicDirectoryPath(otherLocale,filter,mode,shown,!!privateView) : null;

  useEffect(() => {
    const strip = tabStrip.current;
    const active = strip?.querySelector<HTMLElement>('button[aria-pressed="true"]');
    if (!strip || !active || kindsOpen) return;
    const bounds = strip.getBoundingClientRect();
    const choice = active.getBoundingClientRect();
    // Move horizontally only. A shared link should not jump past the heading.
    if (choice.left < bounds.left + 8 || choice.right > bounds.right - 8) {
      strip.scrollLeft += choice.left - bounds.left - (bounds.width - choice.width) / 2;
    }
  }, [filter.kind, privateView, kindsOpen, classic]);

  useEffect(() => {
    function sync(event?: Event) {
      entry.current = event && history.state?.directoryDialog ? "history" : "link";
      const url = new URL(location.href);
      setMode(directoryView(url.searchParams.get("layout")));
      const chosen = cleanIds(url.hash, items);
      setShown(chosen);
      if (chosen.length > 1) setSelected(chosen);
      const next = { ...resetFilter, tags: readFilters(url.search, filters.map(t => t.key), items) };
      for (const key of fields) {
        const value = url.searchParams.get(key);
        if (value && options[key].some(([v]) => v === value)) next[key] = value;
      }
      next.kind = specialties.find(k => k === url.searchParams.get("kind")) || "";
      next.sort = sorts.find(k => k === url.searchParams.get("sort")) || "";
      const pick = /^#pick=([a-z0-9-]+)$/.exec(url.hash)?.[1];
      const source = pick && items.find(card => card.id === pick);
      if (source) {
        setSelected([source.id]);
        // Consume the one-time pick. Closing a sheet or refreshing the list must
        // not resurrect a removed device or change which filters are expanded.
        if (source.form !== "other" && items.some(card => card.form === source.form && card.id !== source.id)) {
          next.form = source.form;
          url.searchParams.set("form", source.form);
        }
        history.replaceState(history.state,"",url.pathname + url.search);
      }
      setFilter(next);
    }
    sync();
    window.addEventListener("popstate",sync);
    window.addEventListener("hashchange",sync);
    return () => { window.removeEventListener("popstate",sync); window.removeEventListener("hashchange",sync); };
  }, [items, filters, options]);

  useEffect(() => {
    const modal = dialog.current;
    if (!open || !modal) return;
    initialFocus.current = document.activeElement as HTMLElement;
    const old = document.documentElement.style.overflow;
    modal.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      modal.close();
      document.documentElement.style.overflow = old;
      const target = initialFocus.current;
      if (target?.isConnected) target.focus({preventScroll:true});
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const modal = dialog.current;
    if (modal) modal.scrollTop = 0;
    if (current && !privateView) track("directory_device_opened", {
      device_id: current.id, locale, has_model: current.hasModel, has_build: current.build,
      entry: entry.current, device_form: current.form, layout: mode,
    });
    if (comparing && !privateView) track("directory_comparison_opened", { count: shown.length, locale, entry: entry.current });
  }, [id, open, current, comparing, shown.length, locale, privateView, mode]);

  // The toolbar sticks while its panel and the first row scroll away.
  // Move only for a direct choice so Back can restore the reader's place.
  function revealStart(force = false) {
    const start = filterStart.current;
    if (!start || (!force && start.getBoundingClientRect().top >= 0)) return;
    requestAnimationFrame(() => {
      if (start.isConnected) start.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }
  function layout(value: DirectoryView) {
    if (value === mode) return;
    setMode(value);
    const url = new URL(location.href);
    if (value !== "cards") url.searchParams.set("layout", value);
    else url.searchParams.delete("layout");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    if (!privateView && !query) track("directory_layout_changed", { locale, layout: value });
  }
  function refresh(patch: Partial<DirectoryFilter>, all = false) {
    if (!more || all || "kind" in patch || "sort" in patch) revealStart();
    const next = all ? resetFilter : { ...filter, ...patch };
    setFilter(next);
    const url = new URL(location.href);
    if (next.tags.length) url.searchParams.set("show",next.tags.join(",")); else url.searchParams.delete("show");
    for (const key of queryFields) {
      if (next[key]) url.searchParams.set(key,next[key]); else url.searchParams.delete(key);
    }
    history.replaceState(history.state,"",url.pathname + url.search.replaceAll("%2C",",") + url.hash);
    if (all) { setPrivate(""); setQuery(""); }
    if (!privateView) track("directory_filter_changed",{ locale, facet: all ? "clear" : Object.keys(patch)[0], filters_on: next.tags.length + queryFields.filter(k => next[k]).length });
  }
  function view(ids: string[], via: Entry) {
    entry.current = via;
    const hash = ids.length > 1 ? "#compare=" + ids.join(",") : "#view=" + ids[0];
    // Google can observe History changes. A private list should never put a
    // device selection in the address. Share still builds a public link.
    const path = location.pathname + location.search + (privateView ? "" : hash);
    if (!open) history.pushState({ ...history.state, directoryDialog: true },"",path);
    else history.replaceState(history.state,"",path);
    setShown(ids);
    setLimit(false);
  }
  function close() {
    if (history.state?.directoryDialog) history.back();
    else history.replaceState(history.state,"",location.pathname + location.search);
    setShown([]);
    setLimit(false);
  }
  function step(direction: number) {
    if (index !== -1 && pool.length > 1) view([pool[(index + direction + pool.length) % pool.length].id], "browse");
  }
  function choose(value: string) {
    if (!selected.includes(value) && selected.length >= 3) { setLimit(true); return; }
    const next = selected.includes(value) ? selected.filter(v => v !== value) : [...selected,value];
    setSelected(next); setLimit(false);
    if (comparing) { if (next.length > 1) view(next, "comparison"); else close(); }
  }
  function inspect(e: MouseEvent<HTMLAnchorElement>, value: string) {
    if (e.metaKey || e.altKey || e.shiftKey || e.ctrlKey) return;
    e.preventDefault(); view([value], "card");
  }
  const filterLabel = (ja ? "絞り込み" : "Filters") + (extra ? " · " + extra : "");
  const resultLabel = privateView && (loading || unavailable)
    ? (ja ? "閉じる" : "Close")
    : results.length === 0
      ? (ja ? "該当なし" : "No matches")
      : (ja ? `${results.length}件を見る` : `Show ${results.length}`);
  const compareLabel = ja ? "比較" : "Compare";
  const clear = ja ? "リセット" : "Clear";
  const limitCopy = ja ? "比較できるのは3機種までです。" : "Remove a device to compare a different one.";
  const myFilters = (["own","want"] as const).map(k => <button type="button" key={k} data-private="" className="ph-no-capture ph-mask" aria-pressed={privateView === k}
    onClick={() => { setPrivate(privateView === k ? "" : k); if (filter.kind) refresh({kind:""}); else if (!more) revealStart(); }}>
    {k === "own" ? (ja ? "持っている" : "I own") : (ja ? "ほしい" : "I want")}</button>);
  const reset = <button type="button" className={s.clear} onClick={() => refresh({},true)}>{ja ? "絞り込みを解除" : "Clear filters"}</button>;
  const box = <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="m10 1.5 8 4.7v8.1l-8 4.2-8-4.2V6.2zM2 6.2l8 4.5 8-4.5m-8 4.5v7.8"/></svg>;
  return <div className={s.root}>
    <div className={s.header}>
      <div>
        <h1>{title}</h1>
        <p>{ja ? `${items.length}機種から探す。実装例やコードを調べ、3Dモデルを分解してみよう。` :
          `Explore ${items.length} devices. Find the code, take a model apart or start a build.`}</p>
      </div>
      {classic ? <button className={s.return} type="button" onClick={() => setClassic(false)}>
        ← {ja ? "図鑑に戻る" : "Back to directory"}
      </button> : <>
      {gridTranslation && <LanguageSwitchLink className={s.gridLanguage} to={otherLocale} href={gridTranslation}>
        {ja ? "EN" : "日本語"}
      </LanguageSwitchLink>}
      <button className={s.linksToggle} type="button" aria-controls="directory-links" aria-expanded={linksOpen}
        aria-label={ja ? "図鑑の関連リンク" : "More directory links"} onClick={() => setLinksOpen(!linksOpen)}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <circle cx="4" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="20" cy="12" r="2"/>
        </svg>
      </button>
      <div id="directory-links" className={s.jump} data-expanded={linksOpen}>
        <a href={root + "/use-cases"}>{ja ? "用途別に比較" : "Compare by use"} ↗</a>
        <a href="/directory.md" hrefLang="en">{ja ? "エージェント向け" : "For agents"} ↗</a>
        <a href={root + "/devices#suggest"}>{ja ? "機器を提案" : "Suggest a device"} ↗</a>
        <button type="button" onClick={() => { setClassic(true); setLinksOpen(false); }}>
          {(ja ? "旧ギャラリー" : "Original wall") + " · " + wall.length}</button>
      </div>
      </>}
    </div>
    {classic ? <GadgetWall items={wall} filters={filters} picture={picture} sheet={sheet} locale={locale} /> : <>
    <div ref={filterStart} aria-hidden="true" />
    <section className={s.tools} aria-label={ja ? "機器を探す" : "Find hardware"}>
      <div className={s.toolsRow}>
        <label className={s.find}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="2" fill="none"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input type="search" value={query} autoComplete="off" className="ph-no-capture ph-mask" data-private=""
            placeholder={ja ? "機種名・型番・チップ" : "Model, brand or chip"}
            aria-label={ja ? "機器を検索" : "Search hardware"} maxLength={120} onChange={e => { setQuery(e.target.value); revealStart(); }} />
        </label>
        <button type="button" className={more && privateView ? s.options + " ph-no-capture ph-mask" : s.options}
          aria-expanded={more} aria-controls="more-hardware"
          onClick={() => { setKindsOpen(false); setMore(!more); revealStart(true); }}>
          <svg width="18" height="18" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2 6h8m4 0h4M2 14h4m4 0h8"/><circle cx="12" cy="6" r="2"/><circle cx="8" cy="14" r="2"/></svg>
          {more ? resultLabel : filterLabel}</button>
        <select value={filter.sort} aria-label={ja ? "並べ替え" : "Sort devices"} onChange={e => refresh({sort:e.target.value})}>
          {sorts.map((k,i) => <option value={k} key={k}>{l.sort[i]}</option>)}
        </select>
      </div>
      <div className={s.kinds} data-expanded={kindsOpen}>
      <div className={s.tabs} ref={tabStrip} id="directory-kinds" onClick={e => {
        if ((e.target as Element).closest("button")) setKindsOpen(false);
      }}>
        <button type="button" aria-pressed={!filter.kind && !privateView} onClick={() => { setPrivate(""); refresh({kind:""}); }}>{l.all}</button>
        {specialties.map((kind,i) => <button type="button" key={kind} data-directory-kind={kind} aria-pressed={filter.kind === kind && !privateView}
          onClick={() => { setPrivate(""); refresh({kind:filter.kind === kind ? "" : kind}); }}>
          {l.kinds[i]}{(kind === "3d" || kind === "drawing" || kind === "rotation" || kind === "lesson") && !query && !extra && <span className={s.total}>{counts[kind]}</span>}
        </button>)}
        <span className={s.rule}/>
        {myFilters}
      </div>
      <button className={s.expand} type="button" aria-controls="directory-kinds" aria-expanded={kindsOpen}
        aria-label={kindsOpen ? (ja ? "分類を閉じる" : "Collapse categories") : (ja ? "分類をすべて表示" : "Show all categories")}
        onClick={() => { setKindsOpen(!kindsOpen); setMore(false); revealStart(); }}>
        <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" fill="none" aria-hidden="true">
          <path d={kindsOpen ? "M5 12l5-5 5 5" : "M5 8l5 5 5-5"} />
        </svg>
      </button>
      </div>
    </section>
    <div id="more-hardware" className={s.more} hidden={!more}>
      <div className={s.mobileChoices} data-private="" ><span>{ja?"保存した機器":"My devices"}</span>{myFilters}</div>
      <div className={s.fields}>{fields.map((key,i) => <label key={key}>{l.option[i]}
        <select value={filter[key]} onChange={e => refresh({ [key]: e.target.value })}><option value="">{l.all}</option>
          {options[key].map(([k,v]) => <option value={k} key={k}>{v}</option>)}</select>
      </label>)}</div>
      <div className={s.checks}>{filters.map(({key,label}) =>
        <button type="button" key={key} aria-pressed={filter.tags.includes(key)} onClick={() => refresh({tags:toggle(items,filter.tags,key)})}>{label}</button>)}</div>
    </div>
    {!more && extra > 0 && <div className={s.applied} aria-label={ja ? "絞り込み条件" : "Active filters"} role="group">
      {fields.map(key => {
        const value = options[key].find(([id]) => filter[key] === id)?.[1];
        if (!value) return null;
        const label = key === "budget" ? value + (ja ? "以下" : " or less") : value;
        return <button key={key} type="button" onClick={() => refresh({[key]:""})}
          aria-label={ja ? label + "の絞り込みを解除" : "Remove " + label + " filter"}>
          {label}<span aria-hidden>×</span>
        </button>;
      })}
      {filters.filter(tag => filter.tags.includes(tag.key)).map(({key,label}) =>
        <button type="button" key={key} onClick={() => refresh({tags:filter.tags.filter(t => t !== key)})}
          aria-label={ja ? label + "の絞り込みを解除" : "Remove " + label + " filter"}>
          {label}<span aria-hidden>×</span>
        </button>)}
    </div>}
    <div className={s.count}>
      <span role="status" className={privateView ? "ph-no-capture ph-mask" : undefined}>{ja ? `${results.length}機種` : `${results.length} device${results.length === 1 ? "" : "s"}`}</span>
      {privateView && <span data-private="" className="ph-no-capture ph-mask">{privateView==="own" ? (ja?"持っている":"I own") : (ja?"ほしい":"I want")}</span>}
      {Boolean(query || filter.kind || extra || privateView) && reset}
      <div className={s.layouts} role="group" aria-label={ja ? "表示形式" : "Display layout"}>
        <button type="button" data-layout-mode="cards" aria-pressed={mode === "cards"} onClick={() => layout("cards")}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
            <rect x="1" y="2" width="6" height="8" rx="1"/><rect x="9" y="2" width="6" height="8" rx="1"/><path d="M1 13h6m2 0h6"/>
          </svg><span>{ja ? "カード" : "Cards"}</span>
        </button>
        <button type="button" data-layout-mode="images" aria-pressed={images} onClick={() => layout("images")}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M1 1h4v4H1zM6 1h4v4H6zM11 1h4v4h-4zM1 6h4v4H1zM6 6h4v4H6zM11 6h4v4h-4zM1 11h4v4H1zM6 11h4v4H6zM11 11h4v4h-4z"/>
          </svg><span>{ja ? "画像" : "Images"}</span>
        </button>
        <button type="button" data-layout-mode="list" aria-pressed={mode === "list"} onClick={() => layout("list")}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M1 3h3m2 0h9M1 8h3m2 0h9M1 13h3m2 0h9"/>
          </svg><span>{ja ? "リスト" : "List"}</span>
        </button>
      </div>
    </div>
    {privateView && (loading || unavailable) ? <div className={s.empty}>{unavailable
      ? <button type="button" onClick={retry}>{ja ? "再読み込み" : "Retry loading your choices"}</button>
      : (ja ? "読み込み中…" : "Loading your choices…")}</div> :
    <div {...(privateView ? {"data-private":"","className":"ph-no-capture ph-mask"} : {})}>
    {results.length === 0 ? <div className={s.empty}>
      {help ? <p>{help.message} <a href={help.href}>{help.label}</a></p> :
        <p>{privateView && !query && !extra ? (ja ? "機器の詳細で「持っている」または「ほしい」を選ぶと、ここに表示されます。" : "Open a device and choose “I own this” or “I want this” to save it here.") :
        (ja ? "条件に合う機器がありません。" : "No devices match these filters.")}</p>}{reset}
    </div> : <ul className={mode === "cards" ? s.grid : s.grid + " " + s[mode]} ref={grid}>{results.map((d,n) =>
      <li className={s.tile} key={d.id} data-id={d.id} data-chosen={selected.includes(d.id) || undefined}>
        <a href={d.href} onClick={e => inspect(e,d.id)} aria-haspopup="dialog" data-directory-open={d.id}
          onPointerMove={d.legacy?.spins ? e => spin(e,d.id) : undefined}
          onPointerLeave={e => { const target = e.currentTarget.querySelector<HTMLElement>("[data-spin]"); if (target) target.style.opacity = "0"; }}>
          <div className={s.art}>
            <img src={d.art} alt="" width="640" height="480" loading={n < 8 ? "eager" : "lazy"} draggable={false} />
            {d.legacy?.spins && <span data-spin="" className={s.spin} />}
          </div>
          <div className={s.text}>{!images && <div className={s.type}>{d.form === "other" ? d.categoryLabel : d.formLabel}</div>}
            <h2>{d.title}</h2>{!images && <p>{d.chip || (d.title.startsWith(d.brand) ? (d.features[0] ? featureLabel(d.features[0],locale) : d.categoryLabel) : d.brand)}</p>}
          </div>
        </a>
        {!images && d.hasModel && <div className={s.shortcut}>
          <a className={s.badge} href={root + (d.hasExploded ? "/models/" : "/gallery#view=") + d.id}>
            <span>{box}{d.hasExploded ? (ja ? "分解図" : "Parts") : "3D"} <span aria-hidden>↗</span></span>
            <span className="sr-only"> {d.name}</span>
          </a>
        </div>}
        {!images && <div className={s.bottom}>{filter.kind === "lesson" && d.practice ?
          <a className={s.try} data-start-practice={d.id} href={d.practice}>{ja ? "体験する" : "Start lesson"} <span aria-hidden="true">→</span></a> :
          <span>{d.price || (d.repoCount ? (ja ? "コード " + d.repoCount + "件" : d.repoCount + (d.repoCount === 1 ? " repo" : " repos")) : (ja ? "資料あり" : "Reference"))}</span>}
        <button type="button" aria-pressed={selected.includes(d.id)} aria-label={compareLabel + " " + d.title} onClick={() => choose(d.id)}>
          <b aria-hidden="true">{selected.includes(d.id) ? "✓" : "+"}</b><span>{compareLabel}</span></button></div>}
      </li>)}</ul>}
    </div>}
    <p className={s.caption}>{ja ? "価格は参考価格または概算です。掲載画像には説明用のイラストが含まれます。正確な仕様と価格は各機種の出典をご確認ください。" :
      "Prices are estimates or dated listings. Images are illustrations. Check each device’s sources for current pricing and specifications."}</p>
    <p className={s.dataLinks}>
      <a href={root + "/lessons"}>{ja ? "実機なしで試せる講座" : "Interactive hardware lessons"}</a>
      <a href="/directory.json" download="hackshop-directory.json">{ja ? "全機種のJSONをダウンロード" : "Download all devices (JSON)"}</a>
      <a href="/directory.md" hrefLang="en">{ja ? "APIの使い方（英語）" : "API examples"}</a>
    </p>
    {!!selected.length && <div className={s.tray + (privateView ? " ph-no-capture ph-mask" : "")} data-private={privateView ? "" : undefined}>
      <div className={s.chosen}>{selected.map(value => {
        const d = items.find(x => x.id === value)!;
        return <button key={d.id} type="button" onClick={() => choose(d.id)} aria-label={(ja ? "比較から外す " : "Remove ") + d.title}>
          <img alt="" src={d.art} width="44" height="33"/><span>{d.title}</span> ×</button>;
      })}</div>
      <button type="button" onClick={() => {setSelected([]);setLimit(false);}}>{clear}</button>
      <button type="button" className={s.cta} disabled={selected.length<2} onClick={() => view(selected, "comparison")}>{compareLabel} ({selected.length}/3)</button>
      {limit && <span role="status">{limitCopy}</span>}
    </div>}
    </>}
    {open && <dialog className={s.dialog} ref={dialog} data-private={privateView ? "" : undefined} aria-labelledby="directory-heading" onCancel={e => {e.preventDefault();close();}}
      onKeyDown={e => {
        if (!current || pool.length < 2 || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        if ((e.target as HTMLElement).closest("input,textarea,select,canvas,video,[contenteditable],[role=slider],[data-gallery-inspector]")) return;
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
      }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className={s.inner}>
        <div className={s.dialogBar} data-directory-toolbar="">
          <div className={s.nav}>{!comparing && <>
            <button type="button" aria-label={ja?"前の機器":"Previous device"} disabled={pool.length===1} onClick={() => step(-1)}>‹</button>
            <span>{index+1} / {pool.length}</span>
            <button type="button" aria-label={ja?"次の機器":"Next device"} disabled={pool.length===1} onClick={() => step(1)}>›</button></>}</div>
          {translation && <LanguageSwitchLink className={s.language} to={otherLocale} href={translation}>
            {ja ? "EN" : "日本語"}
          </LanguageSwitchLink>}
          <SharePublic path={share} />
          <button autoFocus type="button" aria-label={ja?"閉じる":"Close"} onClick={close}>×</button>
        </div>
        {comparing ? <div className={s.comparing}><h2 id="directory-heading">{heading}</h2><DeviceCompare privateView={!!privateView} saved={choices} scope={scope} items={shown.map(value => items.find(d => d.id === value)!)}
          onOpen={value => view([value], "comparison")} onRemove={choose} locale={locale} /></div>
          : current && <>
            {selected.length > 1 && <button className={s.back} type="button" onClick={() => view(selected, "comparison")}>
              ← {ja ? "比較表に戻る" : "Back to comparison"}
            </button>}
            <DeviceSheet close={close} key={current.id} privateView={!!privateView} locale={locale} item={current}
            items={privateView ? results : items} onStep={pool.length>1 ? step : undefined} onOpen={value => view([value], "related")}
            compare={<><button type="button" aria-pressed={selected.includes(id)} onClick={() => choose(id)}>
              {selected.includes(id) ? "✓ " : "+ "}{compareLabel}</button>
              {limit && <span role="status">{limitCopy}</span>}</>} /></>}
      </div>
    </dialog>}
  </div>;
}
