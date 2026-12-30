import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { WaveshareModelCheck } from "@/components/WaveshareModelCheck";
import { shortBoardName } from "@/lib/seo-schema";
import { GalleryDeviceCover } from "@/components/gallery/GalleryDeviceCover";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SharePublic } from "@/components/SharePublic";
import { StartBuildButton } from "@/components/StartBuildButton";
import { HardwarePage, HardwareParts } from "@/components/japanese/HardwareUI";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { JAPANESE_SETUP_GUIDES } from "@/lib/start-here";
import { MakeThis } from "@/components/uses/MakeThis";
import styles from "@/components/japanese/japanese.module.css";
import { allBuildDeviceIds, buildPlanForDevice } from "@/lib/build-plan-data";
import { boardPath } from "@/lib/board-slugs";
import { getBoardModel } from "@/lib/models/boards";
import { hardwareWarnings } from "@/lib/japanese/HardwareWarnings";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import { japaneseMetadata } from "@/lib/japanese/metadata";

type Props = { params: Promise<{ deviceId: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return allBuildDeviceIds().map(deviceId => ({ deviceId })); }
const intro = "部品と予算を確認し、自分の製作記録を始めましょう。";
export async function generateMetadata({ params }: Props) {
  const { deviceId } = await params;
  const plan = buildPlanForDevice(deviceId) ?? notFound();
  const name = plan.name.endsWith(" (round)") ? shortBoardName(plan.name) : plan.name;
  return japaneseMetadata(
    `/build/${deviceId}`, `${name} の製作計画`,
    `${name} の部品表と作業手順。${plan.parts.length} 種類の部品を確認し、手持ちの機材や製作の進み具合を記録できます。`,
  );
}
export default async function Page({ params }: Props) {
  const { deviceId } = await params;
  const plan = buildPlanForDevice(deviceId) ?? notFound();
  const board = boardPath(deviceId);
  const name = plan.name.endsWith(" (round)") ? shortBoardName(plan.name) : plan.name;
  return <HardwarePage title={`${name} の製作計画`} intro={intro}>
    <WaveshareModelCheck deviceId={deviceId} locale="ja" surface="build" />
    <div className={styles.actions}>
      <StartBuildButton locale="ja" deviceId={deviceId} projectName={name} source="ja_build" className={styles.primary} label="製作記録を作成する" busyLabel="作成中…" />
      <SharePublic path={`/ja/build/${deviceId}`} label="製作ガイドを共有" />
    </div>
    <GalleryDeviceCover ja large deviceId={deviceId} name={name} />
    <div className={styles.actions}>
      <Link href={`/ja/devices/${deviceId}#reviews`}>ユーザーの評価</Link>
      {board && <Link href={`/ja${board}`}>Muse 対応情報</Link>}
      {getBoardModel(deviceId) && <Link href={`/ja/models/${deviceId}`}>3D で見る</Link>}
    </div>
    <MakeThis deviceIds={[deviceId]} locale="ja" surface="build_page" />
    <DeviceUsesLinks deviceIds={[deviceId]} locale="ja" />
    <section className={styles.section}><h2>始める前に</h2>
      <p>本体の型番とリビジョンを部品表と照合し、手持ちの部品に印を付けてください。最初に確認したい動作を一つ決めておくと、作業結果を記録しやすくなります。</p>
      {plan.difficulty && <p>製作難易度 <strong>{{green:"初級",blue:"中級",black:"上級"}[plan.difficulty.level]}</strong></p>}
      {plan.flash && <p>書き込みの前に、対象機種の注意点、バックアップの要否、復旧方法を確認してください。 <a href={plan.flash.source}>機種別資料（英語）</a></p>}
      {JAPANESE_SETUP_GUIDES[deviceId] && <p><Link href={JAPANESE_SETUP_GUIDES[deviceId]}>書き込みとセットアップの手順を日本語で読む →</Link></p>}
      {plan.warnings.map(w => <p key={w}>{hardwareWarnings[w] ?? <>機種固有の注意（英語） <span lang="en">{w}</span></>}</p>)}
    </section><HardwareParts plan={plan} />
    <section className={styles.section}><h2>製作の流れ</h2>
      <ol className={styles.list}>{plan.steps.map(step => {
        const copy = hardwareSteps[step.id];
        return <li key={step.id} id={`step-${step.id}`}>
          {copy ? <><strong>{copy[0]}</strong><p>{copy[1]}</p></> : <span lang="en">{step.title}</span>}
          {step.id === "sd-card" && step.links[0] && <a href={step.links[0].url} target="_blank" rel="noreferrer">Raspberry Pi 公式の手順（英語） ↗</a>}
        </li>;
      })}</ol>
      {plan.platform_id && <>
      <p>機種別ガイドで順番と確認項目を読み、各段階で実際に観察できた結果を製作記録に残してください。</p>
      <Link href={`/build/${deviceId}`}>機種別の手順を読む（英語）</Link>
      {plan.terms && <p><a href={plan.terms.url}>SDK の利用条件（英語）</a></p>}
    </>}</section>
    <RelatedGuides locale="ja" from="build" device={deviceId} />
  </HardwarePage>;
}
