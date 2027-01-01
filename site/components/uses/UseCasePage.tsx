import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { BuildShort } from "@/components/shorts/BuildShort";
import Link from "next/link";
import { StartBuildButton } from "@/components/StartBuildButton";
import { StartHere } from "@/components/StartHere";
import { replyFor } from "@/lib/use-cases/replies";
import { useBuildForProject, useEditorial } from "@/lib/uses/build";
import { japaneseDate, japaneseSellersFor, yen } from "@/lib/japanese-sellers";
import { jsonForScript } from "@/lib/seo-schema";
import {
  BODY_PATHS,
  DIFFICULTY_TEXT,
  USES_INDEX,
  creditField,
  creditsFor,
  hardwareFor,
  useCaseHardware,
  hoursLabel,
  localHref,
  relatedUses,
  useCampaign,
  useCasePriceLabel,
  useCaseJsonLd,
  usePath,
  type CommunityCredit,
  type UseCase,
  type UsesLocale,
} from "@/lib/uses";
import { ShareRow, TrackedLink } from "./UsesParts";
import { UsesTracking } from "./UsesTracking";
import styles from "./uses.module.css";

const formatDate = (iso: string, locale: UsesLocale) =>
  locale === "ja"
    ? iso.replace(/^(\d{4})-(\d{2})-(\d{2})$/, (_, y, m, d) => `${y}年${Number(m)}月${Number(d)}日`)
    : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

export function UseCasePage({ useCase, locale }: { useCase: UseCase; locale: UsesLocale }) {
  const ja = locale === "ja";
  const hardware = useCaseHardware(useCase, locale);
  // No timed build, no stat: an empty "Setup" figure tells the reader nothing.
  const hours = useCase.untimed ? null : hardware.hours;
  const jpSellers = japaneseSellersFor(useCase.featured);
  const credits = creditsFor(useCase);
  const related = relatedUses(useCase);
  const [primary, ...moreBuild] = useCase.build;
  // Hackshop has its own build page only when the primary link is one.
  const hackshopBuild = primary.href.startsWith("/build/") || primary.href.startsWith("/muse/");
  const task = useBuildForProject(useCase.featured, `use_page:${useCase.slug}`, locale);
  const reply = task && replyFor(useCase.slug);
  const editorial = useEditorial(useCase.slug, locale);
  const sample = useCase.slug === "morning-printer" || useCase.slug === "old-echo-muse-speaker" ? editorial : null;
  const t = (en: string, jp: string) => (ja ? jp : en);
  const firstAction = (label: string) => task ? (
    <StartBuildButton
      deviceId={task.deviceId}
      locale={locale}
      source={task.source}
      label={label}
      busyLabel={ja ? "作成中…" : undefined}
      className={styles.primary}
    />
  ) : sample ? (
    <TrackedLink href={sample.path} cta="sample" className={styles.primary}>{sample.label} →</TrackedLink>
  ) : null;
  const guideStyle = task || sample ? styles.secondary : styles.primary;

  return (
    <UsesTracking useCase={useCase.slug} locale={locale} surface="use_page" className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(useCaseJsonLd(useCase, locale)) }} />
      <div className={styles.toolbar}>
        <p className={styles.crumbs}>
          <Link href={USES_INDEX[locale]} prefetch={false}>{t("Projects", "プロジェクト")}</Link>
          <span aria-hidden="true"> / </span>
          {hardware.name}
        </p>
      </div>

      <section className={styles.hero} data-startable={Boolean(task || sample) || undefined}>
        <figure className={styles.figure}>
          <img
            src={useCase.image.src}
            srcSet={`${useCase.image.poster} ${useCase.image.posterWidth}w, ${useCase.image.src} ${useCase.image.width}w, ${useCase.image.large} 2400w`}
            sizes="(max-width: 760px) 100vw, 560px"
            width={useCase.image.width}
            height={useCase.image.height}
            alt={useCase.image.alt[locale]}
            fetchPriority="high"
          />
          <figcaption>
            {t("Concept image, not a photo of a finished build.", "イメージ画像（完成品の写真ではありません）。")}
            {useCase.image.credit ? (
              <>
                {" "}
                <a href={useCase.image.credit.href} rel="license noopener" target="_blank">
                  {useCase.image.credit.text[locale]}
                </a>
              </>
            ) : null}
          </figcaption>
        </figure>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>{hardware.name}</p>
          <h1>{useCase.title[locale]}</h1>
          <p className={styles.tagline}>{useCase.tagline[locale]}</p>
          <ul className={styles.facts} aria-label={t("At a glance", "概要")}>
            <li><span>{t("Level", "難易度")}</span>{DIFFICULTY_TEXT[useCase.difficulty.level][locale]}</li>
            {hours ? <li><span>{t("Setup", "所要時間")}</span>{hoursLabel(hours, locale)}</li> : null}
            <li><span>{t("Board", "ボード")}</span>{useCase.referenceBoard || hardware.priceUsd || jpSellers[0] || useCase.priceNote ? useCasePriceLabel(useCase, locale) : t("You already own it", "手持ちの機器")}</li>
          </ul>
          <div className={styles.actions}>
            {firstAction(t("Start this build", "この製作を始める"))}
            <TrackedLink href={localHref(primary, locale)} cta="build" className={guideStyle}>
              {primary.label[locale]} {primary.href.startsWith("http") ? "↗" : "→"}
            </TrackedLink>
            <a href="#need" className={styles.secondary}>{t("What you need ↓", "必要なもの ↓")}</a>
          </div>
          {task ? <p className={styles.startNote}>{t("Opens a parts list and a step-by-step checklist. Free, no account needed.", "部品リストと手順のチェックリストが開きます。無料、登録は不要です。")}</p> : null}
          {reply && (
            <TrackedLink cta="sample" className={styles.editorialLink} href={(ja ? "/ja" : "") + "/use-cases/muse-assistant#reply-" + reply.id}>
              {t("Preview a reply without a board", "機器なしで返事の見本を試す")}
            </TrackedLink>
          )}
        </div>
      </section>

      <div className={styles.startHere}><StartHere path={`/uses/${useCase.slug}`} locale={locale} placement="top" /></div>

      <section className={styles.section} aria-labelledby="get">
        <h2 id="get">{t("What you get", "できること")}</h2>
        <ul className={styles.getList}>
          {useCase.whatYouGet[locale].map((line) => <li key={line}>{line}</li>)}
        </ul>
      </section>

      {ja && useCase.slug === "desk-buddy" && (
        <section className={styles.section} aria-labelledby="desk-hardware">
          <h2 id="desk-hardware">Museで使うなら、CoreS3とスタックチャンのどちら？</h2>
          <p>画面に顔を表示して話しかけるなら、CoreS3単体で始められます。首を振ったりうなずいたりする動きもほしい場合は、CoreS3とサーボ付きの本体がセットになったM5Stack Stack-Chan（K151）を選びます。上の部品と価格はCoreS3用です。</p>
          <ul className={styles.getList}>
            <li><Link href="/ja/resources/stackchan-muse">スタックチャンにMuseを入れる手順を読む</Link></li>
            <li><TrackedLink href="/ja/muse/stackchan" cta="alternative">スタックチャンの仕様と購入先を見る</TrackedLink></li>
            <li><TrackedLink href="/ja/build/m5stack-stackchan" cta="build">K151用の部品表と製作手順を見る</TrackedLink></li>
            <li><TrackedLink href="https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/m5stack-stackchan.md" cta="source">Muse Gadget SDKの機種別ガイド（英語）</TrackedLink></li>
          </ul>
        </section>
      )}

      {ja && useCase.slug === "ai-charm" && (
        <section className={styles.section} aria-labelledby="charm-difference">
          <h2 id="charm-difference">Muse Charmとの違いは？</h2>
          <p>Metaの純正品「Muse Charm」は専用端末です。ここで作るのは、Waveshare 1.75CにMuse Gadget SDKを入れて使うコミュニティデバイスです。画面で返事を読むところから始められます。持ち歩くなら、電池と取り付け方法も先に決めておきましょう。</p>
          <h3>型番の末尾に「C」はありますか？</h3>
          <p>箱や注文履歴の型番を確認してください。Muse Gadget SDKの対応表では、1.75Cと1.75は別の機種です。</p>
          <ul className={styles.getList}>
            <li><Link href="/ja/resources/muse-charm-jisaku">書き込みから日本語表示までの手順を読む</Link></li>
            <li><TrackedLink href="/ja/build/waveshare-esp32-s3-touch-amoled-1-75c" cta="build">1.75Cの部品と手順を見る</TrackedLink></li>
            <li><TrackedLink href="/ja/build/waveshare-esp32-s3-touch-amoled-1-75" cta="alternative">末尾にCがない1.75の手順を見る</TrackedLink></li>
            <li><TrackedLink href="https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md" cta="source">Muse Gadget SDKの機種一覧（英語）</TrackedLink></li>
            <li><Link href="/ja/resources/muse-gadgets-hajimekata">アプリの設定とペアリング手順を読む</Link></li>
            <li><Link href="/ja/resources/muse-battery-shouhi">Muse Charmと自作ボードの電池の違いを確認する</Link></li>
          </ul>
        </section>
      )}

      <BuildShort path={`/uses/${useCase.slug}`} locale={locale} />

      <section className={styles.section} aria-labelledby="how">
        <h2 id="how">{t("How it works", "しくみ")}</h2>
        <ol className={styles.steps}>
          {useCase.howItWorks[locale].map((line) => <li key={line}><p>{line}</p></li>)}
        </ol>
        <p className={styles.ai}><strong>{t("The AI: ", "AI：")}</strong>{useCase.ai[locale]}</p>
      </section>

      {useCase.safety ? (
        <aside className={styles.safety} aria-labelledby="safety">
          <h2 id="safety">{t("Firmware safety", "ファームウェアを書き換える前に")}</h2>
          <p>{useCase.safety.text[locale]}</p>
          <ul>
            {useCase.safety.links.map((link) => (
              <li key={link.href}><TrackedLink href={localHref(link, locale)} cta="safety">{link.label[locale]} →</TrackedLink></li>
            ))}
          </ul>
        </aside>
      ) : null}

      <section className={styles.section} id="need" aria-labelledby="need-heading">
        <h2 id="need-heading">{t("What you need", "必要なもの")}</h2>
        <div className={styles.needGrid}>
          <div className={styles.boardCard}>
            <p className={styles.cardLabel}>{t("The board", "ボード")}</p>
            <h3>{hardware.name}</h3>
            {!useCase.referenceBoard && <BoardPrice useCase={useCase} locale={locale} />}
            <p className={styles.level}>
              <strong>{DIFFICULTY_TEXT[useCase.difficulty.level][locale]}{ja ? "：" : "."}</strong>{ja ? "" : " "}{useCase.difficulty.note[locale]}
            </p>
          </div>
          <div>
            <h3>{t("Also need", "ほかに必要なもの")}</h3>
            <ul className={styles.plainList}>
              {useCase.extras[locale].map((line) => <li key={line}>{line}</li>)}
            </ul>
            {useCase.caveats ? (
              <>
                <h3>{t("Good to know", "知っておきたいこと")}</h3>
                <ul className={styles.plainList}>
                  {useCase.caveats[locale].map((line) => <li key={line}>{line}</li>)}
                </ul>
              </>
            ) : null}
          </div>
        </div>
        {useCase.alternatives.length > 0 ? (
          <>
            <h3>{t("Compare other models", "ほかの機種との違い")}</h3>
            <ul className={styles.alternatives}>
              {useCase.alternatives.map((alt) => (
                <li key={alt.device} id={`compare-${alt.device}`}>
                  <TrackedLink href={localHref(alt, locale)} cta="alternative">{hardwareFor(alt.device, locale).name}</TrackedLink>
                  {alt.fit === "comparison" && <strong>{t("Comparison only", "比較用")}</strong>}
                  {alt.fit === "prototype" && <strong>{t("Concept · untested on hardware", "試作案・実機未検証")}</strong>}
                  <span>{alt.note[locale]}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <DeviceUsesLinks deviceIds={[
          ...(useCase.referenceBoard ? [] : [useCase.featured]),
          ...useCase.alternatives.filter(alt => alt.fit !== "comparison").map(alt => alt.device),
        ]} locale={locale} />
      </section>

      <section className={styles.buildBand} aria-labelledby="build">
        <h2 id="build">{t("Build it", "作ってみる")}</h2>
        {task && <>
          <h3>{t("After setup", "設定後の動作確認")} · {task.step.title}</h3>
          <p>{task.step.body_md}</p>
        </>}
        <p>
          {useCase.slug === "old-echo-muse-speaker" ? t(
            "Try playing a sound over Bluetooth first. Your phone runs the app. If you only need a speaker, you can stop there and keep the Echo software as it is.",
            "まずBluetoothでスマホの音を流してみましょう。アプリはスマホで動きます。スピーカーとして使うだけなら、Echoのソフトを書き換える必要はありません。",
          ) : useCase.slug === "morning-printer" ? t(
            "The Pi guide covers Muse setup. You’ll need to write and test a separate script for your printer. First, print a sample and check the paper width, text and times.",
            "Piの手順はMuseの設定までです。自動印刷には、プリンターに合わせたスクリプトの作成と検証が必要です。まずサンプルで用紙幅、文字、時刻を確認しましょう。",
          ) : hackshopBuild
            ? t("Hackshop's pages for this board have the parts list, the flash steps and the checks.", "このボードのページに、部品リスト、書き込み手順、確認項目があります。")
            : t("Start from the firmware's own instructions. Hackshop's pages add the board's specs and what to check first.", "まずはファームウェア側の手順から。Hackshopのページには、ボードの仕様と最初に確認することをまとめています。")}
        </p>
        <div className={styles.actions}>
          {firstAction(t("Save this checklist", "この手順を保存する"))}
          <TrackedLink href={localHref(primary, locale)} cta="build" className={guideStyle}>
            {primary.label[locale]} {primary.href.startsWith("http") ? "↗" : "→"}
          </TrackedLink>
          {moreBuild.map((link) => (
            <TrackedLink key={link.href} href={localHref(link, locale)} cta="build" className={styles.secondary}>
              {link.label[locale]} {link.href.startsWith("http") ? "↗" : "→"}
            </TrackedLink>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="community">
        <h2 id="community">{t("Made by the community", "コミュニティの作例")}</h2>
        <p className={styles.note}>
          {t(
            "Built and posted by other makers, not by Hackshop. We link to their original posts and don't copy their photos or videos.",
            "ほかのメイカーが作って公開したもので、Hackshopの作品ではありません。写真や動画は転載せず、元の投稿にリンクしています。",
          )}
        </p>
        {credits.length === 0 ? (
          <p className={styles.note}>
            {t(
              "No community build for this board has been published yet. Hackshop will credit the first ones here when we find them.",
              "このボードのコミュニティの作例は、まだ公開されていません。見つかり次第、ここで紹介します。",
            )}
          </p>
        ) : null}
        <ul className={styles.credits}>
          {credits.map((credit) => (
            <li key={credit.id} className={styles.credit}>
              <p className={styles.byline}>
                <span>{credit.author}</span>
                <time dateTime={credit.date}>{formatDate(credit.date, locale)}</time>
              </p>
              <p>{credit.what[locale]}</p>
              <p className={styles.creditMeta}>
                <CreditField credit={credit} field="device" locale={locale} /> · <CreditField credit={credit} field="ai" locale={locale} />
              </p>
              <p className={styles.creditLinks}>
                <TrackedLink href={credit.url} cta="community">
                  {/^https:\/\/github\.com\//.test(credit.url) ? t("Project on GitHub ↗", "GitHubのプロジェクト ↗") : t("Original post ↗", "元の投稿 ↗")}
                </TrackedLink>
                {credit.code ? <TrackedLink href={credit.code} cta="community">{t("Code they link to ↗", "公開コード ↗")}</TrackedLink> : null}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="related">
        <h2 id="related">{t("More ways to put your AI on something", "ほかの使い方")}</h2>
        {editorial && !sample && (
          <TrackedLink href={editorial.path} cta="editorial" className={styles.editorialLink}>{editorial.label} →</TrackedLink>
        )}
        <ul className={styles.related}>
          {related.map((other) => (
            <li key={other.slug}>
              <TrackedLink href={usePath(other.slug, locale)} cta="related" target={other.slug} className={styles.relatedCard}>
                <img src={other.image.poster} alt="" width={other.image.posterWidth} height={Math.round(other.image.posterWidth * 0.75)} loading="lazy" />
                <span className={styles.relatedTitle}>{other.title[locale]}</span>
                <span className={styles.relatedBoard}>{useCaseHardware(other, locale).name}</span>
              </TrackedLink>
            </li>
          ))}
        </ul>
        <p className={styles.bodyLink}>
          <TrackedLink href={BODY_PATHS[locale]} cta="body">
            {t("What each part lets your AI do: eyes, ears, voice and more →", "部品ごとに、AIができるようになることを見る →")}
          </TrackedLink>
        </p>
      </section>

      <ShareRow path={usePath(useCase.slug, locale)} text={useCase.title[locale]} campaign={useCampaign(useCase.slug)} locale={locale} />
    </UsesTracking>
  );
}

function BoardPrice({ useCase, locale }: { useCase: UseCase; locale: UsesLocale }) {
  const hardware = useCaseHardware(useCase, locale);
  const ja = locale === "ja";
  // Japanese shops come from japanese-sellers.ts, the one list the /ja/muse pages use too.
  const sellers = japaneseSellersFor(useCase.featured);
  const usd = hardware.priceUsd && hardware.buyUrl ? (
    <p className={styles.price}>
      <TrackedLink href={hardware.buyUrl} cta="buy" deviceId={useCase.featured}>
        {ja ? `${hardware.seller}で見る ↗` : `View at ${hardware.seller} ↗`}
      </TrackedLink>
      <span>
        {ja
          ? `${hardware.priceUsd}（${useCase.buy ? "米ドル" : "米ドル表示のカタログ価格"}。${formatDate(hardware.checked!, "ja")}確認）`
          : `${hardware.priceUsd}${useCase.buy ? "" : " catalog price"}, checked ${formatDate(hardware.checked!, "en")}. Cable and shipping extra.`}
        {hardware.stock ? (
          <>
            {" "}
            <strong>
              {ja
                ? `${hardware.stock.endOfLife ? "生産終了・在庫切れ" : "在庫切れ"}（${formatDate(hardware.stock.checked, "ja")}確認）`
                : `${hardware.stock.endOfLife ? "End of life and out of stock" : "Out of stock"} when checked ${formatDate(hardware.stock.checked, "en")}.`}
            </strong>
          </>
        ) : null}
      </span>
    </p>
  ) : null;
  if (ja && sellers.length > 0) {
    return (
      <>
        {sellers.map((seller) => (
          <p className={styles.price} key={seller.url}>
            {seller.alternative && <strong>別仕様 </strong>}
            <TrackedLink href={seller.url} cta="buy" deviceId={useCase.featured}>{`${seller.seller}で見る：${seller.product} ↗`}</TrackedLink>
            <span>{`${yen(seller.priceJpy)}（税込）・${seller.inStock ? "在庫あり" : "在庫切れ"}（${japaneseDate(seller.checked)}確認）。最新の価格と在庫は販売店でご確認ください。`}</span>
          </p>
        ))}
        {usd ? <div className={styles.secondaryPrice}><p className={styles.cardLabel}>海外の公式ストア</p>{usd}</div> : null}
      </>
    );
  }
  if (usd) {
    return (
      <>
        {usd}
        {ja ? <p className={styles.small}>国内の販売店は、Hackshopではまだ確認していません。</p> : null}
      </>
    );
  }
  if (useCase.priceNote) {
    return (
      <p className={styles.price}>
        {hardware.buyUrl ? (
          <TrackedLink href={hardware.buyUrl} cta="buy" deviceId={useCase.featured}>
            {ja ? `${hardware.seller}で見る ↗` : `View at ${hardware.seller} ↗`}
          </TrackedLink>
        ) : null}
        <span>{useCase.priceNote.long[locale]}</span>
      </p>
    );
  }
  return (
    <p className={styles.price}>
      <span>{ja ? "販売店と価格はHackshopでは確認していません。手元の機器を使う前提です。" : "Hackshop has no checked seller or price for it. This is for a device you already own."}</span>
    </p>
  );
}

function CreditField({ credit, field, locale }: { credit: CommunityCredit; field: "device" | "ai"; locale: UsesLocale }) {
  const { text, lang } = creditField(credit, field, locale);
  return <span lang={lang}>{text}</span>;
}
