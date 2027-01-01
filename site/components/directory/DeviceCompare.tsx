"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { EagerImage } from "@/components/renders/EagerImage";
import { featureLabel } from "@/lib/directory-labels";
import type { DirectoryCard } from "@/lib/directory-ui";
import type { Interest } from "@/lib/device-interest/types";
import { track } from "@/lib/analytics";
import { ComparisonCostRows, useComparisonCost, type Market } from "./ComparisonCost";
import styles from "./Compare.module.css";

type Props = {
  items: DirectoryCard[];
  locale: "en" | "ja";
  privateView?: boolean;
  saved?: ReadonlyMap<string, Interest>;
  scope?: string | null;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
};
type Row = { key: string; label: string; values: (string | null)[] };

function specs(items: DirectoryCard[], locale: Props["locale"], differences: boolean) {
  const ja = locale === "ja";
  const features = items.map(item => [...new Set(item.features.map(tag => featureLabel(tag, locale)))]);
  const rows: Row[] = [
    { key: "price", label: ja ? "参考価格" : "Price guide", values: items.map(item => item.price) },
    { key: "chip", label: ja ? "チップ" : "Chip", values: items.map(item => item.chip) },
    { key: "support", label: "Hackshop", values: items.map(item => item.build
      ? (ja ? "製作プラン" : "Build plan") : (ja ? "参考情報のみ" : "Reference only")) },
    { key: "brand", label: ja ? "ブランド" : "Brand", values: items.map(item => item.brand) },
    { key: "form", label: ja ? "形状" : "Form", values: items.map(item => item.formLabel) },
    { key: "category", label: ja ? "カテゴリー" : "Category", values: items.map(item => item.categoryLabel) },
    { key: "features", label: ja ? "特徴・用途" : "Features & uses",
      values: features.map(tags => tags.length ? tags.filter(tag => !differences || !features.every(list => list.includes(tag)))
        .sort().join(ja ? "、" : " · ") || (ja ? "共通項目のみ" : "Shared tags only") : null) },
    { key: "repos", label: ja ? "リポジトリ数" : "Linked repos", values: items.map(item => String(item.repoCount)) },
    { key: "model", label: ja ? "3D表示" : "3D views", values: items.map(item => {
      if (item.hasModel && item.hasExploded) return ja ? "3Dモデル・分解図" : "Model + exploded view";
      if (item.hasExploded) return ja ? "分解図" : "Exploded view";
      return item.hasModel ? (ja ? "3Dモデル" : "3D model") : (ja ? "未対応" : "Unavailable");
    }) },
    { key: "checked", label: ja ? "確認日" : "Checked", values: items.map(item => item.checked) },
  ];
  return differences ? rows.filter(row => new Set(row.values).size > 1) : rows;
}

export function DeviceCompare({ items, locale, onOpen, onRemove, privateView = false, saved, scope = null }: Props) {
  const ja = locale === "ja";
  const [differences, setDifferences] = useState(false);
  const [showCost, setShowCost] = useState(false);
  const [market, setMarket] = useState<Market>(ja ? "JPY" : "USD");
  const cost = useComparisonCost(items.map(item => item.id), showCost, privateView, saved, scope);
  function selectCost(next: boolean) {
    if (next && !showCost && !privateView) track("directory_cost_viewed", { count: items.length, locale });
    setShowCost(next);
  }
  const [edge, setEdge] = useState<"none" | "left" | "right" | "middle">("none");
  const scroller = useRef<HTMLDivElement>(null);
  const removeButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const scrollHint = useId();
  const tableId = useId();
  const overflow = edge !== "none";
  const filtered = !showCost && differences && items.length > 1;
  const rows = specs(items, locale, filtered);
  const missing = ja ? "記載なし" : "Not listed";

  useEffect(() => {
    const viewport = scroller.current;
    if (!viewport) return;
    function measure() {
      if (!viewport) return;
      const end = viewport.scrollWidth - viewport.clientWidth;
      setEdge(end <= 1 ? "none" : viewport.scrollLeft <= 1 ? "left"
        : viewport.scrollLeft >= end - 1 ? "right" : "middle");
    }
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(viewport);
    if (viewport.firstElementChild) observer?.observe(viewport.firstElementChild);
    viewport.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      viewport.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [items.length]);

  function move(direction: number) {
    const viewport = scroller.current;
    if (viewport) viewport.scrollBy({ left: direction * viewport.clientWidth * .75 });
  }

  if (!items.length) return null;
  return <section className={styles.root} aria-label={ja ? "機器の比較表" : "Device comparison"}>
    <div className={styles.tools}>
      <div className={styles.switcher} role="group" aria-label={ja ? "比較項目" : "Compare by"}>
        <button type="button" aria-pressed={!showCost} aria-controls={tableId} data-comparison-mode="specs"
          onClick={() => selectCost(false)}>{ja ? "仕様" : "Specs"}</button>
        <button type="button" aria-pressed={showCost} aria-controls={tableId} data-comparison-mode="cost"
          onClick={() => selectCost(true)}>{ja ? "部品と費用" : "Parts & cost"}</button>
      </div>
      {showCost && <div className={styles.switcher} role="group" aria-label={ja ? "販売地域と通貨" : "Choose market and currency"}>
        <button type="button" aria-pressed={market === "USD"} aria-controls={tableId} data-market="USD"
          onClick={() => setMarket("USD")}>US$</button>
        <button type="button" aria-pressed={market === "JPY"} aria-controls={tableId} data-market="JPY"
          onClick={() => setMarket("JPY")}>{ja ? "国内 ¥" : "JP ¥"}</button>
      </div>}
      {!showCost && items.length > 1 && <label className={styles.toggle}>
        <input type="checkbox" checked={filtered} aria-controls={tableId}
          onChange={event => setDifferences(event.currentTarget.checked)} />
        {ja ? "違いだけ表示" : "Differences only"}
      </label>}
      {overflow && <div className={styles.scrollTools}>
        <button type="button" disabled={edge === "left"} aria-label={ja ? "左にスクロール" : "Scroll left"}
          aria-controls={tableId} onClick={() => move(-1)}>←</button>
        <span id={scrollHint}>{ja ? "横にスワイプ" : "Swipe to compare"}</span>
        <button type="button" disabled={edge === "right"} aria-label={ja ? "右にスクロール" : "Scroll right"}
          aria-controls={tableId} onClick={() => move(1)}>→</button>
      </div>}
    </div>
    {showCost && <div className={styles.planNote} data-private="" aria-live="polite">
      {cost.loading ? <span role="status">{ja ? "部品と価格を読み込んでいます…" : "Loading parts and prices…"}</span>
        : cost.failed ? <><span>{ja ? "価格を取得できませんでした。機器のページもご参照ください。" : "Prices are unavailable. You can still open the device pages."}</span>
          <button type="button" onClick={cost.retry}>{ja ? "再試行" : "Retry"}</button></> : <>
          <span>{ja ? "手元にある部品にチェック。保存済みのリストは変わりません。"
            : "Check what you have. Changes here leave your saved lists untouched."}</span>
          <div className={styles.presets}>
            <button type="button" disabled={!cost.hasOwned} data-cost-reset="empty"
              onClick={() => cost.reset(false)}>{ja ? "すべて購入" : "Start from scratch"}</button>
            <button type="button" disabled={!cost.changed} data-cost-reset="saved"
              onClick={() => cost.reset(true)}>{ja ? "保存時に戻す" : "Use saved items"}</button>
          </div>
        </>}
    </div>}
    <div ref={scroller} className={styles.viewport} role="region" aria-label={showCost
      ? (ja ? "部品と費用" : "Parts and costs") : (ja ? "機器の仕様" : "Device specifications")}
      tabIndex={overflow ? 0 : undefined} aria-describedby={overflow ? scrollHint : undefined}>
      <table id={tableId} className={styles.matrix} data-devices={items.length}>
        <caption className="sr-only">{showCost ? (ja ? "本体・部品の費用" : "Hardware and parts costs") + " · " + market
          : ja ? "機器ごとの仕様と対応状況" : "Specifications and Hackshop support by device"}</caption>
        <thead>
          <tr>
            <th scope="col" className={styles.key}><span>{ja ? "機種" : "Device"}</span></th>
            {items.map((item, index) => {
              const remove = ja ? item.name + "を比較から外す" : "Remove " + item.name + " from comparison";
              return <th key={item.id} scope="col" className={styles.device} aria-label={item.name}>
                <button type="button" className={styles.open} onClick={() => onOpen(item.id)}
                  aria-label={ja ? item.name + "の詳細を表示" : "Quick view " + item.name}>
                  <span className={styles.art}><EagerImage src={item.art} alt="" width={180} height={140} /></span>
                  <span>{item.name}</span>
                </button>
                <button type="button" className={styles.remove} aria-label={remove} title={remove}
                  ref={button => { removeButtons.current[index] = button; }}
                  onClick={event => {
                    if (items.length > 2 && event.currentTarget === document.activeElement) {
                      (removeButtons.current[index + 1] ?? removeButtons.current[index - 1])?.focus();
                    }
                    onRemove(item.id);
                  }}><span aria-hidden>×</span></button>
              </th>;
            })}
          </tr>
        </thead>
        {showCost && cost.rows.length > 0 && <tbody className="ph-no-capture ph-mask" data-private="">
          <ComparisonCostRows rows={cost.rows} market={market} locale={locale} edit={cost.edit} />
        </tbody>}
        <tbody>
          {!showCost && rows.map(row => <tr key={row.key}>
            <th scope="row" className={styles.key}><span>{row.label}</span></th>
            {items.map((item, i) => <td key={item.id} className={styles.cell} data-spec={row.key}>
              <span className={styles.mobileLabel} aria-hidden>{row.label}</span>
              {!row.values[i] ? <span className={styles.missing}>{missing}</span>
                : row.key === "checked" ? <time dateTime={item.checked}>{item.checked}</time> : row.values[i]}
            </td>)}
          </tr>)}
          <tr>
            <th scope="row" className={styles.key}><span>{ja ? "リンク" : "Links"}</span></th>
            {items.map(item => <td key={item.id} className={styles.cell}>
              <div className={styles.links}>
                <Link href={item.href} prefetch={false}>
                  {ja ? "機器のページ" : "Device page"}<span className="sr-only"> {item.name}</span>
                </Link>
                {item.hasExploded && <a href={(ja ? "/ja" : "") + "/models/" + item.id}>
                  {ja ? "部品と分解図" : "Explore parts"}<span className="sr-only"> {item.name}</span>
                </a>}
                {item.build && <a href={(ja ? "/ja" : "") + "/build/" + item.id}>
                  {ja ? "製作計画" : "Build plan"}<span className="sr-only"> {item.name}</span>
                </a>}
                {item.official?.startsWith("https://") && <a href={item.official} target="_blank" rel="noopener noreferrer">
                  {ja ? "製品情報" : "Product source"}<span aria-hidden> ↗</span>
                  <span className="sr-only"> {item.name} {ja ? "（新しいタブ）" : "(new tab)"}</span>
                </a>}
              </div>
            </td>)}
          </tr>
        </tbody>
      </table>
    </div>
    <p role="status" className={styles.note}>
      {showCost && (market === "JPY"
        ? (ja ? "円は確認日に在庫のあった国内店の税込価格です。送料と任意部品を除きます。 " : "Yen estimates use in-stock Japanese listings on the dates shown, including tax. Shipping and optional extras are excluded. ")
        : (ja ? "米ドルは不足する必須部品の価格です。税・送料・任意部品を除きます。 " : "USD estimates cover missing essentials before tax and shipping. Optional extras are excluded. "))}
      {!rows.length && filtered && (ja ? "仕様に違いはありません。 " : "All listed specifications match. ")}
      {ja ? "価格は目安です。最新の価格と在庫は販売元でご確認ください。" : "Check current prices and stock with the seller."}
    </p>
  </section>;
}
