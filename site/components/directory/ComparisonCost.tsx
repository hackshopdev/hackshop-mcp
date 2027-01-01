"use client";

import { useEffect, useState, type ReactNode } from "react";
import { isQaSession } from "@/lib/analytics-context";
import {
  applyOwnership, type ComparisonPart, type HardwareComparison,
} from "@/lib/core/hardware-comparison-pricing";
import type { Interest } from "@/lib/device-interest/types";
import { watchInventory } from "@/lib/inventory";
import { readComparison } from "./comparison-request";
import styles from "./Compare.module.css";

type Locale = "en" | "ja";
export type Market = "USD" | "JPY";
type Checks = Map<string, boolean>;
type Result = {
  key: string;
  rows: HardwareComparison[] | null;
};

export function useComparisonCost(
  ids: string[], enabled: boolean, privateView: boolean,
  saved: ReadonlyMap<string, Interest> | undefined, scope: string | null,
) {
  const [result, setResult] = useState<Result>();
  const [attempt, retry] = useState(0);
  const [inventory, setInventory] = useState<string[]>([]);
  const [editing, setEditing] = useState({ scope, checks: new Map<string, boolean>() });
  // An auth transition must immediately forget every manual adjustment.
  if (scope !== editing.scope) setEditing({ scope, checks: new Map() });
  const key = (privateView ? "private:" : "public:") + ids.join(",") + ":" + attempt;
  const selected = ids.join(",");
  const ready = result?.key === key;
  useEffect(() => {
    if (!enabled) return;
    return watchInventory(setInventory);
  }, [enabled]);
  useEffect(() => {
    if (!enabled || ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    let current = true;
    readComparison(selected.split(","), privateView, location.hash, controller.signal, isQaSession())
      .then(rows => { if (current) setResult({ key, rows }); })
      .catch(() => { if (current) setResult({ key, rows: null }); })
      .finally(() => window.clearTimeout(timer));
    return () => {
      current = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, key, privateView, ready, selected]);

  const own = (key: string) => !key.includes("/") && (inventory.includes(key) || saved?.get(key) === "own");
  const rows = ready && result?.rows ? result.rows.map(row => {
    const keys = row.items.filter(p => editing.checks.get(p.ownership_key) ?? own(p.ownership_key));
    return applyOwnership(row, keys.map(p => p.ownership_key));
  }) : [];
  function edit(key: string, state: boolean) {
    const checks = new Map(editing.checks);
    checks.set(key, state);
    setEditing({ scope, checks });
  }
  function reset(useSaved: boolean) {
    const checks: Checks = new Map();
    if (!useSaved) for (const id of ids) checks.set(id, false);
    setEditing({ scope, checks });
  }
  return {
    rows, edit, reset, loading: !ready, failed: ready && !result?.rows, retry: () => retry(n => n + 1),
    changed: rows.some(row => row.items.some(p => p.owned !== own(p.ownership_key))),
    hasOwned: rows.some(row => row.items.some(p => p.owned)),
  };
}

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const yen = new Intl.NumberFormat("en-US", { style: "currency", currency: "JPY", maximumFractionDigits: 0 });

function price(amount: number, market: Market, upper?: number | null) {
  if (market === "JPY") return yen.format(amount) + (upper ? "–" + yen.format(upper) : "");
  return dollars.format(amount) + (upper ? "–" + dollars.format(upper) : "");
}

function Estimate({ row, market, ja }: { row: HardwareComparison; market: Market; ja: boolean }) {
  const jp = market === "JPY";
  const total = jp ? row.japan_estimated_total_jpy : row.estimated_total_usd;
  const subtotal = jp ? row.japan_known_subtotal_jpy : row.known_subtotal_usd;
  const missing = jp ? row.japan_unpriced_missing : row.unpriced_missing;
  const single = row.scope !== "listed_parts";
  const left = row.required_missing;
  const label = single
    ? row.scope === "reference" ? (ja ? "参考情報のみ" : "Reference only") : (ja ? "本体のみ" : "Device only")
    : missing ? (ja ? "判明分の小計" : "Known subtotal") : (ja ? "必須部品の目安" : "Estimated parts");
  // When only an accessory can be priced, don't give its price the visual
  // weight of a complete kit. Keep the known subtotal available for budgeting.
  const board = row.items[0];
  const missingBoard = !single && missing > 0 && !board?.owned &&
    (jp ? !board?.japan?.in_stock : !board || board.price_usd == null || board.unavailable);
  if (!single && missing > 0) return <div className={styles.estimate} data-estimate="partial" role="status" aria-atomic="true">
    <span className="sr-only">{board?.name[ja ? "ja" : "en"]} · </span>
    <strong>{missingBoard ? (ja ? "本体価格を要確認" : "Check device price")
      : (ja ? "部品価格を要確認" : "Check parts prices")}</strong>
    {subtotal != null && <span>{label} {price(subtotal, market)}</span>}
    <span>{ja ? "価格・在庫不明の" + missing + "点を除く" :
      missing === 1 ? "1 item excluded" : missing + " items excluded"}</span>
  </div>;
  const amount = total ?? subtotal;
  const max = jp ? row.japan_estimated_max_total_jpy : total != null ? row.estimated_max_total_usd : single && left ? row.items[0]?.max_price_usd : null;
  return <div className={styles.estimate} role="status" aria-atomic="true">
    <span className="sr-only">{row.items[0]?.name[ja ? "ja" : "en"]} · </span>
    <span>{label}</span>
    <strong>{amount == null ? (ja ? "要確認" : "Check price") : price(amount, market, max)}</strong>
    {!left ? <span className={styles.covered}>{ja ? "手元にあります" : "Already on hand"}</span>
      : missing ? <span>{ja ? missing + "点は価格・在庫要確認" : missing + " without a usable price"}</span>
        : !single && <span>{ja ? "あと" + left + "点" : left === 1 ? "1 item left" : left + " items left"}</span>}
  </div>;
}

function sourceName(url: string) {
  try { return new URL(url).hostname.replace(/^(www|shop)\./, ""); }
  catch { return ""; }
}

function Source({ url, label, ja }: { url: string | null; label: string; ja: boolean }) {
  if (!url?.startsWith("https://") || !sourceName(url)) return null;
  return <a className={styles.source} href={url} target="_blank" rel="noopener noreferrer">
    {label || sourceName(url)}<span aria-hidden> ↗</span>
    <span className="sr-only">{ja ? "（新しいタブ）" : " (new tab)"}</span>
  </a>;
}

function Part({
  item, locale, market, name, buying, edit,
}: {
  item: ComparisonPart; locale: Locale; market: Market; name: string; buying: boolean;
  edit: (key: string, own: boolean) => void;
}) {
  const ja = locale === "ja";
  const jp = market === "JPY";
  const board = item.part_id === "board";
  const description = board ? (ja ? "本体" : "Device") : item.name[locale];
  const unit = jp ? item.japan?.price_jpy : item.price_usd;
  const vendor = jp ? item.japan?.source : item.source;
  const checked = jp ? item.japan?.checked : item.checked;
  const soldOut = jp ? item.japan && !item.japan.in_stock : item.unavailable;
  const qty = item.quantity;
  const amount = unit == null ? null : unit * qty;
  const upper = !jp && item.max_price_usd != null ? item.max_price_usd * qty : null;
  return <li data-price-part={item.part_id}>
    <div className={styles.partLabel}>
      {qty > 1 ? qty + " × " : ""}{description}
      {jp ? item.japan && <small>{item.japan.product}</small> : item.variant && <small>{item.variant}</small>}
    </div>
    <div className={styles.partPrice} data-owned={item.owned}>
      {amount == null ? (ja ? "価格未確認" : "No quote")
        : <>{!jp && item.price_kind === "estimate" && (ja ? "目安 " : "Est. ")}{price(amount, market, upper)}</>}
    </div>
    {soldOut && <span className={styles.stock}>
      {!jp && item.unavailable_reason === "end_of_life" ? (ja ? "生産終了" : "Discontinued")
        : (ja ? "確認時は在庫切れ" : "Sold out when checked")}
      {!jp && item.stock_checked && item.stock_checked !== checked && <time dateTime={item.stock_checked}>{item.stock_checked}</time>}
    </span>}
    {item.required && <label className={styles.have}>
      <input type="checkbox" data-part-key={item.ownership_key} checked={item.owned}
        onChange={event => edit(item.ownership_key, event.currentTarget.checked)} />
      <span>{ja ? "持っている" : "I have " + (qty > 1 ? "these" : "this")}
        <span className="sr-only"> {name}{!board ? " · " + item.name[locale] : ""}</span>
      </span>
    </label>}
    {item.in_box && !item.owned && buying && <span className={styles.boxNote}>{item.in_box[locale]}</span>}
    {checked && <time dateTime={checked}>{checked}</time>}
    {vendor && <Source url={vendor} label={jp ? item.japan!.seller : ""} ja={ja} />}
  </li>;
}

export function ComparisonCostRows({
  rows, market, locale, edit,
}: {
  rows: HardwareComparison[]; market: Market; locale: Locale; edit: (key: string, own: boolean) => void;
}) {
  const ja = locale === "ja";
  function line(id: string, title: string, contents: (row: HardwareComparison) => ReactNode) {
    return <tr data-comparison-row={id} key={id}>
      <th scope="row" className={styles.key}><span>{title}</span></th>
      {rows.map(row => <td key={row.device_id} className={styles.cell}>
        <span className={styles.mobileLabel} aria-hidden>{title}</span>{contents(row)}
      </td>)}
    </tr>;
  }
  function parts(row: HardwareComparison, required: boolean) {
    const list = row.items.filter(item => item.required === required);
    return list.length ? <ul className={styles.parts}>{list.map(item =>
      <Part key={item.part_id} item={item} locale={locale} market={market} name={row.items[0].name[locale]} buying={!row.items[0].owned} edit={edit} />)}
    </ul> : <span className={styles.missing}>{ja ? "記載なし" : "None listed"}</span>;
  }
  return <>
    {line("estimate", ja ? "残りの費用" : "Still to buy", row => <Estimate row={row} market={market} ja={ja} />)}
    {line("model", ja ? "購入前の確認" : "Before buying", row => <div className={styles.modelCheck}>
      {row.check[locale]}
      <Source url={row.check_source} label={ja ? "資料を確認" : "View source"} ja={ja} />
    </div>)}
    {rows.some(row => row.setup_time) && line("time", ja ? "設定時間" : "Setup time",
      row => row.setup_time?.[locale] ?? <span className={styles.missing}>{ja ? "目安なし" : "No estimate"}</span>)}
    {line("required", ja ? "本体・必須部品" : "Device & essentials", row => parts(row, true))}
    {rows.some(row => row.items.some(p => !p.required)) &&
      line("optional", ja ? "任意・合計外" : "Optional · excluded", row => parts(row, false))}
  </>;
}
