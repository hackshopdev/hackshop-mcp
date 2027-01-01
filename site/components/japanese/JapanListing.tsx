"use client";

import Link from "next/link";
import { boardPath } from "@/lib/board-slugs";
import { track } from "@/lib/analytics";
import { japaneseBoardOffer, japaneseDate, yen } from "@/lib/japanese-sellers";
import styles from "./JapanListing.module.css";

export function JapanListing({ id, surface }: { id: string; surface: "named" | "suggested" | "board_picker" }) {
  const shop = japaneseBoardOffer(id);
  const path = boardPath(id);
  const section = id === "m5stack-stopwatch" ? "buy" : "where-to-buy";
  if (!shop || !path) return null;
  return (
    <div className={styles.japanListing}>
      <span>{shop.product}・{yen(shop.priceJpy)}（税込）</span>
      <span>{shop.seller}で{shop.inStock ? "在庫あり" : "在庫切れ"}（{japaneseDate(shop.checked)}確認）</span>
      <Link href={`/ja${path}#${section}`} className={styles.textLink} data-plan-shops={id} aria-label={`${shop.product}の国内の購入先を見る`}
        onClick={() => track("plan_japan_shops_clicked", { device_id: id, cta_surface: surface, locale: "ja" })}>
        国内の購入先を見る →
      </Link>
    </div>
  );
}
