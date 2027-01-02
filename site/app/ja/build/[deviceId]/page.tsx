import { AgentPageBar } from "@/components/AgentPageBar";
import { buildPlanToolHint, japanesePlanPrompt } from "@/lib/agent-prompts";
import { FirstCheck } from "@/components/FirstCheck";
import { checkExample } from "@/lib/ui/first-examples";
import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { WaveshareModelCheck, waveshareModel } from "@/components/WaveshareModelCheck";
import { shortBoardName } from "@/lib/seo-schema";
import { GalleryDeviceCover } from "@/components/gallery/GalleryDeviceCover";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SharePublic } from "@/components/SharePublic";
import { StartBuildButton } from "@/components/StartBuildButton";
import { HardwarePage, HardwareParts } from "@/components/japanese/HardwareUI";
import { BuildStepLinks, partsForDisplay, StepDetail } from "@/components/japanese/BuildStepLinks";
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
const researchIntro = "Muse への対応は未確認です。購入や改造の前に、型番とリビジョンを照合し、標準機能で目的を達成できるか調べましょう。この確認にファームウェアの書き換えは不要です。";
export async function generateMetadata({ params }: Props) {
  const { deviceId } = await params;
  const plan = buildPlanForDevice(deviceId) ?? notFound();
  const name = plan.name.endsWith(" (round)") ? shortBoardName(plan.name) : plan.name;
  return japaneseMetadata(
    `/build/${deviceId}`, `${name} の製作計画`,
    plan.platform_id === null
      ? `${name} の型番、標準機能、対応条件を調べるための資料と部品表。購入や改造の前に、手元の機器で試せることを確認して製作記録に残せます。`
      : `${name} の部品表と作業手順。${plan.parts.length} 種類の部品を確認し、手持ちの機材や製作の進み具合を記録できます。`,
  );
}
export default async function Page({ params }: Props) {
  const { deviceId } = await params;
  const plan = buildPlanForDevice(deviceId) ?? notFound();
  const board = boardPath(deviceId);
  const task = <FirstCheck id={deviceId} locale="ja" />;
  const name = plan.name.endsWith(" (round)") ? shortBoardName(plan.name) : plan.name;
  const research = plan.platform_id === null;
  const parts = <HardwareParts plan={partsForDisplay(plan)} />;
  const hasStepLink = (url: string, id?: string) => plan.steps.some(s =>
    s.id !== "parts" && (!id || s.id === id) && s.links.some(link => link.url === url));
  return <HardwarePage title={`${name} の製作計画`} intro={research ? researchIntro : intro}>
    <WaveshareModelCheck deviceId={deviceId} locale="ja" surface="build" firstCheck={task} />
    {!waveshareModel(deviceId) && <p>{task}</p>}
    <div className={styles.actions}>
      <StartBuildButton locale="ja" deviceId={deviceId} projectName={name} source="ja_build" className={styles.primary} label="製作記録を作成する" busyLabel="作成中…" />
      {research && <a href="#step-research">型番と資料を照合する ↓</a>}
      <SharePublic path={`/ja/build/${deviceId}`} label="製作ガイドを共有" />
    </div>
    <p>{research ? "型番や試したことを記録できます。" : "部品表と手順を保存して、進み具合を記録できます。"}ログイン不要です。</p>
    <GalleryDeviceCover ja large deviceId={deviceId} name={name} />
    <div className={styles.actions}>
      <a href="#agent-handoff">AI に相談する</a>
      <Link href={`/ja/devices/${deviceId}#reviews`}>ユーザーの評価</Link>
      {board && <Link href={`/ja${board}`}>Muse 対応情報</Link>}
      {getBoardModel(deviceId) && <Link href={`/ja/models/${deviceId}`}>3D で見る</Link>}
    </div>
    <MakeThis deviceIds={[deviceId]} locale="ja" surface="build_page" />
    <DeviceUsesLinks deviceIds={[deviceId]} locale="ja" />
    <section className={styles.section}><h2>始める前に</h2>
      {research
        ? <p>使いたい機能を一つ決め、取扱説明書で使い方を探します。機器をまだ持っていない場合は、製品資料で確認できた範囲を記録しておきましょう。</p>
        : <p>本体の型番とリビジョンを部品表と照合し、手持ちの部品に印を付けてください。最初に確認したい動作を一つ決めておくと、作業結果を記録しやすくなります。</p>}
      {plan.difficulty && <p>製作難易度 <strong>{{green:"初級",blue:"中級",black:"上級"}[plan.difficulty.level]}</strong></p>}
      {plan.flash && <p>書き込みの前に、対象機種の注意点、バックアップの要否、復旧方法を確認してください。 {hasStepLink(plan.flash.source, "flash")
        ? <a href="#step-flash">書き込みの参考資料へ ↓</a>
        : <a href={plan.flash.source}>機種別資料（英語）</a>}</p>}
      {JAPANESE_SETUP_GUIDES[deviceId] && checkExample(deviceId) !== "pi" && <p><Link href={JAPANESE_SETUP_GUIDES[deviceId]}>書き込みとセットアップの手順を日本語で読む →</Link></p>}
      {research && plan.warnings.length > 0 && <p>ファームウェアの変更で機器が起動しなくなるおそれがあります。バックアップの読み戻しと復旧方法を確認できない場合は、変更しないでください。</p>}
      {plan.warnings.map(w => <p key={w}>{hardwareWarnings[w] ?? <>機種固有の注意（英語） <span lang="en">{w}</span></>}</p>)}
    </section>
    {!research && parts}
    <section className={styles.section}><h2>{research ? "購入や改造の前に調べること" : "製作の流れ"}</h2>
      <ol className={styles.list}>{plan.steps.map(step => {
        const copy = hardwareSteps[step.id];
        return <li key={step.id} id={`step-${step.id}`}>
          {copy ? <><strong>{step.title_ja ?? copy[0]}</strong><StepDetail id={step.id} text={step.body_ja ?? copy[1]} /></> : <span lang="en">{step.title}</span>}
          <BuildStepLinks plan={plan} step={step} />
        </li>;
      })}</ol>
      {plan.platform_id && <>
      <p>機種別ガイドで順番と確認項目を読み、各段階で実際に観察できた結果を製作記録に残してください。</p>
      <Link href={`/build/${deviceId}`}>機種別の手順を読む（英語）</Link>
      {plan.terms && !hasStepLink(plan.terms.url) && <p><a href={plan.terms.url}>SDK の利用条件（英語）</a></p>}
    </>}</section>
    {research && parts}
    <div id="agent-handoff">
      <AgentPageBar
        title={name} locale="ja" pageUrl={`/ja/build/${deviceId}`} surface="ja_build"
        mcpHint={buildPlanToolHint(deviceId)} prompt={japanesePlanPrompt(plan)}
      />
    </div>
    <RelatedGuides locale="ja" from="build" device={deviceId} />
  </HardwarePage>;
}
