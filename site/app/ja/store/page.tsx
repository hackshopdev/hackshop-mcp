import { formatUsd } from "@/lib/tools/sources";
import { partNameJa } from "@/app/(en)/tools/_components/UtilitiesParts";
import Link from "next/link";
import { StoreLinkOut } from "@/components/StoreLinkOut";
import { ProductTile } from "@/components/ProductTile";
import { StartBuildButton } from "@/components/StartBuildButton";
import { TellMyAgent } from "@/components/TellMyAgent";
import styles from "@/components/japanese/japanese.module.css";
import { boardPromptJa } from "@/lib/japanese/PlannerCopy";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { storeLabelJa } from "@/lib/japanese/store-labels";
import { storeBoards, commonParts } from "@/lib/store";
import { fetchEbayListingsMany, isEbayConfigured } from "@/lib/ebay";

export const metadata = japaneseMetadata("/store", "Muse ボードと部品を探す", "Muse ガジェット用のボードと必要な部品を確認し、新品の販売店や中古の出品を比較できます。");
export const revalidate = 3600;

export default async function Page() {
  const boards = storeBoards();
  const listings = isEbayConfigured() ? await fetchEbayListingsMany(Object.fromEntries(boards.map(b => [b.device_id, b.ebay.query])), 3) : {};
  return <div className={styles.page}><header className={styles.hero}><h1>Muse ボードと部品を探す</h1>
    <p>ボード本体と追加部品をまとめて確認できます。価格は米ドルの目安です。送料、在庫、付属品は購入先でご確認ください。</p>
    <p>購入手続きは各販売店で行います。一部のリンクを通じて購入すると Hackshop に紹介料が入る場合があります。</p>
    <div className={styles.actions}><Link className={styles.primary} href="/ja/tools/muse-board-picker">用途からボードを選ぶ</Link><a href="#parts">共通の部品を見る</a></div></header>
    <section className={styles.grid}>{boards.map(b => <article key={b.device_id} id={b.slug ?? b.device_id} className={styles.card}>
      <ProductTile deviceId={b.device_id} name={storeLabelJa(b.name)} hasPhoto={b.has_photo} /><h2>{storeLabelJa(b.name)}</h2><p>{b.support === "official" ? "公式 SDK 対応" : "コミュニティによる構成案"}</p>
      <p>本体 {b.est_board_usd === null ? "価格未確認" : `約 ${formatUsd(b.est_board_usd)}`}{b.est_total_usd !== null && ` · 必要部品を含む概算 ${formatUsd(b.est_total_usd)}`}</p>
      <div className={styles.actions}>{b.buy.map(l => <StoreLinkOut key={l.url} href={l.url} event={{ kind: "board", seller: l.label, device_id: b.device_id }}>{storeLabelJa(l.label)} で見る</StoreLinkOut>)}
        <StoreLinkOut href={b.ebay.newest_url} event={{ kind: "ebay_search", seller: "eBay", device_id: b.device_id }}>eBay で中古を探す</StoreLinkOut></div>
      {listings[b.device_id]?.map(l => <p key={l.url}><StoreLinkOut href={l.url} event={{ kind: "ebay_listing", seller: "eBay", device_id: b.device_id }}>{l.title}</StoreLinkOut></p>)}
      <details><summary>部品と数量</summary><ul>{b.parts.filter(p => p.qty > 0).map(p => <li key={p.name}>{p.qty} × {p.url ?
        <StoreLinkOut href={p.url} event={{ kind: "part", seller: p.seller ?? "seller", device_id: b.device_id }}>{partNameJa(p.name)}</StoreLinkOut> : partNameJa(p.name)}（{p.required ? "必須" : "任意"}）</li>)}</ul></details>
      <div className={styles.actions}><StartBuildButton deviceId={b.device_id} source="store" label="この工作を保存" busyLabel="保存中…" className={styles.primary} /><Link href={`/ja/build/${b.device_id}`}>製作手順</Link><Link href={`/ja/devices/${b.device_id}#reviews`}>ユーザーの評価</Link></div>
      <TellMyAgent locale="ja" label="エージェントに相談" surface="store_card" prompt={boardPromptJa(b.name, b.device_id)} />
    </article>)}</section>
    <section id="parts" className={styles.section}><h2>複数の工作で使う部品</h2><ul>{commonParts().map(p => <li key={p.name}>{partNameJa(p.name)}　{p.links.map(l => <StoreLinkOut key={l.url} href={l.url} event={{ kind: "part", seller: l.label }}>{storeLabelJa(l.label)}　</StoreLinkOut>)}</li>)}</ul></section></div>;
}
