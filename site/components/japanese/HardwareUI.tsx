import { formatUsd } from "@/lib/tools/sources";
import { CollectionCover } from "@/components/editorial/CollectionCover";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "@/components/japanese/japanese.module.css";
import type { BuildPlan } from "@/lib/build-plan/types";
import { japaneseShoppingList } from "@/lib/japanese/shopping-list";
import { JapaneseListTotal, JapanesePartOffers } from "./JapanesePartOffers";
import offers from "./part-offers.module.css";

export function HardwarePage({ title, intro, children, cover }: { title: string; intro: string; cover?: "models"; children: ReactNode }) {
  const hero = <header className={styles.hero}><h1>{title}</h1><p>{intro}</p></header>;
  return <div className={styles.page}>
    {cover ? <CollectionCover kind={cover} locale="ja">{hero}</CollectionCover> : hero}
    {children}
  </div>;
}

export function HardwareLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link className={styles.primary} href={href}>{children}</Link>;
}

export function HardwareParts({ plan }: { plan: BuildPlan }) {
  const list = japaneseShoppingList(plan);
  const usd = plan.shopping_list.est_total_usd;
  const boardDate = plan.shopping_list.board_price_checked;
  return <section className={styles.section} id="parts">
    <h2>部品と国内の購入先</h2>
    <JapaneseListTotal list={list} />
    <ul className={offers.list}>{list.items.map(item => <li key={item.id}>
      <div className={offers.name}><strong>{item.name}</strong><span>{item.qty}個・{item.required ? "必須" : "任意"}</span></div>
      <JapanesePartOffers item={item} deviceId={plan.device_id} surface="build_page_ja" />
    </li>)}</ul>
    <p className={styles.meta}>
      {usd == null ? "" : `海外ショップでそろえる場合の概算は US${formatUsd(usd)} です（部品価格は${plan.shopping_list.price_checked}確認）。`}
      {boardDate && `海外ショップの本体価格は${boardDate}に確認しました。`}
      価格と在庫は確認日時点のものです。注文前に販売店で型番、在庫、送料を確認してください。
    </p>
  </section>;
}
