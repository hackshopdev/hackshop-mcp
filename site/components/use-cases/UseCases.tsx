import Link from "next/link";
import { Sample } from "@/components/kitchen-calendar/Sample";
import { SharePublic } from "@/components/SharePublic";
import { jsonForScript, SEO_SITE_URL } from "@/lib/seo-schema";
import type { Locale } from "@/lib/ui/nav";
import { DAY_TEST, destination, displayBuild, GUIDE_SAMPLES, guideImage, guideList, guidePath, guideUpdated, GUIDES, LIBRARY, libraryPath, PUBLISHED } from "@/lib/use-cases/guides";
import type { UseCaseSlug } from "@/lib/use-cases/slugs";
import { ReplyPreview } from "./ReplyPreview";
import { Agenda } from "./Agenda";
import { SpeakerTest } from "./SpeakerTest";
import { GuideTracking } from "./GuideTracking";
import s from "./use-cases.module.css";

const arrow = <span aria-hidden="true">→</span>;
const sectionName = (l: Locale) => l === "ja" ? "目的から探す" : "Use cases";
const number = (i: number) => String(i + 1).padStart(2, "0");
const glyphs = {
  "reuse-an-echo": <><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/></>,
  "calendar-displays": <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 10h18M7 14h2m4 0h4M7 17h2" /></>,
  "print-your-calendar": <><path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM9 17h6M17 11.5h1" /></>,
  "muse-assistant": <><rect x="4" y="5" width="16" height="14" rx="5"/><path d="M9 10v2m6-2v2M9 15q3 2 6 0m-3-10V2M4 10H2v4m18-4h2v4"/></>,
};

function TopicLinks({ locale, shortcut = false }: { locale: Locale; shortcut?: boolean }) {
  return guideList(locale).map(({ href, label, slug }) => (
    <Link key={slug} href={href} data-guide-action="article" data-guide-choice={shortcut ? "shortcut" : undefined}
      data-guide-slug={slug} prefetch={false}>
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{glyphs[slug]}</svg>
      {label}
    </Link>
  ));
}

export function UseCaseLinks({ locale, source }: { locale: Locale; source: "home" | "projects" | "resources" }) {
  return <GuideTracking locale={locale} source={source}>
    <nav className={s.rail} aria-label={sectionName(locale)} data-guide-intro data-use-case-links>
      <Link href={libraryPath(locale)} data-guide-action="index">{sectionName(locale)} {arrow}</Link>
      <TopicLinks locale={locale} />
    </nav>
  </GuideTracking>;
}

type ArticleProps = { slug: UseCaseSlug; locale: Locale };
function Scene({ slug, locale, large = false }: ArticleProps & { large?: boolean }) {
  const image = guideImage(slug);
  return <figure className={s.photo}>
    <img src={image.poster} srcSet={image.poster + " " + image.posterWidth + "w, " + image.src + " " + image.width + "w"
      + (image.large !== image.src ? ", " + image.large + " 2400w" : "")}
      width={image.width} height={image.height} alt={image.alt[locale]} loading={large ? "eager" : "lazy"}
      fetchPriority={large ? "high" : "auto"}
      sizes={large ? "(max-width: 760px) 100vw, (max-width: 1120px) 44vw, 480px" : "(max-width: 760px) 96vw, 350px"} />
    <figcaption>{locale === "ja" ? "イメージ画像" : "Concept image"}
      {image.credit && <> · <a href={image.credit.href} rel="license">{image.credit.text[locale]}</a></>}
    </figcaption>
  </figure>;
}

export function UseCaseLibrary({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const list = guideList(locale);
  const schema = {
    "@context": "https://schema.org", "@type": "ItemList", name: LIBRARY.title[locale],
    itemListElement: list.map(({href, title}, i) =>
      ({ "@type": "ListItem", position: i + 1, name: title, url: SEO_SITE_URL + href })),
  };
  return <GuideTracking locale={locale} source="library">
    <div className={s.page} lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: jsonForScript(schema)}} />
      <header className={s.library}>
        <span className={s.eyebrow}>{sectionName(locale)}</span>
        <h1 data-guide-intro>{LIBRARY.title[locale]}</h1>
        <p>{LIBRARY.description[locale]}</p>
      </header>
      <nav className={s.rail} data-guide-topics aria-label={ja ? "目的別の記事を開く" : "Choose a topic"}>
        <TopicLinks locale={locale} shortcut />
      </nav>
      <div className={s.covers}>
        {list.map(({slug, href, title, text}, i) => (
          <article key={slug} className={s.cover}>
            <Scene slug={slug} locale={locale} />
            <span className={s.kicker}>{number(i)} / {ja ? GUIDES[slug].choices.length + "通りの方法" : GUIDES[slug].choices.length + " approaches"}</span>
            <h2><Link href={href} data-guide-slug={slug} data-guide-action="article">{title}</Link></h2>
            <p>{text}</p>
            <span className={s.go} aria-hidden="true">{ja ? "方法を比べる" : "Compare options"} {arrow}</span>
          </article>
        ))}
      </div>
      <div className={s.outro}>
        <h2>{ja ? "使いたい機器が決まったら" : "Already picked your hardware?"}</h2>
        <nav className={s.actions}>
          <Link href={prefix + "/gadgets"} data-guide-action="gadgets">{ja ? "画像から機器を探す" : "Find a device"} {arrow}</Link>
          <Link href={prefix + "/uses"} data-guide-action="projects">{ja ? "プロジェクト一覧" : "All projects"} {arrow}</Link>
          <Link href={prefix + "/guides"} data-guide-action="steps">{ja ? "立体図で作り方を見る" : "Interactive build guides"} {arrow}</Link>
        </nav>
      </div>
    </div>
  </GuideTracking>;
}

export function UseCaseArticle({ slug, locale }: ArticleProps) {
  const ja = locale === "ja";
  const guide = GUIDES[slug];
  const start = GUIDE_SAMPLES[slug];
  const url = guidePath(slug, locale);
  const image = guideImage(slug);
  const schema = {
    "@context": "https://schema.org", "@type": "Article",
    url: SEO_SITE_URL + url, mainEntityOfPage: SEO_SITE_URL + url,
    headline: guide.title[locale], description: guide.summary[locale],
    author: { "@type": "Organization", name: "Hackshop", url: SEO_SITE_URL },
    datePublished: PUBLISHED, dateModified: guideUpdated(slug), image: SEO_SITE_URL + image.src, inLanguage: locale,
  };
  function action(link: typeof guide.next[number], choice: string, role: string) {
    const href = destination(link, locale);
    const external = href.startsWith("https://");
    const same = href.startsWith(url + "#");
    const data = { "data-guide-action": role, "data-guide-choice": choice };
    const label = <>{link.label[locale]} <span aria-hidden="true">{external ? "↗" : "→"}</span></>;
    return external || same ? <a key={href} href={same ? href.slice(url.length) : href} {...data}>{label}</a>
      : <Link key={href} href={href} prefetch={false} {...data}>{label}</Link>;
  }
  return <GuideTracking locale={locale} guide={slug} source="article">
    <article className={s.page} lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(schema) }} />
      <header className={s.intro}>
        <div>
          <Link className={s.eyebrow} href={libraryPath(locale)} data-guide-action="index">← {sectionName(locale)}</Link>
          <h1 data-guide-intro>{guide.title[locale]}</h1>
          <p>{guide.lead[locale]}</p>
          <div className={s.actions}>
            <a className={s.primary} href={start.anchor} data-guide-action="sample">{start.label[locale]} ↓</a>
            {slug === "muse-assistant" && action(guide.next[0], "start", "checker")}
            <a href="#compare" data-guide-action="compare">{ja ? "方法を比較する" : "Compare options"} ↓</a>
            <SharePublic path={url} label={ja ? "ガイドだけを共有" : "Share guide only"} />
          </div>
        </div>
        <Scene slug={slug} locale={locale} large />
      </header>
      {slug === "muse-assistant" && <ReplyPreview locale={locale} />}
      {slug === "print-your-calendar" && <Agenda locale={locale} />}
      {slug === "calendar-displays" && (
        <section id="sample" className={s.day} aria-labelledby="day-question" data-day-preview>
          <h2 id="day-question">{ja ? "練習が30分遅くなったら？" : "Practice starts half an hour later"}</h2>
          <Sample locale={locale} placement="comparison" />
          <div className={s.dayInstructions}>
            <p>{DAY_TEST[locale]}</p>
            <div className={s.actions}>
              {action(displayBuild, "kitchen", "start")}
              <a href="#compare" data-guide-action="compare">{ja ? "ほかの方法と比べる" : "Compare other options"} ↓</a>
            </div>
          </div>
        </section>
      )}
      {slug === "reuse-an-echo" && <SpeakerTest locale={locale} />}
      <section className={s.compare} id="compare">
        <h2>{ja ? "どの方法が合う？" : "Which route fits?"}</h2>
        {slug === "muse-assistant" && <a className={s.previewLink} href="#reply-desk" data-guide-action="sample" data-guide-choice="comparison">
          {ja ? "5つの画面で返事を試す" : "Try the five sample screens"} ↑
        </a>}
        <nav aria-label={ja ? "目的別の選択肢" : "Jump to an option"}>
          {guide.choices.map((choice, i) => (
            <a key={choice.id} href={"#" + choice.id} data-guide-action="jump" data-guide-choice={choice.id}>
              <span>{number(i)}</span><strong>{choice.fit[locale]}</strong><span>{choice.name[locale]}</span><span aria-hidden="true">↓</span>
            </a>
          ))}
        </nav>
      </section>
      {guide.choices.map((choice, i) => (
        <section className={s.option} id={choice.id} key={choice.id}>
          <div>
            <span className={s.kicker}>{number(i)} / {choice.fit[locale]}</span>
            <h2>{choice.name[locale]}</h2>
          </div>
          <div>
            <p>{choice.why[locale]}</p>
            <h3>{ja ? "最初に試すこと" : "First step"}</h3><p>{choice.first[locale]}</p>
            <div className={s.check}><h3>{ja ? "確認ポイント" : "How to check"}</h3><p>{choice.check[locale]}</p></div>
            <div className={s.actions}>
              {action(choice.action, choice.id, "start")}
              {choice.more && action(choice.more, choice.id, "related")}
            </div>
          </div>
        </section>
      ))}
      <footer className={s.outro}>
        <h2>{ja ? "次の一歩" : "Before you go further"}</h2>
        <p>{guide.takeaway[locale]}</p>
        <nav className={s.actions}>{guide.next.map(item => action(item, "next", "next"))}</nav>
        <a className={s.agent} href={url + "/guide.md"} data-guide-action="agent">
          {ja ? "AIエージェント向けの手順を開く（Markdown）" : "Open the guide for your agent (Markdown)"} {arrow}
        </a>
      </footer>
    </article>
  </GuideTracking>;
}
