import { preload } from "react-dom";
import Link from "next/link";
import { wallFilters, wallItems, WALL_PATH, WALL_PICTURE, WALL_SHEET } from "@/lib/gadget-wall";
import type { WallLocale } from "@/lib/gadget-wall/types";
import { japaneseTitle } from "@/lib/japanese/metadata";
import { pageMetadata } from "@/lib/page-metadata";
import { GadgetWall } from "./GadgetWall";
import styles from "./GadgetWall.module.css";

const COPY = {
  en: {
    title: "Gadget wall: every gadget you can hack · Hackshop",
    heading: "Gadgets you can hack",
    description: "A wall of gadgets you can turn into something new. Filter by e-paper, speaker, camera, calendar or price, then see what each one can become and where to buy it.",
  },
  ja: {
    title: "ガジェット一覧：改造して使える機器を画像で探す",
    heading: "改造して使えるガジェット",
    description: "改造や工作に使える機器を画像で一覧できます。電子ペーパー、スピーカー、カメラ、カレンダー、価格で絞り込み、作れるものと購入先を確認できます。",
  },
};

export function wallMetadata(locale: WallLocale) {
  const copy = COPY[locale];
  const image = { url: "/gadgets/share.jpg", width: 1200, height: 630, type: "image/jpeg", alt: copy.heading };
  return locale === "ja" ? pageMetadata(japaneseTitle(copy.title), copy.description, "/ja" + WALL_PATH, image)
    : pageMetadata(copy.title, copy.description, WALL_PATH, image);
}

export function GadgetWallPage({ locale }: { locale: WallLocale }) {
  const items = wallItems(locale);
  preload(WALL_PICTURE, { as: "image", fetchPriority: "high" });
  const jsonLd = {
    "@context": "https://schema.org", "@type": "ItemList", name: COPY[locale].heading, numberOfItems: items.length,
    itemListElement: items.map((item, n) => ({ "@type": "ListItem", position: n + 1, name: item.name, url: "https://www.hackshop.dev" + item.href })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className={styles.intro}>
        <h1>{COPY[locale].heading}</h1>
        <Link href={locale === "ja" ? "/ja/use-cases" : "/use-cases"}>
          {locale === "ja" ? "用途別に比較" : "Compare by use"} →
        </Link>
      </div>
      <GadgetWall items={items} filters={wallFilters(locale)} picture={WALL_PICTURE} sheet={WALL_SHEET} locale={locale} />
    </>
  );
}
