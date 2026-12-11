import Link from "next/link";
import { IdeaVotesProvider } from "@/components/ideas/IdeaVotes";
import styles from "@/components/japanese/japanese.module.css";
import { listIdeas } from "@/lib/ideas/store";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { UtilitiesIdeaCard } from "./UtilitiesIdeaCard";

export const dynamic = "force-dynamic";
export const metadata = japaneseMetadata("/ideas", "みんなの工作アイデア", "AI エージェントの端末として作ってみたいものを投稿し、投票したり製作プランを試したりできます。");
export default async function Page({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const sort = (await searchParams).sort === "new" ? "new" : "top";
  const { ideas, source } = await listIdeas({ sort, limit: 50 });
  return <div className={styles.page}><header className={styles.hero}><h1>みんなの工作アイデア</h1><p>どんな端末に AI エージェントがいると便利ですか？ 気に入った案に一票入れたり、その案をもとにボードを選んだりできます。</p>
    <Link className={styles.primary} href="/ja/ideas/new">アイデアを投稿する</Link></header>
    <nav className={styles.actions} aria-label="並べ替え"><Link href="/ja/ideas" aria-current={sort === "top" ? "page" : undefined}>得票順</Link><Link href="/ja/ideas?sort=new" aria-current={sort === "new" ? "page" : undefined}>新着順</Link></nav>
    {source === "seed" && <p role="status">最新の投稿を取得できなかったため、初期のアイデアを表示しています。投票が保存されない場合があります。</p>}
    {!ideas.length && <p>まだ投稿はありません。</p>}
    <section className={styles.grid}><IdeaVotesProvider>{ideas.map(idea => <UtilitiesIdeaCard key={idea.id} idea={idea} />)}</IdeaVotesProvider></section></div>;
}
