import Link from "next/link";
import { ECHO_HUB_FAMILY, ECHO_HUB_PATHS } from "@/lib/firmware-echo-hub";
import { firmwarePlaybooksByFamily } from "@/lib/firmware-pages";
import { ContentPage, ContentCard } from "@/components/japanese/ContentPage";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { families, firmwareTitle, interventions, compatibility } from "./ContentFirmware";

const title = "ファームウェアとローカル制御の対応表";
const intro = "メーカーのクラウドを使わずに操作できる機器や、別のファームウェアが記録されている機器を調べられます。お持ちの製品と同じ型番・基板の版が資料に載っているかをご確認ください。";
export const metadata = japaneseMetadata("/firmware", title, intro);

export default function Page() {
  return <ContentPage category="機種別資料" title={title} intro={intro}>
    {firmwarePlaybooksByFamily().map(group => <section key={group.family} className={styles.section}>
      <h2>{families[group.family] ?? group.label}</h2>
      {group.family === ECHO_HUB_FAMILY && <p className={styles.prose}><Link href={ECHO_HUB_PATHS.ja}>Amazon Echo の対応機種一覧（型番別）</Link>で、記録がある機種と非対応の機種をまとめて確認できます。</p>}
      <div className={`${styles.grid} ${styles.pictureGrid}`}>{group.playbooks.map(p =>
        <ContentCard key={p.id} picture={p.device_id} title={firmwareTitle(p)} href={'/ja/firmware/' + p.id}>
          {interventions[p.intervention]} ／ {compatibility[p.compatibility]}
        </ContentCard>)}</div></section>)}
  </ContentPage>;
}
