import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import Link from "next/link";
import { pageMetadata } from "@/lib/page-metadata";
import { jsonForScript, SEO_SITE_URL as origin } from "@/lib/seo-schema";
import { guide, config, device, evidence, evidenceJa, metadataCopy, price, published, readme, render, repo } from "@/lib/sticky-calendar";
import { brief, commands, instructions, sources } from "./instructions";
import { BuildShort } from "../shorts/BuildShort";
import s from "../kitchen-calendar/calendar.module.css";
import own from "./sticky.module.css";

type Locale = "en" | "ja";
const path = (locale: Locale) => (locale === "ja" ? "/ja" : "") + guide;

export function stickyMetadata(locale: Locale) {
  const { title, description, alt } = metadataCopy[locale];
  const meta = pageMetadata(title, description, path(locale), {
    url: render.href, width: render.width, height: render.height, type: "image/png", alt,
  });
  return { ...meta, robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" as const } } };
}

export function StickyGuide({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const t = (en: string, jp: string) => ja ? jp : en;
  const prefix = ja ? "/ja" : "";
  const copy = metadataCopy[locale];
  const url = origin + path(locale);
  const { steps, questions } = instructions(ja);
  const title = t("Sticky Calendar", "Sticky Calendar");
  const dollars = "$" + price.usd.toFixed(2);
  const parts = [
    t(`Seeed reTerminal Sticky, ${dollars} (price checked ${price.checked})`, `Seeed reTerminal Sticky、${dollars}（${price.checked}時点）`),
    t("microSD card, FAT32, if yours doesn't already have one", "microSDカード（FAT32、本体に入っていない場合）"),
    t("USB-C data cable and a microSD card reader", "USB-Cのデータ通信対応ケーブルとmicroSDカードリーダー"),
    t("A Mac, Windows or Linux computer with Python 3", "Python 3が使えるMac、Windows、Linuxのパソコン"),
    t("2.4 GHz Wi-Fi", "2.4 GHzのWi-Fi"),
    t("A calendar with a secret iCal address", "iCalの非公開URLを出せるカレンダー"),
    t("Claude Code (optional: the README works by hand too)", "Claude Code（READMEを見て手作業でも可）"),
  ];
  const evidenceLine = t(evidence, evidenceJa);
  const breadcrumb = [
    ["Hackshop", origin + (prefix || "/")],
    [t("Displays", "ディスプレイ"), origin + prefix + "/displays"],
    [title, url],
  ];
  const stepCode: Record<string, string> = {
    backup: commands.sd + "\n\n" + commands.sdLinux + "\n\n" + commands.sdWindows + "\n\n" + commands.port + "\n\n" + commands.flash,
    config: commands.config,
    flash: commands.build,
    restore: commands.restore,
  };
  const graph = [
    {
      "@type": "BreadcrumbList", itemListElement: breadcrumb.map(([name, item], i) =>
        ({ "@type": "ListItem", position: i + 1, name, item })),
    },
    {
      "@type": "HowTo", "@id": url + "#build", url, name: copy.title.split(" · ")[0],
      inLanguage: locale, description: copy.description, datePublished: published, dateModified: published,
      author: { "@id": origin + "/#org" }, image: origin + render.href,
      estimatedCost: { "@type": "MonetaryAmount", currency: "USD", value: price.usd },
      tool: parts.map(name => ({ "@type": "HowToTool", name })),
      step: steps.map(({ id, name, text, more }, i) => ({
        "@type": "HowToStep", position: i + 1, name, url: url + "#" + id,
        text: [text, more, stepCode[id] ?? ""].join(" ").trim(),
      })),
    },
    {
      "@type": "SoftwareSourceCode", "@id": url + "#firmware", name: "Sticky Calendar firmware",
      codeRepository: repo, programmingLanguage: "C++", license: "https://opensource.org/license/mit",
      runtimePlatform: "ESP32-S3 (Arduino, PlatformIO)", author: { "@id": origin + "/#org" },
    },
    {
      "@type": "FAQPage", "@id": url + "#questions", inLanguage: locale,
      mainEntity: questions.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
    },
  ];

  return <article className={s.guide} lang={locale}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript({ "@context": "https://schema.org", "@graph": graph }) }} />
    <div className={s.hero}>
      <div>
        <div className={s.meta}><Link href={prefix + "/displays"}>{breadcrumb[1][0]}</Link> / reTerminal Sticky</div>
        <h1>{title}</h1>
        <p>{t(`A family calendar on the ${dollars} Seeed reTerminal Sticky. Open firmware reads your private calendar links and shows today and the next few days on its 3.97-inch e-paper screen.`,
          `${dollars}のSeeed reTerminal Stickyを家族カレンダーに。オープンなファームウェアが非公開のカレンダーURLを読み込み、3.97インチの電子ペーパーに今日と数日先の予定を表示します。`)}</p>
        <div className={s.action}>
          <a className={s.primary} href="#build">{t("Build it", "作り方")} ↘</a>
          <a href={repo}>{t("Firmware on GitHub", "GitHubのファームウェア")} ↗</a>
        </div>
        <p className={own.evidence}><strong>{t("Evidence", "検証状況")}:</strong> {evidenceLine}</p>
      </div>
      <figure className={own.render}>
        <img src={render.href} width={render.width} height={render.height} alt={copy.alt} />
        <figcaption>{t("Host render: the firmware's own layout code run on a computer with invented events. Not a photo of a Sticky.",
          "PC上の描画：ファームウェアのレイアウト処理を架空の予定で実行したもの。Stickyの実機写真ではありません。")}</figcaption>
      </figure>
    </div>
    <nav className={s.nav} aria-label={t("On this page", "ページ内リンク")}>
      {[["build", t("What you need", "必要なもの")], ["backup", t("Back up first", "バックアップ")], ["panel", t("Screen check", "画面の確認")],
        ["calendar", t("Privacy", "プライバシー")], ["restore", t("Restore", "元に戻す")], ["questions", t("Questions", "よくある質問")], ["research", t("Sources", "資料")]]
        .map(([id, label]) => <a key={id} href={"#" + id}>{label}</a>)}
    </nav>

    <section className={s.start} id="build">
      <span className={s.meta}>{t("The build", "作り方")}</span>
      <h2>{t("A Sticky, a computer and your calendar link.", "Sticky、パソコン、カレンダーのURL。")}</h2>
      <div className={s.brief}>
        <div>
          <p>{t("Paste this into Claude Code. It clones the firmware, runs the tests, walks you through the backup and helps with the settings, while you keep the secret calendar address and the flash command in your own hands.",
            "これをClaude Codeに貼り付けます。ファームウェアの取得、テスト、バックアップの案内、設定の作成を手伝います。カレンダーの非公開URLと書き込みのコマンドは自分で扱います。")}</p>
          <pre className={own.prompt}><code>{brief(ja)}</code></pre>
          <p><a href={readme}>{t("Read the firmware README", "ファームウェアのREADMEを読む（英語）")} ↗</a></p>
        </div>
        <div>
          <h3>{t("What you'll need", "必要なもの")}</h3>
          <ul>{parts.map(item => <li key={item}>{item}</li>)}</ul>
          <p className={s.fine}><a href={price.href}>{t("Seeed product page", "Seeedの製品ページ")} ↗</a>{t(". Prices change; check before you buy.", "。価格は変わることがあるため、購入前に確認してください。")}</p>
        </div>
      </div>
    </section>

    <BuildShort path="/displays/sticky-calendar" locale={locale} />

    {steps.map(({ id, name, text, more }, i) => <section className={s.step} id={id} key={id}>
      <div><span className={s.number}>0{i + 1}</span><h2>{name}</h2></div>
      <div>
        <p>{text}</p>
        {id === "backup" && <><pre><code>{commands.sd}</code></pre><pre><code>{commands.sdLinux}</code></pre><pre><code>{commands.sdWindows}</code></pre><pre><code>{commands.port}</code></pre><pre><code>{commands.flash}</code></pre></>}
        <p>{more}</p>
        {id === "backup" && <p className={s.warning}>{t("Don't flash until the backup file is the full size. The restore commands are in the last step; read them now so you know the way back.",
          "バックアップのファイルサイズが正しいと確認するまで書き込まないでください。元に戻すコマンドは最後の手順にあります。先に目を通しておいてください。")} <a href="#restore">{t("Restore steps", "元に戻す手順")} ↓</a></p>}
        {id === "panel" && <p className={s.fine}>{t("Hackshop hasn't confirmed which revision current stock ships with or run either on a real unit.", "現在の在庫がどちらの画面か、また実機での動作はHackshopではまだ確認していません。")}</p>}
        {id === "calendar" && <p className={s.warning}>{t("Never paste the secret address into a chat, an AI prompt, an issue, a screenshot or a commit, and don't type it into this site. It belongs only in config.txt on the card. The firmware accepts https links only and logs just the host name. If it leaks, reset it in your calendar's settings and update the card.",
          "非公開URLはチャット、AIへの依頼文、Issue、スクリーンショット、コミットに貼らず、このサイトにも入力しないでください。置き場所はカードのconfig.txtだけです。ファームウェアはhttpsのリンクのみを受け付け、ログにはホスト名だけを出します。漏れた場合はカレンダーの設定でURLを再発行し、カードを更新してください。")}</p>}
        {id === "config" && <>
          <pre><code>{commands.config}</code></pre>
          <div className={s.action}><a href={config} download="config.txt">{t("Settings template", "設定テンプレート")} · TXT ↓</a></div>
        </>}
        {id === "flash" && <pre><code>{commands.build}</code></pre>}
        {id === "use" && <figure className={own.render}>
          <img loading="lazy" src={render.error} width={render.width} height={render.height}
            alt={t("Host render of an error screen that explains what to fix", "直すべき点を説明するエラー画面のPC上の描画")} />
          <figcaption>{t("Host render of an error screen.", "エラー画面（PC上の描画）。")}</figcaption>
        </figure>}
        {id === "restore" && <>
          <pre><code>{commands.restore}</code></pre>
          <p><a href="https://www.seeedstudio.com/sticky/playground/official-firmware/">{t("Seeed's factory firmware", "Seeedの出荷時ファームウェア")} ↗</a></p>
        </>}
      </div>
    </section>)}

    <section className={s.step} id="questions">
      <h2>{t("Common questions", "よくある質問")}</h2>
      <div>{questions.map(([question, answer]) => <details key={question}>
        <summary>{question}</summary><p>{answer}</p>
      </details>)}</div>
    </section>
    <DeviceUsesLinks deviceIds={[device]} locale={locale} from="/displays/sticky-calendar" />
    <section className={s.step} id="research">
      <div><h2>{t("Sources & files", "出典とファイル")}</h2><p className={s.fine}>{t("Reviewed December 19, 2026", "2026年12月19日確認")}</p></div>
      <div>
        <p>{t("Seeed documents the hardware, the controller change and the factory firmware. The panel sequences and pin map follow Seeed_GFX2 and Sticky CrossNext, both MIT licensed. Hackshop wrote the calendar firmware for this guide and publishes it under the MIT licence.",
          "ハードウェア、コントローラーの変更、出荷時ファームウェアはSeeedの資料を参照しました。画面の制御手順とピン配置は、いずれもMITライセンスのSeeed_GFX2とSticky CrossNextに基づきます。カレンダーのファームウェアはHackshopがこのガイド用に書き、MITライセンスで公開しています。")}</p>
        <ul className={s.refs}>
          {sources.map(([en, jp, href]) => <li key={href}><a href={href}>{t(en, jp)} ↗</a></li>)}
          <li><Link href={prefix + "/devices/" + device}>{t("Hackshop device record", "機種の情報")} →</Link></li>
          <li><Link href={prefix + "/reverse-engineering/reterminal-sticky-light-switch"}>{t("Sticky light switch (community build)", "Stickyの照明スイッチ（コミュニティ作例）")} →</Link></li>
          <li><Link href={prefix + "/uses/fridge-calendar"}>{t("Bigger fridge calendar: reTerminal E1001", "大きな冷蔵庫カレンダー：reTerminal E1001")} →</Link></li>
        </ul>
        <div className={s.action}><a className={s.primary} href={repo}>{t("Get the firmware", "ファームウェアを入手")} ↗</a><a href={config} download="config.txt">{t("Settings template", "設定テンプレート")} ↓</a></div>
        <p className={s.fine}>{t("Evidence", "検証状況")}: {evidenceLine}</p>
      </div>
    </section>
  </article>;
}
