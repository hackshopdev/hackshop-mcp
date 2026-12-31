import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { galleryItems, type GalleryLocale } from "@/lib/gallery";
import { makerProjects, makerProjectPath } from "@/lib/maker-projects";
import { pageMetadata } from "@/lib/page-metadata";
import { collectionPageJsonLd, jsonForScript } from "@/lib/seo-schema";
import { GalleryBrowser, ShareGallery } from "./GalleryBrowser";
import styles from "./gallery.module.css";

const content = {
  en: {
    title: "Hardware gallery",
    description: "Explore Hackshop’s hardware catalog through Blender renders. Inspect models in 3D, find device profiles and follow hands-on project guides.",
    featured: "Explore a build", browse: "Browse all hardware",
  },
  ja: {
    title: "ハードウェアギャラリー",
    description: "Hackshopの機器カタログをBlenderのレンダリングで見て回れます。3Dモデルを回転して細部を確認し、機種ごとの資料や工作ガイドを開けます。",
    featured: "作例を見る", browse: "すべての機器",
  },
};

export function galleryMetadata(locale: GalleryLocale) {
  const { title, description } = content[locale];
  return pageMetadata(title + " · Hackshop", description, locale === "ja" ? "/ja/gallery" : "/gallery", {
    url: "/social/" + locale + "/gallery.jpg", width: 1200, height: 630, type: "image/jpeg",
    alt: locale === "ja" ? "Cardputer-Adv、StopWatch、Waveshare AMOLED 1.75を並べたギャラリー"
      : "Hardware gallery showing Cardputer-Adv, StopWatch and a round Waveshare AMOLED display.",
  });
}

export function GalleryPage({ locale }: { locale: GalleryLocale }) {
  const t = content[locale];
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  const items = galleryItems(locale);
  const schema = collectionPageJsonLd({
    path: base + "/gallery", pageName: t.title, description: t.description,
    breadcrumbName: t.title, listName: t.browse,
    items: items.map(item => ({ name: item.name, url: base + "/devices/" + item.id })),
  });
  const gallery = <div className={styles.page} lang={locale}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(schema) }} />
    <header className={styles.heading}>
      <div>
        <Link className={styles.directory} href={base + "/devices"}>← {ja ? "機器カタログ" : "Hardware directory"}</Link>
        <h1>{t.title}</h1>
        <p>{ja ? `${items.length}種類の機器を3Dイラストで見比べ、気になる機種の構造や作例を探せます。`
          : `Explore ${items.length} devices in 3D illustrations, from pocket computers to reclaimed displays.`}</p>
        <Link className={styles.directory} href={base + "/use-cases"}>
          {ja ? "作りたいものから機器を比較する" : "Compare devices by what you want to build"} →
        </Link>
      </div>
      <div className={styles.topActions}>
        <a href="#gallery-heading">{ja ? "機器を探す" : "Find a device"} ↓</a>
        <ShareGallery locale={locale} title={t.title} />
      </div>
    </header>
    <section className={styles.featured} aria-label={t.featured}>
      {makerProjects.map(project =>
        <Link className={styles.feature} key={project.slug} href={makerProjectPath(project, locale)} prefetch={false}>
          <img src={`/renders/${project.deviceId}/poster.webp`} width={720} height={540} alt="" />
          <div><span>{ja ? "工作ガイド" : "Build guide"}</span><h2>{project[locale].title}</h2></div>
        </Link>)}
    </section>
    <GalleryBrowser items={items} locale={locale} />
  </div>;
  return ja ? gallery : <><SiteHeader /><main className={styles.shell}>{gallery}</main><SiteFooter /></>;
}
