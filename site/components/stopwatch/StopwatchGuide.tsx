import { BoardFirstLook } from "@/components/BoardFirstLook";
import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { BuildShort } from "@/components/shorts/BuildShort";
import Link from "next/link";
import { LanguageSwitchLink } from "@/components/lang/LanguageSwitchLink";
import { SharePublic } from "@/components/SharePublic";
import { StartBuildButton } from "@/components/StartBuildButton";
import { TellMyAgent } from "@/components/TellMyAgent";
import { buildWithAgentPrompt } from "@/lib/agent-prompts";
import { pageMetadata } from "@/lib/page-metadata";
import { japaneseBoardOffer, japaneseDate, yen } from "@/lib/japanese-sellers";
import { StopwatchLink } from "./StopwatchLink";
import { StopwatchProjects } from "./StopwatchProjects";
import { StopwatchProjectsVideo } from "./StopwatchProjectsVideo";
import { StopwatchRunning } from "./StopwatchRunning";
import styles from "./stopwatch.module.css";
import { EagerImage } from "@/components/renders/EagerImage";
import { MakeThis } from "@/components/uses/MakeThis";

const deviceId = "m5stack-stopwatch";
const paths = { en: "/muse/stopwatch", ja: "/ja/muse/stopwatch" };
const image = "/renders/m5stack-stopwatch/hero.webp";
const build = "/build/m5stack-stopwatch";
const localListing = japaneseBoardOffer(deviceId)!;
const jpShop = localListing.url;
const localDate = new Intl.DateTimeFormat("en-US", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
}).format(new Date(localListing.checked));
const m5Shop = "https://shop.m5stack.com/products/m5stack-stopwatch-dev-kit-esp32-s3";
// Date of the M5Stack listing in catalog.json. The local shop has its own check.
export const STOPWATCH_PRICE_CHECKED = "2026-12-15";
const cad = "https://github.com/m5stack/M5_Hardware/tree/58c395cc375090179de89389dbd74b2b558e4f3c/Products/C152_StopWatch/Structures";

type Locale = keyof typeof paths;

export function stopwatchMetadata(locale: Locale) {
  const ja = locale === "ja";
  return pageMetadata(
    ja ? "M5Stack StopWatch C152の作例3選とMuseの始め方 | Hackshop" : "M5Stack StopWatch for Muse | Parts, controls and setup",
    ja ? "部品カウンター、Mac用トラックパッド、地球儀を実機の確認状況と配布ファイルで比較。Muse用リモコンの設定手順も日本語で紹介します。" : "Turn the M5Stack StopWatch into a pocket push-to-talk remote for Muse. Explore the 3D render, check the parts and follow the setup guide.",
    paths[locale],
    ja ? { url: "/renders/m5stack-stopwatch/projects/share-ja.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "部品カウンター、トラックパッド、地球儀を表示するC152の3Dレンダリング" } : undefined,
  );
}

export function StopwatchGuide({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const steps = ja ? [
    ["必要なものをそろえる", "StopWatch本体、パソコン、データ通信対応のUSB-Cケーブルを用意します。充電専用ケーブルでは、パソコンが本体を認識できません。"],
    ["接続と機種を確認する", "USBで接続し、書き込み先がStopWatchであることを確認します。ファームウェアの書き込みは現在のソフトウェアを置き換えます。先にビルドガイドの注意事項を確認してください。"],
    ["Museとペアリングする", "Muse用ファームウェアを書き込んだら、Museアプリの「Settings → Devices → Developer mode」で「Allow community devices」をオンにし、「Add Device」で端末を選びます。標準のWi-Fi版では、USB端子を下にして右上の青ボタンで確認します。"],
  ] : [
    ["Gather the parts", "You need the StopWatch, a computer and a USB-C data cable. A charge-only cable powers the board but won’t expose a serial port."],
    ["Check the connection", "Connect over USB and identify the StopWatch port. Read the build guide before writing firmware. Flashing replaces the software currently on the device."],
    ["Pair with Muse", "After installing the Muse firmware, turn on Allow community devices in the Muse app under Settings → Devices → Developer mode. Choose Add Device, select the gadget and confirm with the blue top-right button on the standard Wi-Fi build (USB at the bottom)."],
  ];
  return (
    <div lang={locale} className={styles.guide}>
      <div className={styles.toolbar}>
        <Link href={ja ? "/ja/muse" : "/muse"}>{ja ? "Muse対応ボード" : "Muse boards"}</Link>
        <nav aria-label={ja ? "表示言語" : "Page language"} className={styles.languages}>
          <LanguageSwitchLink href={paths.en} to="en" current={!ja}>English</LanguageSwitchLink>
          <LanguageSwitchLink href={paths.ja} to="ja" current={ja}>日本語</LanguageSwitchLink>
        </nav>
      </div>
      <section className={styles.hero}>
        <figure className={styles.figure}>
          <EagerImage src={image} srcSet={`/renders/m5stack-stopwatch/poster.webp 680w, ${image} 1440w`}
            sizes="(max-width: 760px) 100vw, (max-width: 1152px) 50vw, 560px"
            width={1440} height={1080} fetchPriority="high"
            alt={ja ? "丸い黒い筐体とカラーの側面ボタンを斜めから見たStopWatchの3Dレンダリング" : "Three-quarter Blender rendering of the round graphite StopWatch with colored side buttons"} />
          <figcaption>{ja ? "Blenderによる3Dレンダリング。画面はイメージです。" : "Blender render with an illustrative display."} <a href={cad}>{ja ? "公式CAD" : "Source CAD"}</a> · <a href={ja ? "https://docs.m5stack.com/ja/core/StopWatch" : "https://docs.m5stack.com/en/core/StopWatch"}>{ja ? "製品写真" : "Product photos"}</a> · <a href={(ja ? "/ja" : "") + "/gallery#view=m5stack-stopwatch"}>{ja ? "ギャラリーで見る" : "Inspect in the gallery"}</a></figcaption>
        </figure>
        <div className={styles.intro}>
          <p className={styles.model}>M5Stack · C152</p>
          <h1><span className={styles.sr}>M5Stack </span>StopWatch</h1>
          <h2>{ja ? "Museを、手のひらに。" : "A pocket remote for Muse."}</h2>
          <BoardFirstLook id={deviceId} locale={locale} />
          <div className={styles.buyBox} id="buy">
            {ja ? <>
              <p className={styles.buyPrice}>国内参考価格 {yen(localListing.priceJpy)}<small>（税込）</small></p>
              <StopwatchLink action="part_link_clicked" locale={locale} className={styles.buyPrimary} href={jpShop}>スイッチサイエンスで見る ↗</StopwatchLink>
              <p className={styles.buyNote}>{japaneseDate(localListing.checked)}時点で<strong>{localListing.inStock ? "在庫あり" : "在庫切れ"}</strong>。M5Stack公式ストア（海外発送・米ドル表示）では US$45（{japaneseDate(STOPWATCH_PRICE_CHECKED)}確認）。</p>
              <StopwatchLink action="part_link_clicked" locale={locale} className={styles.buySecondary} href={m5Shop}>M5Stack公式ストアで見る（米ドル表示・海外ショップ） ↗</StopwatchLink>
            </> : <>
              <p className={styles.buyPrice}>$45<small> board only</small></p>
              <StopwatchLink action="part_link_clicked" locale={locale} className={styles.buyPrimary} href={m5Shop}>Buy from M5Stack ↗</StopwatchLink>
              <p className={styles.buyNote}>M5Stack price and stock checked Dec 15, 2026. Cable and shipping extra. In Japan, <a href={jpShop} hrefLang="ja" data-shop-device={deviceId} data-shop-kind="board">Switch Science</a> listed this model at {yen(localListing.priceJpy)} ({localListing.inStock ? "in stock" : "sold out"} on {localDate}).</p>
            </>}
          </div>
          <p>{ja ? "標準のWi-Fi版では右上の青ボタンを押して話し、丸い画面でMuseの返事を読めます。通話版やBLE版では左上の黄ボタンで話します。" : "Hold blue at the top right to talk on the standard Wi-Fi build, or yellow at the top left on live-call and BLE builds. Read Muse’s reply on the round touchscreen."}</p>
          <div className={styles.actions}>
            <StartBuildButton deviceId={deviceId} source={ja ? "board_page_ja" : "board_page"} label={ja ? "この製作を始める" : "Start this build"} busyLabel={ja ? "作成中…" : undefined} className={styles.primary} />
            <StopwatchLink action="board_quickstart_opened" locale={locale} href="#quickstart" className={styles.secondary}>{ja ? "必要なものと手順を見る ↓" : "See the parts and setup steps ↓"}</StopwatchLink>
            {ja && <a href="#projects" className={styles.secondary}>作れるものを比較する ↓</a>}
          </div>
          <p className={styles.startNote}>{ja ? "始めると、部品リストと手順のチェックリストが開きます。無料、登録は不要です。" : "Starting opens a parts list and a step-by-step checklist. Free, no account needed."}</p>
        </div>
      </section>
      <MakeThis deviceIds={[deviceId]} locale={locale} surface="board_page" boardName="StopWatch" />
      <DeviceUsesLinks deviceIds={[deviceId]} locale={locale} />
      <BuildShort path="/muse/stopwatch" locale={locale} />
      {ja && <>
        <BuildShort path="/reverse-engineering/m5stack-stopwatch-bench-counter" locale={locale} />
        <StopwatchProjects />
        <StopwatchProjectsVideo />
      </>}
      <StopwatchRunning locale={locale} />
      <dl className={styles.specs}>
        {[[ja ? "タッチディスプレイ" : "Touch display", "1.75″ AMOLED"], [ja ? "解像度" : "Resolution", "466 × 466"], [ja ? "プロセッサー" : "Processor", "ESP32-S3"], [ja ? "内蔵バッテリー" : "Battery", "450 mAh"]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <section id="quickstart" className={styles.quickstart}>
        <h2>{ja ? "Museを使い始める" : "Set up your StopWatch"}</h2>
        <ol className={styles.steps}>{steps.map(([title, copy]) => <li key={title}><h3>{title}</h3><p>{copy}</p></li>)}</ol>
        <div className={styles.resources}>
          <a href="#email-checklist">{ja ? "パソコンで続ける：チェックリストをメールで受け取る" : "Continue on your computer: email me the checklist"}</a>
          <Link href={ja ? "/ja/devices/m5stack-stopwatch#reviews" : "/devices/m5stack-stopwatch#reviews"}>{ja ? "ユーザーの評価" : "Owner reviews"}</Link>
          <Link href={ja ? "/ja/store" : "/store#stopwatch"}>{ja ? "部品を探す" : "Compare prices"}</Link>
          <StopwatchLink action="build_guide_opened" locale={locale} href={ja ? `/ja${build}` : build}>{ja ? "ビルド手順を確認する" : "Open the full build & flash guide"} →</StopwatchLink>
          <SharePublic path={ja ? "/ja/muse/stopwatch" : "/muse/stopwatch"} label={ja ? "このガイドを共有" : "Share this guide"} />
          <TellMyAgent locale={locale} prompt={ja ? "M5Stack StopWatchをMuse用にセットアップしたいです。https://www.hackshop.dev/build/m5stack-stopwatch/build.md を読み、必要な部品と注意事項を日本語で説明してください。書き込む前に機種と接続先を一緒に確認してください。" : buildWithAgentPrompt({name:"M5Stack StopWatch",deviceId})} surface={ja ? "board_page_ja" : "board_page"} label={ja ? "AIに渡す指示をコピー" : "Copy instructions for my agent"} />
        </div>
        <p>
          <Link href={ja ? "/ja/reverse-engineering/m5stack-stopwatch-bench-counter" : "/reverse-engineering/m5stack-stopwatch-bench-counter"}>
            {ja ? "StopWatchで作る部品カウンター：配布スケッチと5秒のデモ" : "Build a two-button parts counter with the C152 sketch and 5-second demo →"}
          </Link>
        </p>
        <p className={styles.credit}>
          {ja ? "このボードを紹介してくださった下倉バイオさんの" : "The post that introduced this board to Japanese readers came from Shimokura Bio. "}
          <a href="https://x.com/shimokura_vio/status/2130897411883294847">{ja ? "Xの投稿を読む" : "Read the original post"}</a>{ja ? "。" : "."}
        </p>
      </section>
    </div>
  );
}
