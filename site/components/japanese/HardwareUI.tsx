import { formatUsd } from "@/lib/tools/sources";
import { CollectionCover } from "@/components/editorial/CollectionCover";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "@/components/japanese/japanese.module.css";
import type { BuildPlan } from "@/lib/build-plan/types";
import { partNameJa } from "@/app/(en)/tools/_components/UtilitiesParts";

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
  const list = plan.shopping_list;
  return <section className={styles.section}>
    <h2>部品と費用</h2>
    <p>{list.est_total_usd == null ? "合計の見積もりはありません。" : `掲載部品の概算合計は US${formatUsd(list.est_total_usd)} です。`} 価格の確認日 <time>{list.price_checked}</time>。注文前に販売店で型番、数量、送料を確認してください。</p>
    <table className={styles.table}><thead><tr><th>部品</th><th>数量</th><th>区分</th><th>入手先</th></tr></thead>
      <tbody>{list.items.map(item => <tr key={item.part_id}><th scope="row">{partNameJa(item.name)}</th><td>{item.qty}</td><td>{item.required ? "必須" : "任意"}</td><td>{item.url ? <a href={item.url} data-shop-device={item.url_kind === "print" ? undefined : plan.device_id}>{item.url_kind === "print" ? "造形データ" : item.url_kind === "search" ? "販売先を検索" : "販売ページ"}</a> : "未登録"}</td></tr>)}</tbody>
    </table>
  </section>;
}
