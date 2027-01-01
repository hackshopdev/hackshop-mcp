"use client";

import type { ReactNode } from "react";
import { BuildFileLink } from "./BuildFileLink";
import { track } from "@/lib/analytics";
import { sellerCapacity, sellerSelection } from "@/lib/store-links";
import { overseasStoreLabel, yen } from "@/lib/japanese-sellers";
import { offerDetail, type JapaneseList, type JapaneseListItem } from "@/lib/japanese/shopping-list";
import styles from "./part-offers.module.css";

/** Where one part can be bought: checked Japanese shops, else an Amazon.co.jp search, then the overseas store. */
export function JapanesePartOffers({ item, deviceId, surface }: { item: JapaneseListItem; deviceId: string; surface: string }) {
  const hint = item.kind === "board" && sellerSelection(deviceId, "ja");
  const capacity = item.kind === "board" ? sellerCapacity(deviceId) : undefined;
  const link = (href: string, retailer: "jp" | "amazon_jp" | "overseas", children: ReactNode) => (
    <a href={href} target="_blank" rel="noreferrer" data-shop-device={deviceId} data-shop-kind={item.kind}
      onClick={() => track("part_link_clicked", { device_id: deviceId, kind: item.kind, retailer, cta_surface: surface })}>
      {children} ↗
    </a>
  );
  if (item.kind === "printed") {
    return item.printUrl ? <div className={styles.offers}><p><BuildFileLink href={item.printUrl} title="造形データ（STL）" deviceId={deviceId} format="stl" /></p></div> : null;
  }
  return (
    <div className={styles.offers}>
      {item.offers.map((offer) => (
        <p key={offer.url}>
          {"alternative" in offer && offer.alternative && <strong>別仕様（合計に含めない） </strong>}
          {link(offer.url, "jp", `${offer.seller}で見る：${offer.product}`)}
          <span className={offer.inStock ? undefined : styles.soldOut}>{offerDetail(offer)}</span>
        </p>
      ))}
      {item.searchUrl && <p>{link(item.searchUrl, "amazon_jp", "Amazon.co.jpで探す")}<span>検索結果は未確認です。型番と販売元を確かめてください。</span></p>}
      {item.searchUrl && !item.overseasUrl && hint && <p>{hint}</p>}
      {item.overseasUrl && <p className={styles.overseas}>
        {link(item.overseasUrl, "overseas", overseasStoreLabel(item.overseasUrl) + (capacity ? " · " + capacity.primary : ""))}
        {capacity && <> / {link(capacity.url, "overseas", capacity.alternate)}</>}
        {!capacity && hint && <span>{hint}</span>}
      </p>}
      {item.offers.length === 0 && !item.searchUrl && !item.overseasUrl && <p>購入先は未登録です。</p>}
    </div>
  );
}

export function JapaneseListTotal({ list }: { list: JapaneseList }) {
  return (
    <p>
      {list.totalJpy !== null
        ? <>必須の部品は国内ショップでそろいます。合計の目安は <strong>{yen(list.totalJpy)}</strong>（税込、送料別）です。</>
        : `国内ショップの在庫を確認できていない必須部品：${list.missing.join("、")}。`}
      {" "}手元にあるケーブルや電源が使えれば、買い足す必要はありません。
    </p>
  );
}
