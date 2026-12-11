import Link from "next/link";
import { notFound } from "next/navigation";
import { editorialPosts, getEditorialPost } from "@/lib/editorial";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import styles from "@/components/japanese/japanese.module.css";
import { articleSections } from "@/lib/japanese/ArticleSections";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { clusters, editorialCopy } from "../ContentEditorial";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => editorialPosts.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: Props) {
  const post = getEditorialPost((await params).slug);
  if (!post) notFound();
  const { title, summary } = editorialCopy(post);
  return japaneseMetadata('/resources/' + post.slug, title, summary);
}

export default async function Page({ params }: Props) {
  const post = getEditorialPost((await params).slug);
  if (!post) notFound();
  const { title, summary, detail } = editorialCopy(post);
  const related = post.relatedSlugs.flatMap(slug => getEditorialPost(slug) ?? []);
  return <ContentPage category={clusters[post.cluster ?? "field-guides"]} title={title} intro={summary}>
    <ContentSection title="検討のポイント">
      <p>{detail}</p><p className={styles.meta}>英語版の公開日 {post.publishedAt} ／ 更新日 {post.updatedAt}</p>
      <Link href={'/resources/' + post.slug}>全文を英語で読む</Link>
    </ContentSection>
    {articleSections[post.slug]?.map(([heading, paragraph]) => (
      <ContentSection key={heading} title={heading}><p>{paragraph}</p></ContentSection>
    ))}
    <ContentSection title="記事が参照する資料"><ul>{post.sources.map(({ label, url }) =>
      <li key={url + label}><a href={url}>{label}</a>（原文）</li>)}</ul></ContentSection>
    {related.length > 0 && <ContentSection title="関連するガイド"><ul>{related.map(other =>
      <li key={other.slug}><Link href={'/ja/resources/' + other.slug}>{editorialCopy(other).title}</Link></li>)}</ul></ContentSection>}
    <Link className={styles.secondary} href="/ja/resources">ガイド一覧へ</Link>
  </ContentPage>;
}
