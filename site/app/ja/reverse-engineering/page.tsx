import { MakerLinks } from "@/components/maker-projects/MakerLinks";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { ContentPage, ContentCard } from "@/components/japanese/ContentPage";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { recordTitle, evidence, categories } from "./ContentEvidence";

const title = "ハードウェア調査事例集";
const intro = "手元の機器と同じ型番の事例を探せます。作者のデモ、公開実装、第三者の再現、保存資料の解析を区別し、各記録に対象機種と出典を添えています。";
export const metadata = japaneseMetadata("/reverse-engineering", title, intro);
export default function Page() {
  const records = allReverseEngineeringExamples();
  return <ContentPage category="資料室" title={title} intro={intro}>
    <MakerLinks locale="ja" />
    {Object.entries(evidence).map(([key, [label, note]]) => <section key={key} className={styles.section}>
      <h2>{label}</h2><p>{note}</p><div className={styles.grid}>
        {records.filter(p => p.evidence === key).map(p => <ContentCard key={p.id} title={recordTitle(p)} href={'/ja/reverse-engineering/' + p.id}>
          {categories[p.category]} ／ {p.device_name}
        </ContentCard>)}
      </div></section>)}
  </ContentPage>;
}
