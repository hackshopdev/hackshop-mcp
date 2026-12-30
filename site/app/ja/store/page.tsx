import Link from "next/link";
import { partNameJa } from "@/app/(en)/tools/_components/UtilitiesParts";
import { CardList } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import { StoreLinkOut } from "@/components/StoreLinkOut";
import { StoreCard } from "@/components/store/StoreCard";
import ui from "@/components/ui.module.css";
import { fetchEbayListingsMany, isEbayConfigured } from "@/lib/ebay";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { amazonJapanFrom, japanesePartSellersFor, yen } from "@/lib/japanese-sellers";
import { storeLabelJa } from "@/lib/japanese/store-labels";
import { commonParts, storeBoards, storeBoardsByGroup, type StoreGroup } from "@/lib/store";
import { formatUsd } from "@/lib/tools/sources";
import styles from "../../(en)/store/store.module.css";

export const metadata = japaneseMetadata("/store", "Muse ボードと部品を探す", "Muse ガジェット用のボードと必要な部品を確認し、新品の販売店や中古の出品を比較できます。");
export const revalidate = 3600;

const GROUP_TITLES: Record<StoreGroup, string> = {
  featured: "gadgets.muse.ai 掲載のボード",
  esp32: "そのほかの Muse 対応ボード",
  linux: "Linux 機",
  "linux-community": "中古ミニPC（コミュニティによる構成案）",
};

export default async function Page() {
  const boards = storeBoards();
  const groups = storeBoardsByGroup();
  const ebayLive = isEbayConfigured();
  const listings = ebayLive
    ? await fetchEbayListingsMany(Object.fromEntries(boards.map((board) => [board.device_id, board.ebay.query])), 3)
    : {};
  return (
    <div className={`${ui.page} ${catalogue.page}`}>
      <HashOpen />
      <div className={`${ui.shell} ${catalogue.shell}`}>
        <header className={catalogue.hero}>
          <p className={ui.eyebrow}>部品と販売店</p>
          <h1>Muse ボードと部品を探す</h1>
          <p className={catalogue.lede}>
            ボード本体と追加部品をまとめて確認できます。国内ショップで在庫を確認できたものは円（税込）、それ以外は米ドルの目安です。送料、在庫、付属品は購入先でご確認ください。
          </p>
          <div className={catalogue.heroActions}>
            <a className={ui.btnPrimary} href="#featured">
              ボードを見る
            </a>
            <Link className={ui.btnSecondary} href="/ja/tools/muse-board-picker">
              用途からボードを選ぶ
            </Link>
          </div>
          <p className={catalogue.note}>
            購入手続きは各販売店で行います。一部のリンクを通じて購入すると Hackshop に紹介料が入る場合があります。
          </p>
        </header>

        <nav className={styles.jump} aria-label="ページ内の項目">
          {groups.map((group) => (
            <a key={group.id} href={`#${group.id}`}>
              {GROUP_TITLES[group.id]} <span>{group.boards.length}</span>
            </a>
          ))}
          <a href="#parts">共通の部品</a>
        </nav>

        {groups.map((group) => (
          <section className={`${catalogue.section} ${styles.group}`} id={group.id} key={group.id} aria-labelledby={`${group.id}-h`}>
            <div className={catalogue.head}>
              <h2 id={`${group.id}-h`}>{GROUP_TITLES[group.id]}</h2>
            </div>
            <CardList
              locale="ja"
              label={GROUP_TITLES[group.id]}
              cards={group.boards.map((board) => (
                <StoreCard
                  key={board.device_id}
                  board={board}
                  listings={listings[board.device_id] ?? null}
                  ebayLive={ebayLive}
                  locale="ja"
                />
              ))}
            />
          </section>
        ))}

        <section className={`${catalogue.section} ${styles.group}`} id="parts" aria-labelledby="parts-h">
          <div className={catalogue.head}>
            <h2 id="parts-h">複数の工作で使う部品</h2>
          </div>
          <ul className={styles.parts}>
            {commonParts().map((part) => {
              const shops = japanesePartSellersFor(part.name);
              return <li key={part.name}>
                <div>
                  <strong>{partNameJa(part.name)}</strong>
                  {shops[0] ? <span className={ui.muted}>{yen(shops[0].priceJpy)}から（税込）</span> : part.est_price_usd !== null ? <span className={ui.muted}>約 {formatUsd(part.est_price_usd)}</span> : null}
                </div>
                <div className={catalogue.links}>
                  {shops.map((shop) => (
                    <StoreLinkOut key={shop.url} href={shop.url} title={shop.product} event={{ kind: "part", seller: shop.seller }}>
                      {`${shop.seller}：${shop.product}`}
                    </StoreLinkOut>
                  ))}
                  {part.links.filter((link, i, all) => link.kind !== "search" || (shops.length === 0 && all.findIndex((other) => other.kind === "search") === i)).map((link) => (
                    <StoreLinkOut key={link.url} href={link.kind === "search" ? amazonJapanFrom(link.url) : link.url} event={{ kind: "part", seller: link.label }}>
                      {link.kind === "search" ? "Amazon.co.jpで検索" : storeLabelJa(link.label)}
                    </StoreLinkOut>
                  ))}
                </div>
              </li>;
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
