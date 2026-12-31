import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import Link from "next/link";
import { pageMetadata } from "@/lib/page-metadata";
import { jsonForScript, SEO_SITE_URL as origin } from "@/lib/seo-schema";
import { guide, files, film, pdf, device, metadataCopy, published, updated } from "@/lib/kitchen-calendar";
import { Sample, DownloadKit, CopyBrief } from "./Sample";
import { instructions, sourcesFor } from "./instructions";
import { Film, Assembly } from "./Media";
import s from "./calendar.module.css";

type Locale = "en" | "ja";
const path = (locale: Locale) => (locale === "ja" ? "/ja" : "") + guide;
export function calendarMetadata(locale: Locale) {
  const { title, description, alt } = metadataCopy[locale];
  const meta = pageMetadata(title, description, path(locale), {
    url: files + "/share.jpg", width: 1200, height: 630, type: "image/jpeg", alt,
  });
  return {
    ...meta,
    openGraph: { ...meta.openGraph, videos: [{ url: origin + film.href, type: "video/mp4", ...film.resolution }] },
    robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" as const, "max-video-preview": -1 } },
  };
}

const transcript = "Can this old iPad show our family calendar? Turn it over. Hackshop matches the number on the back to an iPad mini four. Give your AI the brief from Hackshop. It turns it into a step-by-step plan. Back up your iPad. A reset is optional. Keep iPadOS. Your Mac reads the family calendar. The iPad displays it in Safari. And the stand? Print the drawing at actual size. Check the slot. Then print two feet. Slide the iPad in, and plug it in. Hey, soccer practice moved to five. Change it once. Now everyone can see it. What will you build? Hackshop.dev";
const setup = [
  "python3 -m venv .venv",
  "source .venv/bin/activate",
  "python3 -m pip install -r requirements.txt",
];

export function CalendarGuide({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const t = (en: string, jp: string) => ja ? jp : en;
  const prefix = ja ? "/ja" : "";
  const copy = metadataCopy[locale];
  const url = origin + path(locale);
  const { steps, questions } = instructions(ja);
  const title = t("Kitchen Calendar", "キッチンカレンダー");
  const commands = [...setup, "python3 display.py --lan 192.168.1.8 --lang " + locale].join("\n");
  const brief = files + (ja ? "/Build-brief.ja.md" : "/Build-brief.md");
  const prompt = t(
    "Help me use an old iPad mini 4 as a kitchen calendar. Confirm the model number first. Use the Hackshop display kit and start offline with fictional events. Show how to change practice from 4:30 to 5 PM before connecting a calendar. Keep the feed and display links private. Do not ask me to paste them. Skip printing if I have a stand.",
    "古いiPad mini 4を家族の予定表にしたいです。最初に背面の型番を確認して、Hackshopのキットを使い、架空の練習予定を16時半から17時に変えるところまでオフラインで案内してください。カレンダーの非公開URLや閲覧用URLを私に貼らせないでください。手持ちのスタンドがあれば印刷は不要です。",
  ) + "\n" + origin + brief;
  const parts = [
    t("Uncased iPad mini 4", "ケースなしのiPad mini 4"),
    t("Lightning cable and power adapter", "Lightningケーブルと電源アダプタ"),
    t("Mac with Python 3.11+", "Python 3.11以降を入れたMac"),
    t("Trusted home Wi-Fi", "自宅のWi-Fi"),
    t("One Google calendar", "Google カレンダー1つ"),
    t("Optional 3D printer or print service for the stand", "スタンドを作る場合のみ、3Dプリンターまたは出力サービス"),
  ];
  const connection = t("At the hidden Terminal prompt, paste the secret iCal address and press Return. Terminal prints a separate display link for the iPad. Leave the Mac awake and Terminal open. Press Control-C to stop the helper.",
    "ターミナルの非表示入力欄にだけiCalの非公開URLを貼り付けてReturnを押します。表示される別の閲覧用URLをiPadで使います。ターミナルを開いたままMacのスリープを防ぎます。停止するときはControl-Cを押します。");
  const printing = t("Print two copies of Kitchen-foot-print-twice.stl. Import in millimeters at 100%, with the broad side flat on the bed. Each foot should measure 91 × 55.76 × 23 mm. For a 0.4 mm nozzle, start with 0.2 mm layers, four walls and 25% infill. Check the slicer preview and filament guidelines.",
    "Kitchen-foot-print-twice.stlを2個出力します。単位はmm、倍率は100%で、広い面を下にします。1個の寸法は91 × 55.76 × 23 mmです。0.4 mmノズルなら積層ピッチ0.2 mm、外周4層、充填率25%を目安に、スライサーと材料の指定を確認します。");
  const breadcrumb = [
    ["Hackshop", origin + (prefix || "/")],
    [t("Displays", "ディスプレイ"), origin + prefix + "/displays"],
    [title, url],
  ];
  const graph = [
    {
      "@type": "BreadcrumbList", itemListElement: breadcrumb.map(([name, item], i) =>
        ({ "@type": "ListItem", position: i + 1, name, item })),
    },
    {
      "@type": "VideoObject", "@id": url + "#film", name: copy.video, description: copy.summary,
      thumbnailUrl: origin + film.poster_href, contentUrl: origin + film.href,
      uploadDate: published + "T00:00:00-06:00", duration: "PT" + film.duration_seconds + "S",
      inLanguage: "en", transcript, isFamilyFriendly: true, publisher: { "@id": origin + "/#org" },
    },
    {
      "@type": "HowTo", "@id": url + "#build", url, name: copy.title.split(" · ")[0],
      inLanguage: locale, description: copy.description, datePublished: published, dateModified: updated,
      author: { "@id": origin + "/#org" }, image: origin + film.poster_href, video: { "@id": url + "#film" },
      tool: parts.map(name => ({ "@type": "HowToTool", name })),
      step: steps.map(({ id, name, text, more }, i) => ({
        "@type": "HowToStep", position: i + 1, name, url: url + "#" + id,
        text: [text, more, id === "mac" ? commands + "\n" + connection : id === "print" ? printing : ""].join(" ").trim(),
      })),
      subjectOf: { "@type": "DigitalDocument", name: title + " · A4", url: origin + pdf, encodingFormat: "application/pdf" },
    },
    {
      "@type": "FAQPage", "@id": url + "#questions", inLanguage: locale,
      mainEntity: questions.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
    },
  ];

  return <article className={s.guide} lang={locale}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript({ "@context": "https://schema.org", "@graph": graph }) }} />
    <div className={s.hero} id="film">
      <div>
        <div className={s.meta}><Link href={prefix + "/displays"}>{breadcrumb[1][0]}</Link> / iPad mini 4</div>
        <h1>{title}</h1>
        <p>{t("Turn an old iPad mini 4 into a family calendar. A Mac reads one Google calendar and Safari shows the next three events on your kitchen counter.",
          "古いiPad mini 4を家族の予定表に。MacでGoogle カレンダーを読み込み、キッチンのiPadにSafariで直近3件の予定を表示します。")}</p>
        <div className={s.action}>
          <DownloadKit locale={locale} placement="hero" />
          <a href="#build">{t("Build it", "作り方")} ↘</a>
        </div>
        <p className={s.fine}>{t("Concept render · Not yet physically built", "CGによる完成イメージ・実機未製作")}</p>
        <p className={s.fine}>
          <Link href={prefix + "/uses/fridge-calendar"} data-attr="kitchen-calendar-project-link">
            {t("Prefer e-paper on the fridge? See the family calendar project", "冷蔵庫に電子ペーパーで貼るなら：家族のカレンダーのプロジェクト")} →
          </Link>
        </p>
      </div>
      <Film ja={ja} />
    </div>
    <nav className={s.nav} aria-label={t("On this page", "ページ内リンク")}>
      {[[ "sample", t("Try the calendar","動作サンプル") ],["build",t("Instructions","手順")],["plans",t("Print plans","図面")],
        ["assembly",t("3D model","3Dモデル")],["questions",t("Questions","よくある質問")],["research",t("Research","資料")]]
        .map(([id, label]) => <a key={id} href={"#" + id}>{label}</a>)}
    </nav>

    <section id="sample" className={s.pair}>
      <div>
        <span className={s.meta}>{t("Sample day", "動作サンプル")}</span>
        <h2>{t("Practice moved to five.", "練習は午後5時に。")}</h2>
        <p>{t("Choose “Move practice to 5 PM”. Check that the piano lesson stays at 6:15. Try a long title and an empty calendar. All events are fictional.",
          "「練習を17時に変更」を押し、ピアノが18時15分のままか確認します。「長い予定名」と「予定なし」も試せます。すべて架空の予定です。")}</p>
        <p>{t("Only the live display needs a Mac. Try this example on a spare screen before buying or printing anything.",
          "Macが必要なのは実際の予定を表示するときです。購入や印刷の前に、手持ちの画面で試してみましょう。")}</p>
        <a href={files + (ja ? "/sample.ja.html" : "/sample.html")}>{t("Open full-screen sample", "サンプルを全画面で開く")} ↗</a>
      </div>
      <Sample locale={locale} />
    </section>

    <section className={s.start} id="build">
      <span className={s.meta}>{t("The build", "作り方")}</span>
      <h2>{t("Start with the iPad you have.", "手持ちのiPadから始める。")}</h2>
      <div className={s.brief}>
        <div>
          <blockquote>{t("“Can this old iPad show our family calendar? The model is A1538. Please make a tabletop stand.”", "「この古いiPadで家族の予定を表示できる？ 型番はA1538。卓上スタンドも作りたい。」")}</blockquote>
          <p>{t("The ", "")}<Link href={prefix + device}>{t("original iPad dashboard", "元のiPadの作例")}</Link>{t(" inspired the display. Copy the setup request or read the plan with the exact files.", "を参考に作りました。AIへの依頼文をコピーするか、ファイルの使い方を製作プランで確認できます。")}</p>
          <CopyBrief locale={locale} prompt={prompt} />
          <p><a href={brief}>{t("Read the AI build brief", "AIの製作プランを読む")} ↗</a></p>
          <details><summary>{t("See the exact Hackshop lookup", "機種の検索方法")}</summary>
            <p>{t("In a connected MCP client, run this read-only lookup. The matching resource is ", "MCPクライアントから以下の読み取り専用ツールを実行します。該当するリソースは ")}<code>hackshop://reverse-engineering/ipad-mini-4-browser-dashboard</code></p>
            <pre><code>{'find_reverse_engineering_examples({"query":"A1538"})'}</code></pre>
          </details>
        </div>
        <div>
          <h3>{t("What you’ll need", "必要なもの")}</h3>
          <ul>{parts.map(item => <li key={item}>{item}</li>)}</ul>
          <p className={s.fine}>{t("Unzip the kit and open Start Here.html. You can skip printing if you already own a sturdy tablet stand.", "キットを解凍し、Start-Here.ja.htmlを開きます。3Dモデルの操作画面と図面は英語です。安定した市販のスタンドがあれば印刷は不要です。")}</p>
        </div>
      </div>
    </section>
    {steps.map(({ id, name, text, more }, i) => <div key={id}>
      <section className={s.step} id={id}>
        <div><span className={s.number}>0{i + 1}</span><h2>{name}</h2></div>
        <div>
          <p>{text}</p><p>{more}</p>
          {id === "identify" && <details>
            <summary>{t("Optional reset and Activation Lock", "初期化とアクティベーションロック")}</summary>
            <p>{t("A reset erases local content and settings. Skip it to preserve this setup. Only reset a device you own after checking the backup and your Apple Account access. On iPadOS 15, choose Settings → General → Transfer or Reset iPad → Erase All Content and Settings. Follow Apple’s prompts and reconnect to Wi-Fi. Activation Lock can remain after erasure. Ask the previous owner to remove a linked device.",
              "初期化すると端末内のデータと設定が消えます。今の環境を残したい場合は不要です。自分の端末でバックアップとApple Accountへのアクセスを確認してから、iPadOS 15の「設定」→「一般」→「転送またはiPadをリセット」→「すべてのコンテンツと設定を消去」を選び、案内に従ってWi-Fiを再設定します。消去してもアクティベーションロックが残る場合は、前の所有者に解除を依頼してください。")}</p>
          </details>}
          {id === "mac" && <>
            <p className={s.warning}>{t("Keep both links private. Enter your calendar address only at the hidden prompt on your own Mac.",
              "2つのURLは非公開にしてください。非公開URLを入力するのは手元のMacの非表示プロンプトだけです。")}</p>
            <pre><code>{commands}</code></pre>
            <p>{connection}</p>
            <details>
              <summary>{t("Get just the three display files", "表示に必要な3ファイルだけを保存する")}</summary>
              <p>{t("Save all three in the same folder using these filenames. Double-click Calendar.html to run the offline example.",
                "次の3つをこのファイル名のまま同じフォルダに保存してください。Calendar.htmlを開くとオフラインで見本を試せます。")}</p>
              <div className={s.action}>{["Calendar.html", "display.py", "requirements.txt"].map(name =>
                <a key={name} href={files + "/" + name} download={name}>{name} ↓</a>)}</div>
            </details>
          </>}
          {id === "safari" && <a href="#questions">{t("Refresh times and shortcut troubleshooting", "更新間隔と接続のトラブル")} ↓</a>}
          {id === "print" && <>
            <p>{printing}</p>
            <div className={s.action}>
              <a href={files + "/Slot-test.stl"} download>{t("Slot test", "溝の試験片")} · STL ↓</a>
              <a href={files + "/Kitchen-foot-print-twice.stl"} download>{t("Stand foot", "スタンドの脚")} · STL ↓</a>
            </div>
          </>}
        </div>
      </section>
      {id === "safari" && <section className={s.plans} id="plans">
        <div><h2>{t("Three sheets, ready to print.", "印刷用の図面3枚。")}</h2>
          <a href={pdf}>{t("Open A4 plans", "A4図面を開く（英語）")} · PDF ↗</a>
        </div>
        <div className={s.sheets}>
          {(ja ? ["組立図", "原寸図と溝", "データの流れ"] : ["Assembly", "Fit & dimensions", "Calendar connection"]).map((label, n) =>
            <a href={pdf + "#page=" + (n + 1)} key={label}>
              <img loading="lazy" width="1272" height="900" src={files + "/plan-" + (n + 1) + ".webp"} alt={label} />
              <span>KC–0{n + 1}</span> {label}
            </a>)}
        </div>
      </section>}
      {id === "print" && <section id="assembly" className={s.pair}>
        <div>
          <span className={s.meta}>{t("Assembly", "組み立て")}</span>
          <h2>{t("Check the fit in 3D.", "3Dで組み立てを確認。")}</h2>
          <p>{t("Drag to look behind the tablet and inspect both feet. Use the arrow keys to rotate and + or − to zoom. The feet use the print mesh. The iPad body, screen and short cable are approximations. The ZIP includes the editable Blender kitchen scene.",
            "ドラッグで背面や2本の脚を確認できます。矢印キーで回転、＋と−で拡大縮小します。脚には印刷用の形状を使い、本体、画面、ケーブルの一部は近似モデルです。ZIPに編集可能なBlenderのキッチンシーンも入っています。")}</p>
          <a href={files + "/assembly.glb"} download>{t("Download assembly", "組立モデルを保存")} · GLB ↓</a>
        </div>
        <Assembly ja={ja} />
      </section>}
    </div>)}

    <section className={s.step} id="questions">
      <h2>{t("Common questions", "よくある質問")}</h2>
      <div>{questions.map(([question, answer]) => <details key={question}>
        <summary>{question}</summary><p>{answer}</p>
      </details>)}</div>
    </section>
    <DeviceUsesLinks deviceIds={["apple-ipad-mini-4"]} locale={locale} from="/displays/kitchen-calendar" />
    <section className={s.step} id="research">
      <div><h2>{t("Sources & files", "出典とファイル")}</h2><p className={s.fine}>{t("Display updated December 31, 2026", "2026年12月31日 表示を更新")}</p></div>
      <div>
        <p>{t("Apple documents the model numbers, dimensions and iPad settings. Google documents read-only access. Hackshop designed this stand and helper for the example.", "機種、寸法、設定はApple、読み取り専用接続はGoogleの資料を参照しました。スタンドとスクリプトはHackshopがこの作例用に設計しました。")}</p>
        <ul className={s.refs}>
          {sourcesFor(ja).map(([en, jp, href]) => <li key={href}><a href={href}>{t(en,jp)} ↗</a></li>)}
          <li><Link href={prefix + "/devices/apple-ipad-mini-4"}>{t("Hackshop device record", "機種の情報")} →</Link></li>
          <li><a href={"/samples/ipad-mini-4/dashboard.html" + (ja ? "?lang=ja" : "")}>{t("Original Safari dashboard", "元のSafari作例")} →</a></li>
        </ul>
        <details><summary>{t("Film transcript and captions", "英語の書き起こしと字幕")}</summary>
          <p lang="en">{transcript}</p>
          <a href={film.href}>MP4 ↗</a>　<a href={files + "/en.vtt"} download>English ↓</a>　<a href={files + "/ja.vtt"} download>日本語 ↓</a>
        </details>
        <div className={s.action}><DownloadKit locale={locale} placement="files" /><a href={pdf}>{t("Print plans", "図面")} ↗</a></div>
      </div>
    </section>
  </article>;
}
