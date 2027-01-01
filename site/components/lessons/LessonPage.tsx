import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SharePublic } from "@/components/SharePublic";
import { lessonCopy, lessonIndex, lessonPoster, lessonsRoot } from "@/lib/lessons/catalog";
import { boardForLesson, isLesson, lessonBoards, lessonSlugs } from "@/lib/lessons/paths";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/ui/nav";
import { LessonShare, LessonEvidence } from "./LessonContext";
import { LessonShelf } from "./LessonShelf";
import s from "./lessons.module.css";

const lessons = {
  "raspberry-pi": dynamic(() => import("./PiPorts").then(m => m.PiPorts)),
  cardputer: dynamic(() => import("./Cardputer").then(m => m.Cardputer)),
  "stack-chan": dynamic(() => import("./StackChan").then(m => m.StackChan)),
  stopwatch: dynamic(() => import("./StopWatch").then(m => m.StopWatch)),
  halo: dynamic(() => import("./Halo").then(m => m.Halo)),
};

export interface LessonProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ device?: string | string[]; choose?: string }>;
}

const site = "https://www.hackshop.dev";
const modelLabels = {
  "raspberry-pi-zero-2w": "Raspberry Pi Zero 2 W",
  "raspberry-pi-4b": "Raspberry Pi 4 Model B",
  "raspberry-pi-5": "Raspberry Pi 5",
  "m5stack-cardputer-v1-1": "Cardputer v1.1 (K132-V11)",
  "m5stack-cardputer-adv": "Cardputer ADV (K132-ADV)",
  "m5stack-stackchan": "M5Stack Stack-Chan (K151)",
  "m5stack-stopwatch": "M5Stack StopWatch (C152)",
  "brilliant-labs-halo": "Brilliant Labs Halo",
} satisfies Record<(typeof lessonBoards)[keyof typeof lessonBoards][number], string>;

type Query = Awaited<LessonProps["searchParams"]>;

export function lessonMetadata(locale: Locale, slug?: string, query: Query = {}): Metadata {
  if (slug !== undefined && !isLesson(slug)) notFound();
  const item = slug ? lessonCopy[slug] : undefined;
  const model = slug ? boardForLesson(slug, query.device) : undefined;
  const choose = Boolean(query.choose || (query.device !== undefined && query.device !== model));
  const path = lessonsRoot(locale) + (slug ? "/" + slug : "");
  const ja = locale === "ja";
  const older = model === "m5stack-cardputer-v1-1";
  const title = choose ? (ja ? "型番を選んでください" : "Choose your model")
    : older ? (ja ? "Cardputer v1.1とADVの違い" : "Compare Cardputer v1.1 and ADV")
    : slug === "raspberry-pi" && model && query.device ?
      (ja ? modelLabels[model] + "の端子を探そう" : "Find the ports on " + modelLabels[model])
      : (item ?? lessonIndex).title[locale];
  const description = older ? (ja
    ? "K132-V11とK132-ADVはキーの配線が異なります。箱の型番と対応する手順を確認します。"
    : "K132-V11 and K132-ADV use different keyboard wiring. Match the printed code to the right setup instructions.")
    : (choose ? lessonIndex : item ?? lessonIndex).description[locale];
  const metadata = pageMetadata(title + " · Hackshop", description, path, {
    url: "/social/" + locale + "/lessons/" + (choose || !model ? "index" : model) + ".jpg",
    type: "image/jpeg", width: 1200, height: 630, alt: title,
  });
  // Keep one canonical per lesson while preserving the selected model in shared previews.
  if (choose) metadata.robots = { index: false, follow: true };
  else if (slug && query.device && model && lessonBoards[slug].length > 1 && metadata.openGraph) {
    metadata.openGraph.url = path + "?device=" + model;
  }
  return metadata;
}

function Frame({ locale, children }: { locale: Locale; children: ReactNode }) {
  return locale === "ja" ? <div className={s.shell}>{children}</div>
    : <><SiteHeader /><main className={s.shell}>{children}</main><SiteFooter /></>;
}

function Schema({ data }: { data: object }) {
  return <script type="application/ld+json"
    dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function LessonIndex({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const root = lessonsRoot(locale);
  return <Frame locale={locale}>
    <Schema data={{ "@context": "https://schema.org", "@type": "CollectionPage", name: lessonIndex.title[locale],
      url: site + root, inLanguage: locale, description: lessonIndex.description[locale], mainEntity: {
        "@type": "ItemList", itemListElement: lessonSlugs.map((slug, i) => ({
          "@type": "ListItem", position: i + 1, name: lessonCopy[slug].title[locale], url: site + root + "/" + slug,
        })),
      } }} />
    <div className={s.intro}>
      <div>
        <h1 id="lesson-title">{lessonIndex.title[locale]}</h1>
        <p>{ja ? "機器を選んで、その場で操作してみましょう。実機もアカウントも不要です。"
          : "Pick a device and try it in your browser. No hardware or account needed."}</p>
      </div>
      <SharePublic path={root} />
    </div>
    <LessonShelf locale={locale} index />
    <nav className={s.more} aria-label={ja ? "関連ページ" : "Explore further"}>
      <Link href={ja ? "/ja/learn" : "/learn"}>{ja ? "工作の始め方" : "Your first hardware build"}</Link>
      <a href={(ja ? "/ja" : "") + "/gadgets?kind=lesson"}>{ja ? "体験できる7機種を図鑑で見る" : "See all seven in the directory"}</a>
      <Link href={ja ? "/ja/gallery" : "/gallery"}>{ja ? "3Dギャラリー" : "Explore in 3D"}</Link>
    </nav>
  </Frame>;
}

export async function LessonPage({ locale, params, searchParams }: LessonProps & { locale: Locale }) {
  const { slug } = await params;
  if (!isLesson(slug)) notFound();
  const { device, choose } = await searchParams;
  const initialDevice = boardForLesson(slug, device);
  const copy = lessonCopy[slug];
  const Practice = lessons[slug];
  const root = lessonsRoot(locale);
  const ja = locale === "ja";
  if (choose || (device !== undefined && initialDevice !== device)) {
    // Never use a nearby model for an unrecognized revision, or echo raw input.
    return <Frame locale={locale}>
      <div className={s.intro} data-choose-lesson>
        <div>
          <h1>{ja ? "型番を選んでください" : "Choose the model on your board"}</h1>
          <p>{ja ? "リンクから機種を確認できませんでした。本体や箱の印字と同じ型番を選んでください。"
            : "We couldn’t match the model in this link. Check the label on the board or box before starting."}</p>
        </div>
      </div>
      <nav className={s.more} aria-label={ja ? "型番" : "Model"}>
        {lessonBoards[slug].map(id => <Link key={id} href={root + "/" + slug + "?device=" + id}>
          {modelLabels[id]}
        </Link>)}
        <Link href={ja ? "/ja/gadgets" : "/gadgets"}>{ja ? "別の機器を探す" : "Find another device"}</Link>
      </nav>
    </Frame>;
  }
  return <Frame locale={locale}>
    <Schema data={{
      "@context": "https://schema.org", "@type": "LearningResource", learningResourceType: "Simulation",
      name: copy.title[locale], description: copy.description[locale], url: site + root + "/" + slug,
      inLanguage: locale, isAccessibleForFree: true, image: site + lessonPoster(initialDevice),
      isPartOf: { "@type": "CollectionPage", name: lessonIndex.title[locale], url: site + root },
    }} />
    <div className={s.head}>
      <Link className={s.back} href={root}><span aria-hidden="true">←</span>{ja ? "講座一覧" : "All lessons"}</Link>
      <h1>{copy.title[locale]}</h1>
      <LessonShare locale={locale} slug={slug} initialDevice={initialDevice} />
    </div>
    <div id="practice" data-hardware-lesson={slug}>
      <noscript>{ja ? "操作を試すにはJavaScriptを有効にしてください。下の実機資料はそのまま読めます。" :
        "Enable JavaScript to try the controls. You can still read the hardware sources below."}</noscript>
      <Practice locale={locale} initialDevice={initialDevice} />
    </div>
    <LessonEvidence locale={locale} slug={slug} initialDevice={initialDevice} />
    <LessonShelf locale={locale} except={slug}/>
  </Frame>;
}
