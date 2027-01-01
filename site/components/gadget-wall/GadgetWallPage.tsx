import { wallFilters, WALL_PATH, WALL_PICTURE, WALL_SHEET } from "@/lib/gadget-wall";
import type { WallLocale } from "@/lib/gadget-wall/types";
import { directoryFacets } from "@/lib/directory-facets";
import { directoryCards } from "@/lib/directory-cards";
import { japaneseTitle } from "@/lib/japanese/metadata";
import { pageMetadata } from "@/lib/page-metadata";
import { HardwareDirectory } from "../directory/HardwareDirectory";

const COPY = {
  en: {
    title: "AI hardware directory · Robots, wearables and boards · Hackshop",
    heading: "AI hardware directory",
    description: "Compare robots, smart glasses, wearables and maker boards. Inspect 3D models, export line drawings, find the right code and start a build.",
  },
  ja: {
    title: "AIハードウェア図鑑｜ロボット・スマートグラス・開発ボード",
    heading: "AIハードウェア図鑑",
    description: "卓上ロボット、スマートグラス、ウェアラブル、開発ボードを比較。3Dモデルを動かして線画を保存し、機種に合うコードや製作手順を探せます。",
  },
};

export function wallMetadata(locale: WallLocale) {
  const copy = COPY[locale];
  const image = { url: "/gadgets/share.jpg", width: 1200, height: 630, type: "image/jpeg", alt: copy.heading };
  return locale === "ja" ? pageMetadata(japaneseTitle(copy.title), copy.description, "/ja" + WALL_PATH, image)
    : pageMetadata(copy.title, copy.description, WALL_PATH, image);
}

export function GadgetWallPage({ locale }: { locale: WallLocale }) {
  const items = directoryCards(locale);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "ItemList", name: COPY[locale].heading, numberOfItems: items.length,
    itemListElement: items.map((item, n) => ({ "@type": "ListItem", position: n + 1, name: item.name, url: "https://www.hackshop.dev" + item.href })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <HardwareDirectory
        title={COPY[locale].heading}
        items={items}
        options={directoryFacets(items, locale)}
        filters={wallFilters(locale)}
        picture={WALL_PICTURE}
        sheet={WALL_SHEET}
        locale={locale}
      />
    </>
  );
}
