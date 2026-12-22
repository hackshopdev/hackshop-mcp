import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./collection.module.css";
import { EagerImage } from "@/components/renders/EagerImage";

const covers = {
  models: {
    image: "/renders/seeed-sensecap-watcher/hero.webp", href: "/models/seeed-sensecap-watcher",
    name: "SenseCAP Watcher", en: "Explore the 3D model", ja: "3Dモデルの内部を見る",
  },
  resources: {
    image: "/renders/geekmagic-smalltv-ultra/hero.webp", href: "/reverse-engineering/geekmagic-ultra-desk-signal",
    name: "SmallTV Ultra", en: "Build a desk sign", ja: "卓上サインを作る",
  },
  tools: {
    image: "/tools/workbench.webp", href: "/tools/muse-board-picker", photo: true,
    name: "Muse board picker", en: "Find your board in four questions", ja: "4つの質問でボードを選ぶ",
  },
};

export type Collection = keyof typeof covers;
export function CollectionCover({ kind, locale = "en", children }: { kind: Collection; locale?: "en" | "ja"; children: ReactNode }) {
  const item = covers[kind];
  const name = kind === "tools" && locale === "ja" ? "Muse ボード選び" : item.name;
  return <div className={styles.cover}>
    <div className={styles.intro}>{children}</div>
    <Link className={"photo" in item ? `${styles.visual} ${styles.scene}` : styles.visual} href={(locale === "ja" ? "/ja" : "") + item.href}>
      <EagerImage src={item.image} alt="" width="800" height="450" />
      <span className={styles.caption}><strong>{name}</strong><span>{item[locale]} <span aria-hidden="true">↗</span></span></span>
    </Link>
  </div>;
}
