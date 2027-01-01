import { makerProjects, makerProjectPath } from "@/lib/maker-projects";
import { comparisonForLessonModel } from "@/lib/lessons/paths";
import { FirstCheck } from "../FirstCheck";
import { DeviceBuilds } from "../device-builds/DeviceBuilds";
import { DeviceUses } from "../device-uses/DeviceUses";
import { countUses, usesForDevice } from "@/lib/device-uses";
import { DeviceEditorial } from "../editorial/DeviceEditorial";
import { ModelTile } from "../renders/ModelTile";
import { RelatedGuides } from "../robot-guides/RelatedGuides";
import { MakeThis } from "../uses/MakeThis";
import { StartBuildButton } from "../StartBuildButton";
import { WaveshareModelCheck, waveshareModel } from "../WaveshareModelCheck";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { directoryEntries, directoryDevice, directoryShareImage, newDevices } from "@/lib/directory";
import { illustration, formName } from "@/lib/directory-ui";
import { categoryName } from "@/lib/device-categories";
import { DeviceInterest } from "../device-interest/DeviceInterest";
import { ReferenceDevice } from "../directory/ReferenceDevice";
import { DeviceActions, DeviceSources } from "../directory/DeviceSources";
import { AgentLinks } from "../directory/AgentLinks";
import { boardPath } from "@/lib/board-slugs";
import { deviceReference } from "@/lib/device-reference";
import { deviceBuildAlternates, duplicatesBuildPage } from "@/lib/devices/canonical";
import { directoryItems } from "@/lib/devices/identifiers";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { pageMetadata } from "@/lib/page-metadata";
import { DeviceDirectory } from "./DeviceDirectory";
import { DeviceFacts, DeviceFigure, DeviceJsonLd, DeviceRelated, DeviceSpecs } from "./DeviceReference";
import { DeviceReviews, DeviceSuggestion } from "./FeedbackForms";
import styles from "./devices.module.css";

type Locale = "en" | "ja";
function Shell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return locale === "ja" ? <div className={styles.page}>{children}</div>
    : <><SiteHeader /><main className={styles.page}>{children}</main><SiteFooter /></>;
}
const titles = { en: "Hardware directory", ja: "機器カタログ" };
const intros = { en: "Find your exact device, read owner reviews, or suggest the hardware we should cover next.", ja: "型番から機器を選び、使った人の評価や製作資料を確認できます。掲載してほしい機器も提案できます。" };
export function directoryMetadata(locale: Locale) {
  return locale === "ja" ? japaneseMetadata("/devices", titles.ja + " | Hackshop", intros.ja)
    : pageMetadata(titles.en + " · Hackshop", intros.en, "/devices");
}
export function directoryParams() { return directoryEntries().map(d => ({ id: d.id })); }
// Catalog facts, render, related pages, title, description and structured data for one device.
function getReference(id: string, locale: Locale) { return deviceReference(id, locale) ?? notFound(); }
export function deviceMetadata(id: string, locale: Locale) {
  const path = "/devices/" + id;
  const extra = directoryDevice(id);
  if (extra?.support === "reference") {
    const ja = locale === "ja";
    const title = extra.name + (ja ? " の仕様・使い方と資料" : " specs, sources and first steps") + " · Hackshop";
    return pageMetadata(title, extra.summary[locale], (ja ? "/ja" : "") + path, directoryShareImage(id));
  }
  const { title, description } = getReference(id, locale);
  const meta = locale === "ja" ? japaneseMetadata(path, title, description) : pageMetadata(title, description, path);
  // Muse boards: the build page is the canonical one (lib/devices/canonical.ts).
  const build = deviceBuildAlternates(id, locale);
  return build ? { ...meta, alternates: build, openGraph: { ...meta.openGraph, url: build.canonical } } : meta;
}

export function DeviceIndex({ locale }: { locale: Locale }) {
  const devices = [...directoryItems(locale), ...newDevices.map(d => ({
    id:d.id, name:d.name, category:d.category, categoryLabel:categoryName(d.category,locale),
    modelNumbers:[d.brand,d.chip,d.form,formName(d.form,locale), ...d.features].join(" "), illustration:illustration(d),
  }))].sort((a,b) => a.name.localeCompare(b.name, locale, {numeric:true}));
  return <Shell locale={locale}><h1 className={styles.title}>{titles[locale]}</h1><p className={styles.intro}>{intros[locale]}</p>
    <div className={styles.actions}>
      <Link href={locale === "ja" ? "/ja/gadgets" : "/gadgets"}>{locale === "ja" ? "図鑑で機器を比較" : "Explore & compare gadgets"}</Link>
      <Link href={locale === "ja" ? "/ja/gallery" : "/gallery"}>{locale === "ja" ? "3Dギャラリーを見る" : "Browse the 3D gallery"}</Link>
      <a href="#suggest">{locale === "ja" ? "機器を提案する" : "Suggest a device"}</a>
    </div>
    <DeviceDirectory locale={locale} devices={devices} /><DeviceSuggestion locale={locale} />
  </Shell>;
}

export function DeviceDetail({ id, locale }: { id: string; locale: Locale }) {
  const record = directoryDevice(id);
  if (record?.support === "reference") return <Shell locale={locale}><ReferenceDevice device={record} locale={locale}/></Shell>;
  const reference = getReference(id, locale);
  const { device } = reference;
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  const board = boardPath(id);
  const maker = makerProjects.find(item => item.deviceId === id);
  const uses = usesForDevice(id, locale);
  const setup = duplicatesBuildPage(id);
  const task = <FirstCheck id={id} locale={locale} />;
  return <Shell locale={locale}>
    <DeviceJsonLd reference={reference} />
    <div className={styles.actions}>
      <Link href={base + "/devices"}>{titles[locale]}</Link>
      <Link href={base + "/gadgets" + (comparisonForLessonModel(id) ?? "#pick=" + id)}>{ja ? "図鑑で比較する" : "Compare in the directory"} ↗</Link>
    </div>
    <header className={styles.deviceHero}>
      <div>
        <DeviceFacts reference={reference} />
        <h1 className={styles.title}>{device.name}</h1>
        <WaveshareModelCheck deviceId={id} locale={locale} surface="board" firstCheck={task} />
        <div className={styles.checklist} data-checklist-kind={setup ? "setup" : "research"}>
          {!waveshareModel(id) && <p>{task}</p>}
          <div>
            <StartBuildButton className={styles.button} locale={locale} deviceId={id} source="device_page"
              projectName={device.name} label={ja ? "チェックリストを保存" : "Save checklist"} busyLabel={ja ? "保存中…" : undefined} />
            <Link href={base + "/build/" + id} data-plan-preview="device">{ja ? "製作計画・部品表" : "Build plan & parts"} →</Link>
          </div>
          <p>{ja ? "このブラウザーへの保存はログイン不要です。" : "No account needed. Signed-out checklists stay in this browser."}</p>
        </div>
        <DeviceInterest deviceId={id} locale={locale} />
        <div className={styles.actions}>
          {maker && <Link href={makerProjectPath(maker, locale)}>{maker[locale].title}</Link>}
          {board && <Link href={base + board}>{ja ? "ボードの詳細" : "Board guide"}</Link>}
          {id === "seeed-reterminal-sticky" && <Link href={base + "/displays/sticky-calendar"}>{ja ? "家族カレンダーを作る" : "Make a family calendar"}</Link>}
          {id === "apple-ipad-mini-4" && <Link href={base + "/reverse-engineering/ipad-mini-4-browser-dashboard"}>{ja ? "卓上ダッシュボードを作る" : "Make a desk dashboard"}</Link>}
          {uses && <a href="#uses">{ja ? `使用例（${countUses(uses)}件）` : `How it's been used (${countUses(uses)})`}</a>}
          <a href="#built-this">{ja ? "読者の完成作品" : "Built by readers"}</a>
          <a href="#specs">{ja ? "仕様" : "Specifications"}</a>
          <a href="#reviews">{ja ? "ユーザーの評価" : "Owner reviews"}</a>
        </div>
      </div>
      {/* The render is the page's main image. Without one, fall back to the product tile. */}
      {reference.image ? <DeviceFigure reference={reference} locale={locale} />
        : <a className={styles.deviceVisual} href={reference.galleryHref}>
          <ModelTile priority deviceId={id} name={device.name} />
          <span>{ja ? "ギャラリーでこの機種を見る" : "Inspect this device in the gallery"} ↗</span>
        </a>}
    </header>
    {record && <section className={styles.resources} aria-label={ja ? "機種別リソース" : "Device resources"}>
      <DeviceActions id={id} locale={locale} model={record.hasModel} exploded={record.hasExploded} build={false}/>
      <DeviceSources repos={record.repos} official={record.official} docs={record.docs} locale={locale}/>
      <AgentLinks id={id} locale={locale}/>
    </section>}
    <MakeThis deviceIds={[id]} locale={locale} surface="device_page" />
    <DeviceUses uses={uses} locale={locale} />
    <DeviceBuilds id={id} locale={locale} deviceName={device.name} />
    <DeviceEditorial deviceId={id} locale={locale} />
    <DeviceSpecs reference={reference} locale={locale} />
    <DeviceRelated reference={reference} locale={locale} />
    <details className={styles.notes} open={!ja}>
      <summary>{ja ? "カタログの原文（英語）" : "Original catalog notes"}</summary>
      <p lang="en">{device.notes}</p>
    </details>
    <RelatedGuides locale={locale} from="device" device={id} matchedOnly />
    <DeviceReviews id={id} locale={locale} />
    <Link href={base + "/devices#suggest"}>{ja ? "別の機器を提案する" : "Suggest another device"}</Link>
  </Shell>;
}
