import { SharePublic } from "@/components/SharePublic";
import { StartHere } from "@/components/StartHere";
import Link from "next/link";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import { BatteryEvidence } from "@/components/lessons/BenchEvidence";
import { LessonInvite } from "@/components/lessons/LessonLinks";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { getEditorialPost } from "@/lib/editorial";
import bodies from "@/lib/japanese/editorial-bodies.json";
import { guideShortcuts } from "@/lib/japanese/guide-shortcuts";
import { getJapaneseOriginal, type JapaneseOriginal } from "@/lib/japanese/originals";
import { clusters, editorialCopy } from "../ContentEditorial";
import styles from "./article.module.css";

const translated: Record<string, unknown> = bodies;

/** Title of a related article, whether it is another original or a translated one. */
function relatedTitle(slug: string) {
  const original = getJapaneseOriginal(slug);
  if (original) return original.title;
  const post = getEditorialPost(slug);
  return post && translated[slug] ? editorialCopy(post).title : undefined;
}

/** An article written for the Japanese edition. There is no English page, so nothing here links to one. */
export function OriginalArticle({ article }: { article: JapaneseOriginal }) {
  const url = "https://www.hackshop.dev/ja/resources/" + article.slug;
  const related = article.relatedSlugs.flatMap(slug => {
    const title = relatedTitle(slug);
    return title ? [{ slug, title }] : [];
  });
  const path = "/resources/" + article.slug;
  const shortcuts = guideShortcuts.get("/ja" + path);
  const boardPicker = <StartHere path={path} locale="ja" placement="top" />;
  const graph = [
    { "@type": "Article", headline: article.title, description: article.summary, inLanguage: "ja", mainEntityOfPage: url,
      datePublished: article.publishedAt, dateModified: article.updatedAt,
      // The same card the page's Open Graph metadata uses for Japanese resources.
      image: "https://www.hackshop.dev/social/ja/resources.jpg",
      author: { "@type": "Organization", name: "Hackshop" },
      publisher: { "@type": "Organization", name: "Hackshop", url: "https://www.hackshop.dev" } },
    ...(article.faq.length > 0 ? [{ "@type": "FAQPage", inLanguage: "ja", mainEntity: article.faq.map(item => ({
      "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a },
    })) }] : []),
  ];
  return <ContentPage category={clusters[article.cluster]} title={article.title} intro={article.summary}
    action={<>
      {shortcuts && <nav data-guide-nav={shortcuts.guide} className={styles.shortcuts} aria-label={shortcuts.title}>
        <strong>{shortcuts.title}</strong>
        {shortcuts.links.map(({ choice, href, text, context }) => href.startsWith("#")
          ? <a key={choice} href={href}>{text}</a>
          : <Link key={choice} href={href} prefetch={false}
              className={context ? styles.task : undefined}
              data-plan-preview={choice === "plan" ? "top" : undefined}>
              {context && <small>{context}</small>}
              {text}{context && <span aria-hidden="true">→</span>}
            </Link>)}
      </nav>}
      {shortcuts?.guide === "starter" ? (
        <details className={styles.starterPlans}>
          <summary>おすすめのボードと製作プランを見る</summary>
          {boardPicker}
        </details>
      ) : boardPicker}
    </>}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") }} />
    <p className={styles.dateline}>
      公開 <time dateTime={article.publishedAt}>{article.publishedAt}</time>
      {article.updatedAt !== article.publishedAt && <> · 更新 <time dateTime={article.updatedAt}>{article.updatedAt}</time></>}
      {" "}<SharePublic path={"/ja/resources/" + article.slug} label="ガイドを共有" />
    </p>
    <LessonInvite locale="ja" guide={article.slug} />
    {/* Only checked-in editorial HTML from lib/japanese/originals.json. */}
    <div className={styles.body} dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
    {article.slug === "muse-battery-shouhi" && <BatteryEvidence locale="ja" />}
    <StartHere path={path} locale="ja" placement="end" />
    {/* The questions shown here are the same ones the FAQPage data lists. */}
    {article.faq.length > 0 && <div className={styles.body}><section>
      <h2>よくある質問</h2>
      {article.faq.map(item => <div key={item.q}><h3>{item.q}</h3><p>{item.a}</p></div>)}
    </section></div>}
    <RelatedGuides locale="ja" from="resource" article={article} />
    <ContentSection title="記事が参照する資料"><ul>{article.sources.map(({ label, url }) =>
      <li key={url}><a href={url}>{label}</a></li>)}</ul>
      {article.slug === "muse-battery-shouhi"
        ? <p>スマホとMuse Charmの設定手順、純正端末の販売地域は <time dateTime="2027-01-01">2027年1月1日</time> に確認しました。その他の資料の確認日は <time dateTime={article.sourcesCheckedAt}>{article.sourcesCheckedAt}</time> です。</p>
        : <p>資料の内容は <time dateTime={article.sourcesCheckedAt}>{article.sourcesCheckedAt}</time> に確認しました。</p>}
    </ContentSection>
    {related.length > 0 && <ContentSection title="関連するガイド"><ul>{related.map(other =>
      <li key={other.slug}><Link href={"/ja/resources/" + other.slug}>{other.title}</Link></li>)}</ul></ContentSection>}
    <Link href="/ja/resources">ガイド一覧に戻る</Link>
  </ContentPage>;
}
