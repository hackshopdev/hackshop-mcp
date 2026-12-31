import { makerProjects, makerProjectPath } from "@/lib/maker-projects";
import { DeviceBuilds } from "../device-builds/DeviceBuilds";
import { DeviceUses } from "../device-uses/DeviceUses";
import { countUses, usesForDevice } from "@/lib/device-uses";
import { DeviceEditorial } from "../editorial/DeviceEditorial";
import { ModelTile } from "../renders/ModelTile";
import { RelatedGuides } from "../robot-guides/RelatedGuides";
import { MakeThis } from "../uses/MakeThis";
import { StartBuildButton } from "../StartBuildButton";
import { WaveshareModelCheck } from "../WaveshareModelCheck";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { loadCatalog } from "@/lib/catalog";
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
export function directoryParams() { return loadCatalog().devices.map(d => ({ id: d.id })); }
// Catalog facts, render, related pages, title, description and structured data for one device.
function getReference(id: string, locale: Locale) { return deviceReference(id, locale) ?? notFound(); }
export function deviceMetadata(id: string, locale: Locale) {
  const { title, description } = getReference(id, locale);
  const path = "/devices/" + id;
  const meta = locale === "ja" ? japaneseMetadata(path, title, description) : pageMetadata(title, description, path);
  // Muse boards: the build page is the canonical one (lib/devices/canonical.ts).
  const build = deviceBuildAlternates(id, locale);
  return build ? { ...meta, alternates: build, openGraph: { ...meta.openGraph, url: build.canonical } } : meta;
}

export function DeviceIndex({ locale }: { locale: Locale }) {
  const devices = directoryItems(locale);
  return <Shell locale={locale}><h1 className={styles.title}>{titles[locale]}</h1><p className={styles.intro}>{intros[locale]}</p>
    <div className={styles.actions}>
      <Link href={locale === "ja" ? "/ja/gallery" : "/gallery"}>{locale === "ja" ? "3Dギャラリーを見る" : "Browse the 3D gallery"}</Link>
      <a href="#suggest">{locale === "ja" ? "機器を提案する" : "Suggest a device"}</a>
    </div>
    <DeviceDirectory locale={locale} devices={devices} /><DeviceSuggestion locale={locale} />
  </Shell>;
}

export function DeviceDetail({ id, locale }: { id: string; locale: Locale }) {
  const reference = getReference(id, locale);
  const { device } = reference;
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  const board = boardPath(id);
  const maker = makerProjects.find(item => item.deviceId === id);
  const uses = usesForDevice(id, locale);
  const setup = duplicatesBuildPage(id);
  return <Shell locale={locale}>
    <DeviceJsonLd reference={reference} />
    <Link href={base + "/devices"}>{titles[locale]}</Link>
    <header className={styles.deviceHero}>
      <div>
        <DeviceFacts reference={reference} />
        <h1 className={styles.title}>{device.name}</h1>
        <WaveshareModelCheck deviceId={id} locale={locale} surface="board" />
        <div className={styles.checklist} data-checklist-kind={setup ? "setup" : "research"}>
          <p>{setup
            ? (ja ? "必要な部品と設定の手順を保存できます。ログイン不要です。" : "Save the parts list and check off setup steps as you go. No account needed.")
            : (ja ? "型番を確認し、標準機能で試したことを記録できます。ログイン不要です。" : "Check the exact model and record what works with its original software. No account needed.")}</p>
          <div>
            <StartBuildButton className={styles.button} locale={locale} deviceId={id} source="device_page"
              projectName={device.name} label={ja ? "チェックリストを保存" : "Save checklist"} busyLabel={ja ? "保存中…" : undefined} />
            <Link href={base + "/build/" + id} data-plan-preview="device">{ja ? "製作計画・部品表" : "Build plan & parts"} →</Link>
          </div>
        </div>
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
    <MakeThis deviceIds={[id]} locale={locale} surface="device_page" />
    <DeviceUses uses={uses} locale={locale} />
    <DeviceBuilds id={id} locale={locale} />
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
