import { SharePublic } from "@/components/SharePublic";
import { LessonInvite } from "@/components/lessons/LessonLinks";
import { StartHere } from "@/components/StartHere";
import { BuildShort } from "@/components/shorts/BuildShort";
import { withStock } from "@/lib/ui/stock";
import { pageMetadata } from "@/lib/page-metadata";
import { MakeThis } from "@/components/uses/MakeThis";
import { ARTICLE_PROJECTS } from "@/lib/uses";
import { ArticleConversionCard } from "@/components/ArticleConversionCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { HardwareKitStrip } from "@/components/HardwareKitStrip";
import { hardwareKitForGuide } from "@/lib/hardware-kits";
import { FieldContents } from "@/components/editorial/FieldContents";
import { RoomSign } from "@/components/editorial/RoomSign";
import { FIELD_NUMBERS, signDevice } from "@/lib/field-guides";
import { HardwareGuideMedia } from "@/components/hardware/HardwareGuideMedia";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { LeadPicture, LeadSplit } from "@/components/editorial/LeadPicture";
import { articleLead, articlePictureUrls, withArticlePictures } from "@/lib/article-pictures";
import { boardPath } from "@/lib/board-slugs";
import { loadCatalog } from "@/lib/catalog";
import {
  boardConversionNote,
  formatCatalogPrice,
  selectArticleConversionKind,
  selectMuseBoardIdsForPost,
  shortBoardName,
  type ConversionBoardCard,
} from "@/lib/editorial-conversion";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { editorialPosts, getEditorialPost } from "@/lib/editorial";
import styles from "../editorial.module.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return editorialPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getEditorialPost((await params).slug);
  if (!post) return {};
  const meta = pageMetadata(post.title, post.description, `/resources/${post.slug}`);
  return {
    ...meta, keywords: post.tags,
    openGraph: { ...meta.openGraph, type: "article", publishedTime: post.publishedAt, modifiedTime: post.updatedAt },
  };
}

function longDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** JSON for a <script> tag: escape "<" and line separators so the body can't close or break the tag. */
function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function resolveConversionBoards(boardIds: string[]): ConversionBoardCard[] {
  const { devices } = loadCatalog();
  const byId = new Map(devices.map((device) => [device.id, device]));
  const cards: ConversionBoardCard[] = [];
  for (const deviceId of boardIds) {
    const device = byId.get(deviceId);
    if (!device) continue;
    cards.push({
      deviceId,
      name: shortBoardName(deviceId, device.name),
      priceLabel: withStock(formatCatalogPrice(device.est_used_price_usd_min, device.est_used_price_usd_max), device.stock, "en", device.id),
      note: boardConversionNote(deviceId, device.notes),
      href: boardPath(deviceId) ?? `/build/${deviceId}`,
    });
  }
  return cards;
}

export default async function ResourceArticle({ params }: Props) {
  const post = getEditorialPost((await params).slug);
  if (!post) notFound();
  const related = post.relatedSlugs
    .map(getEditorialPost)
    .filter((value): value is NonNullable<typeof value> => Boolean(value));
  const canonical = `https://www.hackshop.dev/resources/${post.slug}`;
  const sign = signDevice(post.number);
  const field = FIELD_NUMBERS.includes(post.number);
  const lead = articleLead(post.slug);
  const pictures = articlePictureUrls(post.slug);
  const reviewed = longDate(post.updatedAt);
  const graph: Record<string, unknown>[] = [
    {
      "@type": "Article",
      headline: post.title,
      description: post.description,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      wordCount: post.wordCount,
      ...(pictures.length > 0 ? { image: pictures } : {}),
      mainEntityOfPage: canonical,
      author: { "@type": "Organization", name: "hackshop", url: "https://www.hackshop.dev" },
      publisher: { "@type": "Organization", name: "hackshop", url: "https://www.hackshop.dev" },
      keywords: post.tags.join(", "),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Field guides", item: "https://www.hackshop.dev/resources" },
        { "@type": "ListItem", position: 2, name: post.title, item: canonical },
      ],
    },
  ];
  if (post.faq && post.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: post.faq.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    });
  }
  const jsonLd = { "@context": "https://schema.org", "@graph": graph };
  const kit = hardwareKitForGuide(post);
  const conversionKind = selectArticleConversionKind(post);
  const conversionBoards =
    conversionKind === "muse-boards"
      ? resolveConversionBoards(selectMuseBoardIdsForPost(post))
      : [];
  const includePrintLink = conversionKind === "muse-boards" && post.cluster === "build-buy";
  const includePiMuseLink =
    conversionKind === "field-guides" &&
    post.tags.some((tag) => tag.toLowerCase().includes("raspberry-pi"));

  return (
    <main className={styles.page}>
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }} />
      <div className={styles.shell}>
        <LeadSplit
          picture={lead ? <LeadPicture lead={lead} /> : null}
          action={<StartHere path={`/resources/${post.slug}`} locale="en" placement="top" />}
        >
        <header className={sign ? `${styles.articleHero} ${styles.interactiveIntro}` : styles.articleHero}>
          <p className={styles.eyebrow}>{sign ? "Try a project" : post.pillar ? "Deep guide" : "Field guide"}</p>
          <h1>{post.title}</h1>
          <p>{post.description}</p>
          <div className={styles.articleMeta}>
            <span>{post.readingMinutes} minute read</span>
            <span>Reviewed {reviewed}</span>
            <SharePublic path={`/resources/${post.slug}`} label="Share guide" />
          </div>
          {!field && <div className={styles.tags}>
            {post.tags.map((tag) => (
              <span className={styles.pill} key={tag}>
                {tag}
              </span>
            ))}
          </div>}
        </header>
        </LeadSplit>
        <LessonInvite locale="en" guide={post.slug} />
        {sign && <RoomSign locale="en" device={sign} />}
        {ARTICLE_PROJECTS[post.slug] ? (
          <MakeThis projects={ARTICLE_PROJECTS[post.slug]} locale="en" surface="article" boardName={null} />
        ) : null}
        <BuildShort path={`/resources/${post.slug}`} locale="en" />
        <div className={styles.articleLayout}>
          <article className={styles.article}>
            {post.slug === "muse-on-a-raspberry-pi" && (
              <aside>
                <strong>What will you do with the Pi?</strong>
                <p>For files and commands, follow the Linux steps below. For a morning printer, <Link href="/use-cases/print-your-calendar#sample">try a sample agenda</Link> before connecting a calendar. For a button and a screen, <Link href="/use-cases/muse-assistant#compare">compare Muse devices</Link>.</p>
              </aside>
            )}
            {field && <div className={styles.convMobileWrap}>
              <FieldContents locale="en" guide={post.number} bodyHtml={post.bodyHtml} />
            </div>}
            <HardwareGuideMedia slug={post.slug} />
            <div data-field-guide={field ? "" : undefined} dangerouslySetInnerHTML={{ __html: withArticlePictures(post.slug, post.bodyHtml, "en") }} />
            {field && <>
              <h2>Sources</h2>
              <ul>{post.sources.map(({ label, url }) =>
                <li key={url}><a href={url}>{label}</a></li>)}</ul>
              <p><a href={`/resources/${post.slug}/guide.md`}>Read this guide as Markdown</a></p>
            </>}
            {!field && <div className={styles.convMobileWrap}>
              <ArticleConversionCard
                kind={conversionKind}
                slug={post.slug}
                variant="mobile"
                boards={conversionBoards}
                includePrintLink={includePrintLink}
                includePiMuseLink={includePiMuseLink}
              />
            </div>}
          </article>
          <aside className={styles.sidebar}>
            <div className={styles.convSidebarWrap}>
              {field ? <FieldContents locale="en" guide={post.number} bodyHtml={post.bodyHtml} sidebar /> :
              <ArticleConversionCard
                kind={conversionKind}
                slug={post.slug}
                variant="sidebar"
                boards={conversionBoards}
                includePrintLink={includePrintLink}
                includePiMuseLink={includePiMuseLink}
              />}
            </div>
            <h2>Related guides</h2>
            <div className={styles.relatedLinks}>
              {related.map((item) => (
                <Link href={`/resources/${item.slug}`} key={item.slug}>
                  {item.title}
                </Link>
              ))}
            </div>
            <p className={styles.sourceNote}>
              Sources were checked on {reviewed}. Follow each publisher for the newest revision.
            </p>
          </aside>
        </div>
        {kit ? (
          <HardwareKitStrip
            heading="Parts for this guide"
            intro="Use what you already own first. If something is missing, compare sellers here."
            items={kit}
            surface={`resource:${post.slug}`}
          />
        ) : null}
        <RelatedGuides locale="en" from="resource" article={post} />
        <footer className={styles.footer}>
          Educational information, not individualized legal, financial, or safety advice. Prices change; check the
          seller before you buy.
        </footer>
      </div>
      <SiteFooter />
    </main>
  );
}
