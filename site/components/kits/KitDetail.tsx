import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { TellMyAgent } from "@/components/TellMyAgent";
import ui from "@/components/ui.module.css";
import { kitBuildPrompt } from "@/lib/agent-prompts";
import { kitSection, partsTotal } from "@/lib/kits/parse";
import { costLabel, formatUsd, kitPath, kitStructuredData, kitUrl, madeByLabel, SITE_URL } from "@/lib/kits/present";
import {
  categoryJa, difficultyJa, hasJapaneseKit, headingsJa, starterHeaderJa, starterPromptJa, starterSectionJa,
} from "@/lib/kits/japanese";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, type KitEntry } from "@/lib/kits/types";
import { KitStatusPill } from "./KitCard";
import { KitDiagram } from "./KitDiagram";
import { KitMarkdown } from "./KitMarkdown";
import styles from "./kits.module.css";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

export function kitJsonLd(entry: KitEntry, japanese = false) {
  const ja = japanese && hasJapaneseKit(entry);
  const header = ja ? starterHeaderJa(entry) : entry.kit.header;
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: header.title,
    description: header.summary,
    inLanguage: ja ? "ja" : "en",
    url: ja ? `${SITE_URL}/ja${kitPath(entry.slug)}` : kitUrl(entry.slug),
    estimatedCost: {
      "@type": "MonetaryAmount",
      currency: "USD",
      minValue: header.cost_usd.min,
      maxValue: header.cost_usd.max,
    },
    supply: header.parts.map((part) => ({ "@type": "HowToSupply", name: part.name })),
    tool: header.software.map((software) => ({ "@type": "HowToTool", name: software.name })),
  };
}

const LEAD_SECTION = "What it does";
const SECTIONS: Record<string, string> = {
  [LEAD_SECTION]: "kit-what",
  "How it works": "kit-how",
  Steps: "kit-steps",
  "Safety and privacy": "kit-safety",
  Wiring: "kit-wiring",
  "Build brief for your coding agent": "kit-brief",
  Tips: "kit-tips",
  Troubleshooting: "kit-troubleshooting",
};

/** Everything on /kits/<slug> below the header and above the footer. */
export function KitDetail({ entry, locale = "en" }: { entry: KitEntry; locale?: "en" | "ja" }) {
  const ja = locale === "ja" && hasJapaneseKit(entry);
  const header = ja ? starterHeaderJa(entry) : entry.kit.header;
  const total = partsTotal(entry.kit);
  const lead = kitSection(entry.kit, LEAD_SECTION);
  const rest = entry.kit.sections.filter((section) => section.heading !== LEAD_SECTION);
  const pageUrl = kitUrl(entry.slug);
  const config = hasJapaneseKit(entry)
    ? kitSection(entry.kit, "Tips")?.markdown.match(/```yaml\n([\s\S]*?\n)```/)?.[1]
    : undefined;
  const anchors = new Map<string, string>();
  const references = ["parts", "agent"];
  if (header.connections.length) references.push("diagram");
  if (header.accounts.length) references.push("accounts");
  if (header.software.length) references.push("software");
  for (const id of references) {
    anchors.set(`#${id}`, `#kit-${id}`);
    anchors.set(`#kit-${id}`, `#kit-${id}`);
  }
  for (const { heading } of entry.kit.sections) {
    const target = `#${SECTIONS[heading]}`;
    anchors.set(`#${heading.toLowerCase().replaceAll(" ", "-")}`, target);
    anchors.set(target, target);
  }

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: kitStructuredData(kitJsonLd(entry, ja)) }} />
      <p className={styles.crumbs}>
        <Link href={ja ? "/ja/kits" : "/kits"}>{ja ? "入門キット" : "Starter kits"}</Link> / {header.title}
      </p>
      <header className={styles.detailHead}>
        <div className={ui.pillRow}>
          <span className={ui.pill}>{(ja ? categoryJa : CATEGORY_LABELS)[header.category]}</span>
          <KitStatusPill status={header.status} ja={ja} />
          <span className={ui.pill}>{ja ? "入門キット" : entry.source === "seed" ? "Starter kit" : "Community kit"}</span>
        </div>
        <h1>{header.title}</h1>
        <p className={styles.lede}>{header.summary}</p>
        <dl className={styles.facts}>
          <div>
            <dt>{ja ? "部品代の目安（米ドル）" : "Cost"}</dt>
            <dd>{costLabel(header)}</dd>
          </div>
          <div>
            <dt>{ja ? "難易度" : "Difficulty"}</dt>
            <dd>{(ja ? difficultyJa : DIFFICULTY_LABELS)[header.difficulty]}</dd>
          </div>
          <div>
            <dt>{ja ? "製作時間の目安" : "Build time"}</dt>
            <dd>{header.build_time}</dd>
          </div>
          <div>
            <dt>{ja ? "作成" : "Made by"}</dt>
            <dd>{madeByLabel(header)}</dd>
          </div>
          {header.source_url ? (
            <div>
              <dt>{ja ? "参考資料（英語）" : "Source"}</dt>
              <dd>
                <a href={header.source_url} target="_blank" rel="noopener noreferrer nofollow ugc">
                  {hostOf(header.source_url)}
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
        <nav className={styles.actions} aria-label={ja ? "製作を始める" : "Build this kit"}>
          <a className={ui.btnPrimary} href="#kit-parts">{ja ? "部品を確認" : "Check parts"}</a>
          <a className={ui.btnSecondary} href="#kit-steps">{ja ? "作り方を見る" : "View steps"}</a>
          <a className={ui.btnSecondary} href="#kit-agent">{ja ? "AI と一緒に作る" : "Build with my agent"}</a>
        </nav>
        <nav className={styles.jump} aria-label={ja ? "工作の資料" : "Kit reference"}>
          <a href="#kit-safety">{ja ? "安全とプライバシー" : "Safety and privacy"}</a>
          {header.connections.length > 0 && <a href="#kit-diagram">{ja ? "接続図" : "Connections"}</a>}
          {kitSection(entry.kit, "Wiring") && <a href="#kit-wiring">{ja ? "配線表" : "Wiring"}</a>}
          {config && <a href="#kit-tips">{ja ? "ESPHome の設定例" : "ESPHome setup"}</a>}
          <a download="kit.md" href={`${kitPath(entry.slug)}/kit.md`} hrefLang="en">{ja ? "kit.md（英語）を保存" : "Download kit.md"}</a>
        </nav>
      </header>

      {lead ? (
        <section className={styles.block} aria-labelledby="kit-what">
          <h2 id="kit-what">{ja ? headingsJa[lead.heading] : "What it does"}</h2>
          <KitMarkdown markdown={ja ? starterSectionJa(lead) : lead.markdown} anchors={anchors} />
        </section>
      ) : null}

      {header.connections.length > 0 ? (
        <section className={styles.block} aria-labelledby="kit-diagram">
          <h2 id="kit-diagram">{ja ? "接続図" : "How it connects"}</h2>
          <KitDiagram parts={header.parts} connections={header.connections} title={header.title} ja={ja} />
          <p className={styles.diagramHint}>{ja ? (
            <>センサーの値を XIAO が読み取り、LED の色を切り替えます。実線の枠は部品、破線の枠は外部の接続先です。図は横にスクロールできます。ピンの位置は<a href="#kit-wiring">配線表</a>で確認してください。</>
          ) : "Solid boxes are kit parts. Dashed boxes show external connections."}</p>
        </section>
      ) : null}

      <section className={styles.block} aria-labelledby="kit-parts">
        <h2 id="kit-parts">{ja ? "部品表" : "Parts"}</h2>
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.parts}`} aria-label={ja ? "部品と価格" : "Parts and prices"}>
            <thead>
              <tr>
                <th scope="col">{ja ? "部品名" : "Part"}</th>
                <th scope="col" className={styles.num}>{ja ? "数量" : "Qty"}</th>
                <th scope="col" className={styles.num}>{ja ? "単価" : "Each"}</th>
                <th scope="col">{ja ? "役割" : "Role"}</th>
                <th scope="col">{ja ? "販売先" : "Link"}</th>
              </tr>
            </thead>
            <tbody>
              {header.parts.map((part) => (
                <tr key={part.id} data-kit-part={part.id}>
                  <td>
                    <span className={styles.partName}>{part.name}</span>
                    {part.optional ? <span className={styles.optionalTag}>{ja ? "任意" : "Optional"}</span> : null}
                  </td>
                  <td className={styles.num}><span className={styles.mobileLabel}>{ja ? "数量 " : "Qty "}</span>{part.qty}</td>
                  <td className={styles.num}><span className={styles.mobileLabel}>{ja ? "単価 " : "Each "}</span>{part.price_usd === undefined ? (ja ? "不明" : "Unknown") : formatUsd(part.price_usd)}</td>
                  <td>{part.role}</td>
                  <td>
                    {part.url ? (
                      <a href={part.url} target="_blank" rel="noopener noreferrer nofollow ugc">
                        {hostOf(part.url)}
                      </a>
                    ) : (
                      <span className={ui.muted}>{ja ? "販売先の記載なし" : "No seller link supplied"}</span>
                    )}
                  </td>
                </tr>
              ))}
              <tr className={styles.totalRow}>
                <td>{ja ? "必須部品の合計" : "Total"}</td>
                <td />
                <td className={styles.num} data-kit-total="">{formatUsd(total.required)}</td>
                <td colSpan={2}>{total.optional > 0 && (ja
                  ? `任意の部品を含める場合は別途 ${formatUsd(total.optional)}`
                  : `plus ${formatUsd(total.optional)} for optional parts`)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className={styles.totalNote}>
          {ja ? (
            <>部品表の単価と数量から計算した目安です。元の工作プランの予算は {costLabel(header)}（米ドル）です。価格の確認日は記載されていません。購入前に販売店の価格と送料を確認してください。</>
          ) : (<>The total adds up qty × price for the parts that list a price, at the prices the maker checked.
          {total.unpriced > 0 ? ` ${total.unpriced} ${total.unpriced === 1 ? "part has" : "parts have"} no price.` : ""}
          {" "}The maker&apos;s estimate for the whole kit is {costLabel(header)}.</>)}
        </p>
      </section>

      {header.accounts.length > 0 ? (
        <section className={styles.block} aria-labelledby="kit-accounts">
          <h2 id="kit-accounts">Accounts</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Account</th>
                  <th scope="col">Cost</th>
                  <th scope="col">What it&apos;s for</th>
                </tr>
              </thead>
              <tbody>
                {header.accounts.map((account, index) => (
                  <tr key={`${account.name}-${index}`}>
                    <td>
                      {account.url ? (
                        <a href={account.url} target="_blank" rel="noopener noreferrer nofollow ugc">
                          {account.name}
                        </a>
                      ) : (
                        account.name
                      )}
                    </td>
                    <td>{account.cost}</td>
                    <td>{account.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {header.software.length > 0 ? (
        <section className={styles.block} aria-labelledby="kit-software">
          <h2 id="kit-software">{ja ? "使うソフトウェア" : "Software"}</h2>
          <ul className={styles.software}>
            {header.software.map((software, index) => (
              <li key={`${software.name}-${index}`}>
                {software.url ? (
                  <a href={software.url} target="_blank" rel="noopener noreferrer nofollow ugc">
                    {software.name}
                  </a>
                ) : (
                  software.name
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {rest.map((section) => (
        <section key={section.heading} className={styles.block} data-kit-section={section.heading}>
          <h2 id={SECTIONS[section.heading]}>{ja ? headingsJa[section.heading] ?? section.heading : section.heading}</h2>
          {section.heading === "Tips" && config && (
            <div className={styles.config}>
              <p>{ja
                ? <>書き込む前に Wi-Fi の接続情報を手元で設定してください。<code>wifi_ssid</code> と <code>wifi_password</code> は ESPHome のシークレット名です。接続情報は公開しないでください。</>
                : <>Set up the <code>wifi_ssid</code> and <code>wifi_password</code> secrets in your local ESPHome project before flashing. Keep your Wi-Fi credentials private.</>}</p>
              <CopyButton text={config} label={ja ? "ESPHome の設定をコピー" : "Copy ESPHome YAML"}
                copiedLabel={ja ? "設定をコピーしました" : "Copied YAML"} className={ui.btnSecondary} />
            </div>
          )}
          <KitMarkdown markdown={ja ? starterSectionJa(section) : section.markdown} anchors={anchors} ja={ja}
            progress={section.heading === "Steps" ? entry : undefined} />
        </section>
      ))}

      <section id="kit-agent" className={styles.block} tabIndex={-1}>
        <TellMyAgent
          locale={ja ? "ja" : "en"}
          prompt={ja ? starterPromptJa(entry.slug) : kitBuildPrompt(pageUrl)}
          surface={ja ? "kit_detail_ja" : "kit_detail"}
          variant="hero"
          badge={ja ? "AI に相談" : "Build with my agent"}
          title={ja ? "AI と一緒に作る" : "Build this with my agent"}
          blurb={ja
            ? "この依頼文を AI に渡すと、英語の工作プランを読み、部品の確認から動作テストまで日本語で案内します。"
            : "Ask your agent to check which parts you already have and walk you through each step. Review the parts, prices and safety notes before buying anything."}
        />
        <div className={styles.actions}>
          <CopyButton text={entry.markdown} label={ja ? "kit.md（英語）をコピー" : "Copy kit.md"}
            copiedLabel={ja ? "コピーしました" : "Copied kit.md"} className={ui.btnSecondary} />
          <a className={ui.btnSecondary} href={`${kitPath(entry.slug)}/kit.md`} hrefLang="en">
            {ja ? "kit.md（英語）を開く" : "Open kit.md"}
          </a>
        </div>
      </section>

      <section className={styles.block}>
        <p className={ui.muted}>
          {ja ? (
            <>Hackshop が作成した工作プランです。<Link href="/kits/new" hrefLang="en">自分の工作を投稿する（英語）</Link></>
          ) : (<>{entry.source === "seed"
            ? "A starter kit written by Hackshop."
            : "Shared by a Hackshop builder and reviewed before publishing. Check the prices, safety notes and links before building."}{" "}
          Want to share yours? <Link href="/kits/new">Share your kit</Link>.</>)}
        </p>
      </section>
    </article>
  );
}
