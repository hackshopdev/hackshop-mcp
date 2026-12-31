import Link from "next/link";
import { UseCaseLinks } from "@/components/use-cases/UseCases";
import { EDITORIAL_CLUSTERS, postsInCluster } from "@/lib/editorial";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { originalsInCluster } from "@/lib/japanese/originals";
import { ContentCard, ContentPage } from "@/components/japanese/ContentPage";
import styles from "@/components/japanese/japanese.module.css";
import { clusters, editorialCopy } from "./ContentEditorial";

const title = "ハードウェア製作ガイド";
const intro = "ボードの選び方から、部品の調達、設置、サポート終了後の判断まで。日本語の解説、比較表、よくある質問から、作りたいものに合うガイドを選べます。";
export const metadata = japaneseMetadata("/resources", title, intro);

export default function Page() {
  return <ContentPage cover="resources" category="資料室" title={title} intro={intro}>
    <UseCaseLinks locale="ja" source="resources" />
    <p className={styles.actions}><Link className={styles.primary} href="/ja/muse">Muse のボードを選ぶ</Link></p>
    {EDITORIAL_CLUSTERS.map(({ id }) => <section key={id} className={styles.section}>
      <h2>{clusters[id]}</h2><div className={styles.grid}>{originalsInCluster(id).map(article =>
        <ContentCard key={article.slug} href={'/ja/resources/' + article.slug} title={article.title}>{article.summary}</ContentCard>)}
      {postsInCluster(id).map(post => {
        const { title, summary } = editorialCopy(post);
        return <ContentCard key={post.slug} href={'/ja/resources/' + post.slug} title={title}>{summary}</ContentCard>;
      })}</div>
    </section>)}
  </ContentPage>;
}
