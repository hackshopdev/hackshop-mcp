import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { guideHardware } from "@/lib/robot-guides/related";
import { guideOffers } from "@/lib/robot-guides/offers";
import { BuildShort } from "@/components/shorts/BuildShort";
import { GuideCardLink } from "./GuideCardLink";
import { PrintLibrary } from "./PrintLibrary";
import {
  copyFor,
  featured,
  guidePath,
  guideSchema,
  indexPath,
  indexTitle,
  type Guide,
  type Locale,
} from "@/lib/robot-guides";
import { jsonForScript, SEO_SITE_URL } from "@/lib/seo-schema";
import { WorkbenchBand } from "@/components/workbench/WorkbenchBand";
import { Checklist, Workshop, StudioView } from "./Workshop";
import { ContinueAssembly, OpenStudio, StepAction } from "./AssemblyProgress";
import s from "./guides.module.css";

export function GuideShelf({ locale, index = false }: { locale: Locale; index?: boolean }) {
  const ja = locale === "ja";
  return (
    <section className={s.shelf} aria-label={indexTitle[locale]}>
      {!index && (
        <div className={s.shelfHead}>
          <h2>{indexTitle[locale]}</h2>
          <a href={indexPath(locale)}>{ja ? "すべて見る" : "All build guides"} →</a>
        </div>
      )}
      <div className={s.cards}>
        {featured.map((g) => {
          const c = copyFor(g, locale);
          return (
            <GuideCardLink
              key={g.slug}
              href={guidePath(g, locale)}
              guide={g.slug}
              locale={locale}
              surface={index ? "guides_index" : "guide_shelf"}
            >
              <img
                src={g.proof.demo_video.poster_href}
                alt={c.alt}
                width="2048"
                height="1152"
                loading={index ? "eager" : "lazy"}
              />
              <div>
                <span className={s.eyebrow}>{c.subject}</span>
                <h3>
                  {c.title} <span>↗</span>
                </h3>
                <p>{c.activity}</p>
                <small>
                  {ja ? "全10工程 · 3Dモデル · 実機未検証" : "10 steps · Interactive 3D · Digital prototype"}
                </small>
              </div>
            </GuideCardLink>
          );
        })}
      </div>
    </section>
  );
}

export function Index({ locale: l }: { locale: Locale }) {
  const ja = l === "ja";
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: indexTitle[l],
    itemListElement: featured.map((g, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: SEO_SITE_URL + guidePath(g, l),
      name: copyFor(g, l).title,
    })),
  };
  return (
    <div className={s.page}>
      <div className={s.inner}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(data) }} />
        <div className={s.intro}>
          <span className={s.eyebrow}>Hackshop / {ja ? "製作ガイド" : "Workshop"}</span>
          <h1>{indexTitle[l]}</h1>
          <p>
            {ja
              ? "実際に部品を買う前に3Dで組み立て、物理シミュレーションを試せます。工具リスト、実寸図、印刷用データを各ガイドに収録しています。"
              : "Try the motion before you buy the parts. Each project includes a tools checklist, illustrated assembly steps, printable components and a physics simulation."}
          </p>
          <div className={s.buttons}>
            <a className={s.primary} href={ja ? "/ja/studio" : "/studio"}>
              {ja ? "日本語でHackshop Studioを開く" : "Open Hackshop Studio"} →
            </a>
          </div>
        </div>
        <GuideShelf locale={l} index />
        {!ja && <WorkbenchBand slug="voice-assistant" />}
        <p className={s.fine}>
          {ja
            ? "いずれも実機未検証のデジタル試作です。"
            : "These builds are digital prototypes. Physical assembly and testing are still pending."}
        </p>
      </div>
    </div>
  );
}

const drawings: Record<string, [string, string]> = {
  drive: ["S.01 Drive axes", "S.01 駆動軸"],
  specimen: ["S.02 Gauge dimensions", "S.02 試験片寸法"],
  shield: ["S.03 V1 connections", "S.03 V1配線"],
  rays: ["S.04 Camera coverage", "S.04 撮影角度"],
  scalecheck: ["S.05 Scale check", "S.05 寸法検証"],
  plumbing: ["P.01 Water path", "P.01 給水経路"],
  stake: ["P.02 Stake and dock", "P.02 支柱と台座"],
  portb: ["P.03 PORT.B", "P.03 PORT.B配線"],
  pulse: ["P.04 Dose calibration", "P.04 水量の測定"],
  week: ["P.05 Weekly water budget", "P.05 週間の水量"],
  layout: ["A.01 Bench layout", "A.01 作業台の配置"],
  stack: ["V.01 Speaker assembly", "V.01 スピーカーの組立"],
  seat: ["V.02 Plinth dimensions", "V.02 台座寸法"],
  ports: ["V.03 Port identification", "V.03 端子の識別"],
  flow: ["V.04 Pairing and audio", "V.04 接続と音声"],
  balance: ["V.05 Stability", "V.05 安定性"],
  axes: ["C.01 Rotation axes", "C.01 回転軸"],
  marker: ["C.02 Target and stand", "C.02 台と立方体"],
  host: ["C.03 Connections", "C.03 配線"],
  detect: ["C.04 Color detection", "C.04 色検出"],
  sweep: ["C.05 Sweep geometry", "C.05 旋回範囲"],
  feet: ["A.02 Foot hardware", "A.02 脚の取り付け"],
  pads: ["A.03 Jaw inserts", "A.03 グリッパーのパッド"],
  power: ["A.04 USB and power", "A.04 USBと電源の配線"],
  motion: ["A.05 Pick and place", "A.05 移動経路"],
  grid: ["R.01 Mounting holes", "R.01 取り付け穴"],
  foot: ["R.02 Cradle dimensions", "R.02 ホルダーの寸法"],
  section: ["R.03 Phone clearance", "R.03 スマートフォンの断面と隙間"],
  tie: ["R.04 Cable tie routing", "R.04 結束バンドの通し方"],
  control: ["R.05 Bluetooth and recording", "R.05 Bluetooth操作と録画"],
};

export function Project({ g, locale: l }: { g: Guide; locale: Locale }) {
  const ja = l === "ja",
    arm = g.slug === "twin-arm-table",
    c = copyFor(g, l),
    v = g.proof.demo_video,
    viewer = ja ? g.root + "/viewer.ja.html" : g.proof.interactive_3d.href;
  const sibling = featured[(featured.indexOf(g) + 1) % featured.length];
  const field = g.slug === "3d-scanner" || g.slug === "plant-caretaker";
  const studio = ["tracking-camera", "voice-assistant", "camera-rover", "twin-arm-table"].includes(g.slug)
    ? `${ja ? "/ja" : ""}/studio#${g.slug === "tracking-camera" ? "assemble" : g.slug + "/1"}`
    : null;
  const desk = field || g.slug === "voice-assistant" || g.slug === "tracking-camera";
  const offer = guideOffers(g.slug, g.en.sources);
  const partRows = Object.entries(c.parts)
    .filter(([id]) => id !== "T1")
    .map(([id, [qty, label, description, link]]) => ({
      id,
      supply: "part/" + id,
      label: label!,
      description: description!,
      amount: qty!,
      link: link ?? undefined,
      offer: offer(link),
      optional: id === "B2",
    }));
  const tools = Object.entries(c.tools).map(([id, [label, description]]) => ({
    // Old checklists use bare IDs. Only disambiguate collisions, such as
    // the 3D scanner's printed part and access to a printer.
    id: Object.hasOwn(c.parts, id) ? "tool-" + id : id,
    supply: "tool/" + id,
    label,
    description,
    optional: arm && ["saw", "driver", "drill", "ppe"].includes(id),
  }));
  const groups = [
    { title: ja ? "部品と材料" : "Parts and materials", rows: partRows },
    { title: ja ? "必要な工具" : "Tools needed", rows: tools },
  ];

  const files = [
    ...(g.slug === "plant-caretaker"
      ? [[ja ? "給水スケッチ" : "Caretaker sketch", "Caretaker.ino", "Arduino · INO"]]
      : []),
    ...(g.slug === "3d-scanner"
      ? [[ja ? "V1本体造形リスト" : "V1 frame print list", "V1.csv", "STL links · CSV"]]
      : []),
    [ja ? "製作ガイド" : "Illustrated guide", "guide.pdf", "PDF · 21 " + (ja ? "ページ" : "pages")],
    [ja ? "実寸確認用紙" : "Full-size template", "template.pdf", "PDF · A4"],
    [ja ? "準備リスト" : "Tools and parts", "checklist.csv", "CSV"],
    [ja ? "配線と接続" : "Connections", "connections.csv", "CSV"],
    [ja ? "製作ファイル一式" : "CAD, STL and Blender", "kit.zip", "ZIP"],
  ];
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForScript(guideSchema(g, l)) }}
      />
      <Workshop viewer={viewer} label={ja ? "ガイドに戻る" : "Back to guide"} guide={g.slug} locale={l} total={c.steps.length}>
        <article className={s.inner}>
          <div className={s.crumb}>
            <a href={indexPath(l)}>← {indexTitle[l]}</a>
            <span>{ja ? "デジタル試作 · 実機未検証" : "Digital prototype · Not yet built"}</span>
          </div>
          <div className={s.hero}>
            <div>
              <span className={s.eyebrow}>{c.subject}</span>
              <h1>{c.title}</h1>
              <p>{c.activity}</p>
              <ContinueAssembly />
              <div className={s.buttons}>
                {ja && studio && <OpenStudio href={studio} />}
                <a className={ja && studio ? s.secondary : s.primary} href={viewer}>
                  {ja ? "3Dモデルを見る" : "Build in 3D"} ↗
                </a>
                <a className={s.secondary} href={viewer + "#simulate"}>
                  ▶ {ja ? "シミュレーションを試す" : "Try simulation"}
                </a>
                {!ja && studio && <OpenStudio href={studio} />}
                {g.slug === "voice-assistant" && !ja && <a className={s.secondary} href="/workbench/voice-assistant">Trace the wiring in 3D →</a>}
              </div>
              <small>
                {ja
                  ? "全10工程 · 図面5枚 · 図面と配布ファイルの一部は英語です"
                  : "10 steps · 5 drawings · 21-page PDF"}
              </small>
            </div>
            <StudioView
              viewer={viewer}
              poster={v.poster_href}
              detail={g.root + "/detail.jpg"}
              alt={c.alt}
              ja={ja}
            />
          </div>
          <nav className={s.jump} aria-label={ja ? "目次" : "Guide sections"}>
            <a href="#checklist">{ja ? "部品と工具" : "Parts & tools"}</a>
            <a href="#printing">{ja ? "3Dプリント" : "3D printing"}</a>
            <a href="#assembly">{ja ? "組み立て" : "Assembly"}</a>
            <a href="#drawings">{ja ? "図面" : "Drawings"}</a>
            <a href="#simulation">{ja ? "動作試験" : "Simulation"}</a>
            <a href="#downloads">{ja ? "ダウンロード" : "Downloads"} ↓</a>
          </nav>
          <DeviceUsesLinks deviceIds={guideHardware.find((item) => item.slug === g.slug)?.devices ?? []} locale={l} from={guidePath(g, "en")} />
          <BuildShort path={`/guides/${g.slug}`} locale={ja ? "ja" : "en"} />
          <section id="checklist" className={s.section}>
            <div className={s.heading}>
              <div>
                <span className={s.eyebrow}>01 / {ja ? "準備" : "Prepare"}</span>
                <h2>{ja ? "部品と工具を確認する" : "Tools and parts checklist"}</h2>
              </div>
              <div>
                <p>{c.note}</p>
                <a href={c.sources[0][1]} {...offer(c.sources[0][1])} target="_blank" rel="noopener noreferrer">
                  {desk
                    ? c.sources[0][0]
                    : arm
                      ? ja
                        ? "Seeedの双腕キットを見る"
                        : "View the Seeed bimanual kit"
                      : ja
                        ? "Create 3の取り付け仕様"
                        : "Check the Create 3 mounting plate"}{" "}
                  ↗
                </a>
                {arm && (
                  <a className={s.pair} href={c.sources[1][1]} {...offer(c.sources[1][1])} target="_blank" rel="noopener noreferrer">
                    {ja ? "リーダーとフォロワー1組の価格を見る" : "Check the price for one leader and follower pair"} ↗
                  </a>
                )}
              </div>
            </div>
            <Checklist name={g.slug} groups={groups} ja={ja} />
          </section>
          <PrintLibrary g={g} ja={ja} />
          <section id="assembly" className={s.section}>
            <div className={s.heading}>
              <div>
                <span className={s.eyebrow}>02 / {ja ? "製作" : "Build"}</span>
                <h2>{ja ? "組み立て手順" : "Assembly, step by step"}</h2>
              </div>
              <p>
                {ja
                  ? "各工程を開くと、使用する工具、拡大図、次に進む前の確認事項が出ます。"
                  : "Open each step for its tools, close-up view and fit check. Follow along at the bench or inspect the same step in 3D."}
              </p>
            </div>
            {c.steps.map((step, i) => (
              <details key={i} className={s.step} id={"step-" + (i + 1)} open={i === 0}>
                <summary>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {step.title}
                </summary>
                <div className={s.stage} data-guide-step={i + 1}>
                  <div>
                    <a href={viewer + "#step-" + (i + 1)}>
                      <img
                        src={g.root + "/" + step.view + ".jpg"}
                        alt={step.title}
                        width="1560"
                        height="850"
                        loading="lazy"
                      />
                    </a>
                    <div className={s.links}>
                      <a href={viewer + "#step-" + (i + 1)}>{ja ? "3Dで確認" : "See this step in 3D"} ↗</a>
                      <a href={g.root + "/" + step.plate + ".svg"}>{ja ? "図面を開く" : "Open drawing"} ↗</a>
                    </div>
                  </div>
                  <div>
                    <p className={s.tools}>{step.tools.map((k) => c.tools[k][0]).join(" · ")}</p>
                    {step.actions.map((a, n) => (
                      <p key={n}>{a}</p>
                    ))}
                    <p className={s.verify}>
                      <strong>{ja ? "確認" : "Check"}</strong> {step.check}
                    </p>
                    {step.link && (
                      <a href={step.link[1]} {...offer(step.link[1])} target="_blank" rel="noopener noreferrer">
                        {step.link[0]} ↗
                      </a>
                    )}
                    <StepAction step={i + 1} />
                  </div>
                </div>
              </details>
            ))}
          </section>
          <section className={s.section} id="drawings">
            <div className={s.heading}>
              <div>
                <span className={s.eyebrow}>03 / {ja ? "寸法" : "Measure"}</span>
                <h2>{ja ? "図面とCAD" : "Drawings and CAD"}</h2>
              </div>
              <div>
                <p>{c.match}</p>
                <p>{c.scope}</p>
                {desk && (
                  <p>
                    <a href={c.sources[2][1]} {...offer(c.sources[2][1])}>
                      {field ? c.sources[2][0] : ja ? "メーカーのSTEPを入手" : "Download manufacturer STEP"}{" "}
                      ↗
                    </a>{" "}
                    · <a href={g.root + "/cad.json"}>{ja ? "照合記録" : "CAD report"}</a>
                  </p>
                )}
                <div className={s.links}>
                  <a href={viewer + "#layout"}>
                    {desk
                      ? ja
                        ? "組み立てを3Dで確認"
                        : "View assembly"
                      : ja
                        ? "全体のCAD"
                        : "View full CAD"}{" "}
                    ↗
                  </a>
                  <a href={viewer + "#fit"}>
                    {desk
                      ? ja
                        ? "造形品を3Dで確認"
                        : "Inspect prints"
                      : ja
                        ? "はめ合いを確認"
                        : "Inspect the fit"}{" "}
                    ↗
                  </a>
                </div>
              </div>
            </div>
            <div className={s.sheets}>
              {Object.keys(drawings)
                .filter((plate) => c.steps.some((step) => step.plate === plate))
                .map((plate) => (
                  <a key={plate} href={g.root + "/" + plate + ".svg"}>
                    <img
                      src={g.root + "/" + plate + ".svg"}
                      width="1040"
                      height="620"
                      loading="lazy"
                      alt=""
                    />
                    {drawings[plate][ja ? 1 : 0]} ↗
                  </a>
                ))}
            </div>
            <p className={s.fine}>
              {ja
                ? "実寸確認にはA4用紙で倍率100%のPDFを使い、基準線を測ってください。"
                : "Only the A4 template is full size. Print at 100% and measure the 100 mm reference bar before comparing parts."}
            </p>
          </section>
          <section id="simulation" className={s.section}>
            <span className={s.eyebrow}>04 / {ja ? "試験" : "Test"}</span>
            <h2>{ja ? "物理シミュレーション" : "Physics simulation"}</h2>
            <div className={s.stage}>
              <div>
                <video
                  id="demo"
                  controls
                  playsInline
                  preload="none"
                  src={v.href}
                  poster={v.poster_href}
                  aria-label={c.title + (ja ? "のシミュレーション映像" : " simulation")}
                />
                <p className={s.fine}>
                  {v.duration_seconds}
                  {ja
                    ? "秒 · シミュレーション映像。実機未検証。"
                    : " seconds · Simulated motion. No physical build yet."}
                </p>
              </div>
              <div>
                {c.results.map(([name, result, detail]) => (
                  <div className={s.result} key={name}>
                    <b>{name}</b>
                    <strong>{result}</strong>
                    <p>{detail}</p>
                  </div>
                ))}
                <p>{c.limits}</p>
                <a href={viewer + "#simulate"} className={s.primary}>
                  {ja ? "自分で試す" : "Run your own test"} ↗
                </a>
              </div>
            </div>
          </section>
          <section className={s.section} id="downloads">
            <span className={s.eyebrow}>05 / {ja ? "ファイル" : "Files"}</span>
            <h2>{ja ? "ダウンロード" : "Download the plans"}</h2>
            <div className={s.files}>
              {files.map(([text, file, type]) => (
                <a href={g.root + "/" + file} download={g.slug + "-" + file} key={file}>
                  <b>{text} ↓</b>
                  <small>{type}</small>
                </a>
              ))}
            </div>
            <p className={s.fine}>
              {ja
                ? "ファイルと映像は英語です。ZIPにはSTEP、STL、SVG、Blenderと試験記録が入っています。"
                : "The ZIP includes STEP, print files, SVG drawings, a Blender scene and test records."}
            </p>
            <h3>{ja ? "資料と出典" : "Sources and credits"}</h3>
            <div className={s.links}>
              {c.sources.map(([text, href]) => (
                <a key={href} href={href} {...offer(href)} target="_blank" rel="noopener noreferrer">
                  {text} ↗
                </a>
              ))}
              <a href={g.root + "/notices.txt"}>{ja ? "ライセンス" : "Licenses"}</a>
            </div>
          </section>
          {sibling && (
            <a className={s.next} href={guidePath(sibling, l)}>
              <small>{ja ? "次のプロジェクト" : "Next project"}</small>
              {copyFor(sibling, l).title} →
            </a>
          )}
        </article>
      </Workshop>
    </div>
  );
}
