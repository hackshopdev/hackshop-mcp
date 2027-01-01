import { TeardownExample } from "@/components/use-cases/TeardownExample";
import { storyUpdated } from "@/lib/use-cases/story-trials";
import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import Link from "next/link";
import { MakeThis } from "@/components/uses/MakeThis";
import { notFound } from "next/navigation";
import { ECHO_HUB_FAMILY, ECHO_HUB_PATHS } from "@/lib/firmware-echo-hub";
import { allFirmwareSlugs, getFirmwarePlaybookBySlug, targetAllowedValues } from "@/lib/firmware-pages";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import { DevicePicture } from "@/components/editorial/LeadPicture";
import { originalTile } from "@/lib/tile-media";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { families, identifiers, firmwareDescription, firmwareNote, firmwareTitle } from "../ContentFirmware";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => allFirmwareSlugs().map(slug => ({ slug }));
export async function generateMetadata({ params }: Props) {
  const p = getFirmwarePlaybookBySlug((await params).slug);
  if (!p) notFound();
  const meta = japaneseMetadata("/firmware/" + p.id, firmwareTitle(p), firmwareDescription(p));
  return { ...meta, openGraph: { ...meta.openGraph, type: "article" as const, modifiedTime: storyUpdated(p.id, "firmware", p.last_verified) } };
}

const cloud = { none: "不要", optional: "任意", required: "必要", unknown: "未確認" };
const riskLabels = { low: "低", medium: "中", high: "高" };
const health = { active: "開発継続中", maintenance: "保守段階", stale: "更新停滞", archived: "アーカイブ済み" };
const sourceKind = { official_docs: "プロジェクト公式資料", repo: "リポジトリ", release: "リリース", technical_writeup: "技術記事" };
export default async function Page({ params }: Props) {
  const p = getFirmwarePlaybookBySlug((await params).slug);
  if (!p) notFound();
  const restricted = p.family === "amazon-echo" || ["valetudo-dreame-l10-pro", "wz-mini-hacks-wyze-cam-v3"].includes(p.id);
  return <ContentPage category={families[p.family] ?? p.family} title={firmwareTitle(p)} intro={firmwareDescription(p)}
    action={<TeardownExample id={p.id} source="firmware" locale="ja" />}
    picture={originalTile(p.device_id) && <DevicePicture deviceId={p.device_id} name={p.targets[0]?.marketing_name ?? firmwareTitle(p)} locale="ja" />}>
    <MakeThis deviceIds={[p.device_id]} locale="ja" surface="firmware_page" />
    <DeviceUsesLinks deviceIds={[p.device_id]} locale="ja" />
    <ContentSection title="対象機種と必須の識別情報">
      <p>{firmwareNote(p)}</p>
      {p.family === ECHO_HUB_FAMILY && <p>ほかの Echo については、<Link href={ECHO_HUB_PATHS.ja}>Amazon Echo の対応機種一覧</Link>で型番ごとに確認できます。</p>}
      {p.targets.map(target => <div key={target.marketing_name}><h3>{target.marketing_name}</h3>
        <dl>{target.required_identifiers.map(key => <div key={key}><dt>{identifiers[key]}</dt>
          <dd>{targetAllowedValues(target, key).join(" ／ ") || "対象の値が特定されていません"}</dd></div>)}</dl>
      </div>)}
      <p>必須項目が不明な個体や版が異なる個体には、この記録を適用できません。機器のラベルや設定画面で照合してください。</p>
    </ContentSection>
    <ContentSection title="利用条件と復旧の確認">
      <p>変更後のメーカーのクラウドへの依存：{cloud[p.cloud_dependency_after]}。カタログ最終確認日：{p.last_verified}。</p>
      <p>プロジェクトの状態：{health[p.project_health.status]}（{p.project_health.checked_at} 確認時点）。</p>
      <dl>
        <dt>起動不能のリスク</dt><dd>{riskLabels[p.risks.brick]}</dd>
        <dt>電気的な危険</dt><dd>{riskLabels[p.risks.electrical]}</dd>
        <dt>身体の安全</dt><dd>{riskLabels[p.risks.physical_safety]}</dd>
        <dt>プライバシーとセキュリティ</dt><dd>{riskLabels[p.risks.privacy_security]}</dd>
        <dt>保証と利用条件</dt><dd>{riskLabels[p.risks.warranty_legal]}</dd>
      </dl>
      <p>作業を検討する際は、正規サポートの対象範囲と、その個体の設定や工場出荷時データを復元できるかをメーカー資料で確認してください。</p>
    </ContentSection>
    <ContentSection title="記録の出典"><p>各日付はカタログで資料を確認した日です。</p><ul>
      {p.sources.map(source => <li key={source.url}>{sourceKind[source.kind]}（原文） · {restricted
        ? [new URL(source.url).hostname, new URL(source.url).pathname.split("/").filter(Boolean).slice(0, 2).join("/")].join(" / ")
        : <a href={source.url}>{source.url}</a>} · {source.checked_at}</li>)}
    </ul></ContentSection>
    <RelatedGuides locale="ja" from="firmware" device={p.device_id} />
    <Link className={styles.secondary} href="/ja/firmware">対応表へ戻る</Link>
  </ContentPage>;
}
