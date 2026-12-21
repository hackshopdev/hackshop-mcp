import { CardList } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import { MakerLinks } from "@/components/maker-projects/MakerLinks";
import { EvidenceCard, EvidenceLegend } from "@/components/reverse-engineering/EvidenceCard";
import ui from "@/components/ui.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { evidence } from "./ContentEvidence";

const title = "ハードウェア調査事例集";
const intro = "手元の機器と同じ型番の事例を探せます。作者のデモ、公開実装、第三者の再現、保存資料の解析を区別し、各記録に対象機種と出典を添えています。";
export const metadata = japaneseMetadata("/reverse-engineering", title, intro);

type Kind = keyof typeof evidence;
const SECTION_IDS: Record<Kind, string> = {
  reproduced: "reproduced",
  documented: "builds",
  author_demo: "demos",
  analysis_method: "methods",
};

export default function Page() {
  const records = allReverseEngineeringExamples();
  const kinds = (Object.keys(evidence) as Kind[]).filter((kind) => records.some((record) => record.evidence === kind));
  return (
    <div className={`${ui.page} ${catalogue.page}`}>
      <HashOpen />
      <div className={`${ui.shell} ${catalogue.shell}`}>
        <header className={catalogue.hero}>
          <p className={ui.eyebrow}>分解・解析事例</p>
          <h1>{title}</h1>
          <p className={catalogue.lede}>{intro}</p>
        </header>
        <section aria-label="区分の見方">
          <EvidenceLegend kinds={kinds} locale="ja" />
        </section>
        {kinds.map((kind) => {
          const entries = records.filter((record) => record.evidence === kind);
          return (
            <section className={catalogue.section} id={SECTION_IDS[kind]} aria-labelledby={`${kind}-title`} key={kind}>
              <div className={catalogue.head}>
                <h2 id={`${kind}-title`}>
                  {evidence[kind][0]} <span>{entries.length}</span>
                </h2>
              </div>
              <CardList
                locale="ja"
                label={evidence[kind][0]}
                cards={entries.map((record) => (
                  <EvidenceCard example={record} locale="ja" key={record.id} />
                ))}
              />
            </section>
          );
        })}
        <div className={catalogue.section}>
          <MakerLinks locale="ja" />
        </div>
      </div>
    </div>
  );
}
