import { storyUpdated } from "@/lib/use-cases/story-trials";
import { updatedIntroduction } from "@/lib/japanese/edited-intros";
import { DeviceUses, DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { usesForLibraryPage } from "@/lib/device-uses";
import { StartHere } from "@/components/StartHere";
import { TeardownExample } from "@/components/use-cases/TeardownExample";
import { MakerGuide } from "@/components/maker-projects/MakerGuide";
import { BuildShort } from "@/components/shorts/BuildShort";
import { MakeThis } from "@/components/uses/MakeThis";
import { makerProjects } from "@/lib/maker-projects";
import { IpadMiniDashboard, ipadDashboardSlug } from "@/components/editorial/IpadMiniDashboard";
import Link from "next/link";
import { LessonInvite } from "@/components/lessons/LessonLinks";
import { BenchProjectGuide } from "@/components/bench/BenchProjectGuide";
import { benchProjects } from "@/lib/bench-projects";
import { japaneseBench } from "@/lib/japanese/BenchJapanese";
import { notFound } from "next/navigation";
import { allReverseEngineeringSlugs, getReverseEngineeringExample, getRelatedReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import { TeardownPicture } from "@/components/reverse-engineering/TeardownPicture";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import styles from "@/components/japanese/japanese.module.css";
import teardownWarnings from "@/lib/japanese/teardown-warnings.json";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { recordTitle, recordDescription, evidence, categories } from "../ContentEvidence";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => allReverseEngineeringSlugs().map(slug => ({ slug }));
export async function generateMetadata({ params }: Props) {
  const p = getReverseEngineeringExample((await params).slug);
  if (!p) notFound();
  const path = "/reverse-engineering/" + p.id;
  const meta = japaneseMetadata(path, recordTitle(p), recordDescription(p));
  const bench = benchProjects.find(item => item.slug === p.id);
  return {
    ...meta,
    ...((bench || makerProjects.some(item => item.slug === p.id)) && { alternates: { ...meta.alternates, types: { "text/markdown": "/ja" + path + "/brief" } } }),
    openGraph: { ...meta.openGraph, type: "article" as const, modifiedTime: updatedIntroduction(p.id, storyUpdated(p.id, "teardown", p.last_verified)) },
  };
}

// Direct reading links are limited to public interface, component and offline dataset records.
const linkedRecords = new Set([
  ipadDashboardSlug,
  "hue-bridge-v2-local-api", "hue-bulbs-zigbee2mqtt-direct-control", "lilygo-t-display-s3-designs",
  "waveshare-esp32-s3-touch-lcd-7-designs", "lilygo-t5-epaper-s3-designs", "m5stack-coreink-designs",
  "onn-7-2024-stock-kiosk", "alexa-jukebox-personal-music-radio", "apartment-iot-3d-menu-demo",
  "wii-nunchuk-i2c-capture", "max3232e-rea-uart-capture", "siri-remote-a1962-linux-events",
]);
const sourceKind = { repo: "リポジトリ", guide: "解説", social_post: "投稿", video: "動画", primary_docs: "一次資料", dataset: "データセット" };
// Keyed by the exact English warning, so an edited warning shows in English until it is translated.
const warningCopy: Record<string, string> = teardownWarnings;
const risks = { low: "低", medium: "中", high: "高", extreme: "非常に高い" };
export default async function Page({ params }: Props) {
  const p = getReverseEngineeringExample((await params).slug);
  if (!p) notFound();
  const bench = benchProjects.find(project => project.slug === p.id);
  const maker = makerProjects.find(item => item.slug === p.id);
  if (maker) return <>
    <MakerGuide project={maker} example={p} locale="ja" />
    <div className={styles.contained}>
      <MakeThis deviceIds={p.catalog_device_ids} locale="ja" surface="library_page" />
      <DeviceUsesLinks deviceIds={p.catalog_device_ids} locale="ja" from={`/reverse-engineering/${p.id}`} />
    </div>
    <RelatedGuides locale="ja" from="reverse-engineering" device={p.catalog_device_ids[0]} contained />
  </>;
  const related = getRelatedReverseEngineeringExamples(p, 3);
  const isStackChan = p.id === "m5stack-stackchan-muse-body";
  const start = <StartHere path={"/reverse-engineering/" + p.id} locale="ja" placement="top" />;
  return <ContentPage category={categories[p.category]} title={recordTitle(p)} intro={recordDescription(p)}
    action={isStackChan ? start : <TeardownExample id={p.id} locale="ja" />} picture={<TeardownPicture example={p} locale="ja" />}>
    <MakeThis deviceIds={p.catalog_device_ids} locale="ja" surface="library_page" />
    <DeviceUsesLinks deviceIds={p.catalog_device_ids} locale="ja" from={`/reverse-engineering/${p.id}`} />
    {!isStackChan && start}
    <BuildShort path={`/reverse-engineering/${p.id}`} locale="ja" />
    <section className={styles.warningCard} data-risk={p.risk_level} aria-labelledby="warnings-title">
      <h2 id="warnings-title">作業前の注意（バックアップ・復旧・互換性）</h2>
      <ul>{p.warnings.length
        ? p.warnings.map(warning => <li key={warning} lang={warningCopy[warning] ? undefined : "en"}>{warningCopy[warning] ?? warning}</li>)
        : <li>機器を変更する前に、型番、基板のリビジョン、ファームウェアを照合し、検証できるバックアップを取ってください。</li>}</ul>
    </section>
    <LessonInvite locale="ja" guide={p.id} />
    {bench && <BenchProjectGuide project={japaneseBench(bench)} locale="ja" />}
    {p.id === ipadDashboardSlug && <IpadMiniDashboard locale="ja" />}
    <ContentSection title="資料が扱う機器"><p>{p.device_name}</p>
      {p.exact_models.length ? <ul>{p.exact_models.map(model => <li key={model}>{model}</li>)}</ul> : <p>対象の詳細な型番は公表されていません。</p>}
    </ContentSection>
    <ContentSection title={evidence[p.evidence][0]}><p>{evidence[p.evidence][1]}</p>
      <p>カタログのリスク評価：{risks[p.risk_level]}。機器の変更を検討する際は、所有する機種についてメーカーが案内するサポート範囲と復旧方法をご確認ください。</p>
      <p className={styles.meta}>公開日：{p.published_at ?? "記載なし"} ／ 資料の最終確認日：{p.last_verified}</p>
    </ContentSection>
    <DeviceUses uses={usesForLibraryPage(p.id, "ja")} locale="ja" />
    <ContentSection title="出典と確認日"><ul>{p.sources.map(s => <li key={s.url}>
      {linkedRecords.has(p.id) ? <a href={s.url}>{s.label}</a> : s.label}（原文） · {sourceKind[s.kind]} · {s.checked_at}
    </li>)}</ul></ContentSection>
    {related.length > 0 && <ContentSection title="関連する調査記録"><ul>{related.map(r =>
      <li key={r.id}><Link href={'/ja/reverse-engineering/' + r.id}>{recordTitle(r)}</Link></li>)}</ul></ContentSection>}
    <RelatedGuides locale="ja" from="reverse-engineering" device={p.catalog_device_ids[0]} />
    <Link className={styles.secondary} href="/ja/reverse-engineering">事例集へ戻る</Link>
  </ContentPage>;
}
