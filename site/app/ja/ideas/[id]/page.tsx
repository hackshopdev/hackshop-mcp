import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { IdeaVotesProvider } from "@/components/ideas/IdeaVotes";
import styles from "@/components/japanese/japanese.module.css";
import { getIdea, listIdeas } from "@/lib/ideas/store";
import { relatedIdeas } from "@/lib/ideas/present";
import { japaneseIdeaText } from "@/lib/ideas/seed";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { CopyButton } from "@/components/CopyButton";
import { UtilitiesIdeaCard } from "../UtilitiesIdeaCard";

export const dynamic = "force-dynamic";
const load = cache(getIdea);
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const { idea } = await load(id);
  if (!idea) notFound();
  const { title, body } = japaneseIdeaText(idea);
  return japaneseMetadata("/ideas/" + id, title, body || "投稿された工作アイデアから製作プランを作れます。");
}
export default async function Page({ params }: Props) {
  const { id } = await params;
  const { idea } = await load(id);
  if (!idea) notFound();
  const { ideas } = await listIdeas({ sort: "top", limit: 50 });
  const related = relatedIdeas(idea, ideas, 3);
  return <div className={styles.page}><Link href="/ja/ideas">みんなの工作アイデアに戻る</Link><IdeaVotesProvider><UtilitiesIdeaCard detail idea={idea} /></IdeaVotesProvider>
    <section className={styles.section}><h2>このアイデアを共有</h2><CopyButton label="リンクをコピー" copiedLabel="コピーしました" text={`https://www.hackshop.dev/ja/ideas/${id}`} /></section>
    {related.length > 0 && <section><h2>関連するアイデア</h2><ul>{related.map(i => <li key={i.id}><Link href={`/ja/ideas/${i.id}`}>{japaneseIdeaText(i).title}</Link>（{i.vote_count} 票）</li>)}</ul></section>}</div>;
}
