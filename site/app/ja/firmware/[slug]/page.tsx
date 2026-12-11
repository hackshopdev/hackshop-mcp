import Link from "next/link";
import { notFound } from "next/navigation";
import { allFirmwareSlugs, getFirmwarePlaybookBySlug, targetAllowedValues } from "@/lib/firmware-pages";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { families, identifiers, firmwareDescription, firmwareTitle } from "../ContentFirmware";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => allFirmwareSlugs().map(slug => ({ slug }));
export async function generateMetadata({ params }: Props) {
  const p = getFirmwarePlaybookBySlug((await params).slug);
  if (!p) notFound();
  return japaneseMetadata('/firmware/' + p.id, firmwareTitle(p), firmwareDescription(p));
}

const cloud = { none: "不要", optional: "任意", required: "必要", unknown: "未確認" };
const sourceKind = { official_docs: "プロジェクト公式資料", repo: "リポジトリ", release: "リリース", technical_writeup: "技術記事" };
export default async function Page({ params }: Props) {
  const p = getFirmwarePlaybookBySlug((await params).slug);
  if (!p) notFound();
  const restricted = p.family === "amazon-echo" || ["valetudo-dreame-l10-pro", "wz-mini-hacks-wyze-cam-v3"].includes(p.id);
  return <ContentPage category={families[p.family] ?? p.family} title={firmwareTitle(p)} intro={firmwareDescription(p)}>
    <ContentSection title="対象機種と必須の識別情報">
      {p.targets.map(target => <div key={target.marketing_name}><h3>{target.marketing_name}</h3>
        <dl>{target.required_identifiers.map(key => <div key={key}><dt>{identifiers[key]}</dt>
          <dd>{targetAllowedValues(target, key).join(" ／ ") || "対象の値が特定されていません"}</dd></div>)}</dl>
      </div>)}
      <p>必須項目が不明な個体や版が異なる個体には、この記録を適用できません。機器のラベルや設定画面で照合してください。</p>
    </ContentSection>
    <ContentSection title="利用条件と復旧の確認">
      <p>変更後のメーカーのクラウドへの依存：{cloud[p.cloud_dependency_after]}。カタログ最終確認日：{p.last_verified}。</p>
      <p>作業を検討する際は、正規サポートの対象範囲と、その個体の設定や工場出荷時データを復元できるかをメーカー資料で確認してください。</p>
    </ContentSection>
    <ContentSection title="記録の出典"><p>各日付はカタログで資料を確認した日です。</p><ul>
      {p.sources.map(source => <li key={source.url}>{sourceKind[source.kind]}（原文） · {restricted
        ? new URL(source.url).hostname
        : <a href={source.url}>{source.url}</a>} · {source.checked_at}</li>)}
    </ul></ContentSection>
    <Link className={styles.secondary} href="/ja/firmware">対応表へ戻る</Link>
  </ContentPage>;
}
