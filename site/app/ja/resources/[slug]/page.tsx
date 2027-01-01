import { FieldContents } from "@/components/editorial/FieldContents";
import { RoomSign } from "@/components/editorial/RoomSign";
import { FIELD_NUMBERS, signDevice } from "@/lib/field-guides";
import { SharePublic } from "@/components/SharePublic";
import { LessonInvite } from "@/components/lessons/LessonLinks";
import { StartHere } from "@/components/StartHere";
import { BuildShort } from "@/components/shorts/BuildShort";
import { LanguageSwitchLink } from "@/components/lang/LanguageSwitchLink";
import { MakeThis } from "@/components/uses/MakeThis";
import { ARTICLE_PROJECTS } from "@/lib/uses";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import { HardwareKitStrip } from "@/components/HardwareKitStrip";
import { hardwareKitForGuide } from "@/lib/hardware-kits";
import { LeadPicture } from "@/components/editorial/LeadPicture";
import { articleLead, articlePictureUrls, withArticlePictures } from "@/lib/article-pictures";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { editorialPosts, getEditorialPost } from "@/lib/editorial";
import bodies from "@/lib/japanese/editorial-bodies.json";
import { japaneseMetadata, japaneseOriginalMetadata } from "@/lib/japanese/metadata";
import { getJapaneseOriginal, japaneseOriginals } from "@/lib/japanese/originals";
import { clusters, editorialCopy } from "../ContentEditorial";
import { OriginalArticle } from "./OriginalArticle";
import styles from "./article.module.css";

type Props = { params: Promise<{ slug: string }> };
type Translation = { bodyHtml: string; faq: { q: string; a: string }[] };
const translations: Record<string, Translation> = bodies;
const japanesePublicationDate = "2026-12-11";
function japaneseUpdate(slug: string) {
  const post = getEditorialPost(slug);
  if (post && FIELD_NUMBERS.includes(post.number)) return post.updatedAt;
  return slug === "muse-on-a-raspberry-pi" ? "2026-12-31" : japanesePublicationDate;
}

export const dynamicParams = false;
// Translated articles pair with an English page. Japanese originals (lib/japanese/originals.json) have none.
export const generateStaticParams = () => [
  ...editorialPosts.flatMap(({ slug }) => translations[slug] ? [{ slug }] : []),
  ...japaneseOriginals.map(({ slug }) => ({ slug })),
];

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const original = getJapaneseOriginal(slug);
  if (original) {
    const meta = japaneseOriginalMetadata(original.slug, original.title, original.summary);
    return { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: original.publishedAt, modifiedTime: original.updatedAt } } as const;
  }
  const post = getEditorialPost(slug);
  if (!post || !translations[post.slug]) notFound();
  const { title, summary } = editorialCopy(post);
  const path = "/resources/" + post.slug;
  const meta = japaneseMetadata(path, title, summary);
  return { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: japanesePublicationDate, modifiedTime: japaneseUpdate(slug) } } as const;
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const original = getJapaneseOriginal(slug);
  if (original) return <OriginalArticle article={original} />;
  const post = getEditorialPost(slug);
  if (!post || !translations[post.slug]) notFound();
  const { title, summary } = editorialCopy(post);
  const sign = signDevice(post.number);
  const translation = translations[post.slug];
  const path = "/resources/" + post.slug;
  const related = post.relatedSlugs.flatMap(slug => translations[slug] ? getEditorialPost(slug) ?? [] : []);
  const lead = articleLead(post.slug);
  const pictures = articlePictureUrls(post.slug);
  const kit = hardwareKitForGuide(post);
  const url = "https://www.hackshop.dev/ja" + path;
  const graph = [
    { "@type": "Article", headline: title, description: summary, inLanguage: "ja", mainEntityOfPage: url,
      ...(pictures.length > 0 ? { image: pictures } : {}),
      datePublished: japanesePublicationDate, dateModified: japaneseUpdate(slug),
      author: { "@type": "Organization", name: "Hackshop" },
      translationOfWork: { "@type": "Article", url: "https://www.hackshop.dev" + path, inLanguage: "en", datePublished: post.publishedAt, dateModified: post.updatedAt } },
    ...(translation.faq.length > 0 ? [{ "@type": "FAQPage", inLanguage: "ja", mainEntity: translation.faq.map(item => ({
      "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a },
    })) }] : []),
  ];
  return <ContentPage category={clusters[post.cluster ?? "field-guides"]} title={title} intro={summary} picture={lead && <LeadPicture lead={lead} locale="ja" />}
    action={<StartHere path={path} locale="ja" placement="top" />}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") }} />
    <p className={styles.dateline}>{FIELD_NUMBERS.includes(post.number) ? "更新日" : "原文更新"} <time dateTime={post.updatedAt}>{post.updatedAt}</time> · <LanguageSwitchLink href={path} to="en">English</LanguageSwitchLink>{" "}
      <SharePublic path={"/ja" + path} label="ガイドを共有" />
    </p>
    <LessonInvite locale="ja" guide={post.slug} />
    {post.slug === "muse-on-a-raspberry-pi" && (
      <div className={styles.body}>
        <aside>
          <strong>ラズパイとESP32、どちらを選ぶ？</strong>
          <p>ファイル操作やコマンドの実行には、このページのLinux SDKを使います。ボタンを押して話し、画面で返事を読みたいなら、<Link href="/ja/uses/ai-charm">ESP32で作るAIチャーム</Link>が向いています。</p>
          <p>毎朝の予定表を印刷したいなら、カレンダーをつなぐ前に<Link href="/ja/use-cases/print-your-calendar#sample">見本で試し刷り</Link>ができます。ほかの用途なら<Link href="/ja/use-cases/muse-assistant#compare">使い方に合う機種を比較</Link>してください。</p>
          <Link href="/ja/tools/does-my-board-run-muse">手元のボードで使える機能を調べる</Link>
        </aside>
      </div>
    )}
    {sign && <RoomSign locale="ja" device={sign} />}
    {ARTICLE_PROJECTS[post.slug] && <MakeThis projects={ARTICLE_PROJECTS[post.slug]} locale="ja" surface="article" boardName={null} />}
    {/* Only checked-in editorial HTML. The translation process escapes text and retains the source document markup. */}
    <BuildShort path={`/resources/${post.slug}`} locale="ja" />
    {FIELD_NUMBERS.includes(post.number) &&
      <FieldContents locale="ja" guide={post.number} bodyHtml={translation.bodyHtml} />}
    <div data-field-guide={FIELD_NUMBERS.includes(post.number) ? "" : undefined} className={styles.body} dangerouslySetInnerHTML={{ __html: withArticlePictures(post.slug, translation.bodyHtml, "ja") }} />
    <StartHere path={path} locale="ja" placement="end" />
    {kit && <HardwareKitStrip locale="ja" heading="このガイドで使う部品" intro="まず手持ちの機器で足りるか確認し、足りないものだけ販売店で比べてください。" items={kit} surface={`resource:${post.slug}`} />}
    <RelatedGuides locale="ja" from="resource" article={post} />
    <ContentSection title="記事が参照する資料"><ul>{post.sources.map(({ label, url }) =>
      <li key={url + label}><a href={url}>{label}</a>（原文）</li>)}</ul></ContentSection>
    {FIELD_NUMBERS.includes(post.number) &&
      <p><a href={`/ja${path}/guide.md`}>このガイドをMarkdownで読む</a></p>}
    {related.length > 0 && <ContentSection title="関連するガイド"><ul>{related.map(other =>
      <li key={other.slug}><Link href={'/ja/resources/' + other.slug}>{editorialCopy(other).title}</Link></li>)}</ul></ContentSection>}
    <Link href="/ja/resources">ガイド一覧に戻る</Link>
  </ContentPage>;
}
