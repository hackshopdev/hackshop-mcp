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
    image: "/bench/signal/poster.webp", href: "/reverse-engineering/geekmagic-ultra-desk-signal",
    name: "SmallTV Ultra", en: "Build a desk sign", ja: "卓上サインを作る",
  },
  tools: {
    image: "/renders/raspberry-pi-zero-2w/hero.webp", href: "/tools/does-my-board-run-muse",
    name: "Raspberry Pi Zero 2 W", en: "Check board compatibility", ja: "ボードの対応状況を調べる",
  },
};

export type Collection = keyof typeof covers;
export function CollectionCover({ kind, locale = "en", children }: { kind: Collection; locale?: "en" | "ja"; children: ReactNode }) {
  const item = covers[kind];
  return <div className={styles.cover}>
    <div className={styles.intro}>{children}</div>
    <Link className={styles.visual} href={(locale === "ja" ? "/ja" : "") + item.href}>
      <EagerImage src={item.image} alt="" width="800" height="450" />
      <span className={styles.caption}><strong>{item.name}</strong><span>{item[locale]} <span aria-hidden="true">↗</span></span></span>
    </Link>
  </div>;
}
