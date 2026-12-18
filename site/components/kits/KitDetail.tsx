import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { TellMyAgent } from "@/components/TellMyAgent";
import ui from "@/components/ui.module.css";
import { kitBuildPrompt } from "@/lib/agent-prompts";
import { kitSection, partsTotal } from "@/lib/kits/parse";
import { costLabel, formatUsd, kitPath, kitUrl, madeByLabel } from "@/lib/kits/present";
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

export function kitJsonLd(entry: KitEntry) {
  const { header } = entry.kit;
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: header.title,
    description: header.summary,
    url: kitUrl(entry.slug),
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

/** Everything on /kits/<slug> below the header and above the footer. */
export function KitDetail({ entry }: { entry: KitEntry }) {
  const { header } = entry.kit;
  const total = partsTotal(entry.kit);
  const lead = kitSection(entry.kit, LEAD_SECTION);
  const rest = entry.kit.sections.filter((section) => section.heading !== LEAD_SECTION);
  const pageUrl = kitUrl(entry.slug);

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(kitJsonLd(entry)) }} />
      <p className={styles.crumbs}>
        <Link href="/kits">Kits</Link> / {header.title}
      </p>
      <header className={styles.detailHead}>
        <div className={ui.pillRow}>
          <span className={ui.pill}>{CATEGORY_LABELS[header.category]}</span>
          <KitStatusPill status={header.status} />
          {entry.source === "seed" ? <span className={ui.pill}>Starter kit</span> : <span className={ui.pill}>Community kit</span>}
        </div>
        <h1>{header.title}</h1>
        <p className={styles.lede}>{header.summary}</p>
        <dl className={styles.facts}>
          <div>
            <dt>Cost</dt>
            <dd>{costLabel(header)}</dd>
          </div>
          <div>
            <dt>Difficulty</dt>
            <dd>{DIFFICULTY_LABELS[header.difficulty]}</dd>
          </div>
          <div>
            <dt>Build time</dt>
            <dd>{header.build_time}</dd>
          </div>
          <div>
            <dt>Made by</dt>
            <dd>{madeByLabel(header)}</dd>
          </div>
          {header.source_url ? (
            <div>
              <dt>Source</dt>
              <dd>
                <a href={header.source_url} target="_blank" rel="noopener noreferrer nofollow ugc">
                  {hostOf(header.source_url)}
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
        <div className={styles.actions}>
          <CopyButton text={entry.markdown} label="Copy kit.md" copiedLabel="Copied kit.md" className={ui.btnSecondary} />
          <a className={ui.btnSecondary} href={`${kitPath(entry.slug)}/kit.md`}>
            Open kit.md
          </a>
        </div>
      </header>

      {lead ? (
        <section className={styles.block} aria-labelledby="kit-what">
          <h2 id="kit-what">What it does</h2>
          <KitMarkdown markdown={lead.markdown} />
        </section>
      ) : null}

      <section className={styles.block}>
        <TellMyAgent
          prompt={kitBuildPrompt(pageUrl)}
          surface="kit_detail"
          variant="hero"
          badge="Build with my agent"
          title="Build this with my agent"
          blurb="Paste this into Claude, ChatGPT or your coding agent. It reads this kit, checks what you already have, lists the parts with prices, and walks you through each step and its check. It never buys anything without your OK."
        />
      </section>

      {header.connections.length > 0 ? (
        <section className={styles.block} aria-labelledby="kit-diagram">
          <h2 id="kit-diagram">How it connects</h2>
          <KitDiagram parts={header.parts} connections={header.connections} title={header.title} />
          <p className={styles.diagramHint}>Solid boxes are parts in this kit; dashed boxes are things outside it.</p>
        </section>
      ) : null}

      <section className={styles.block} aria-labelledby="kit-parts">
        <h2 id="kit-parts">Parts</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Part</th>
                <th scope="col" className={styles.num}>Qty</th>
                <th scope="col" className={styles.num}>Each</th>
                <th scope="col">Role</th>
                <th scope="col">Link</th>
              </tr>
            </thead>
            <tbody>
              {header.parts.map((part) => (
                <tr key={part.id} data-kit-part={part.id}>
                  <td>
                    <span className={styles.partName}>{part.name}</span>
                    {part.optional ? <span className={styles.optionalTag}>Optional</span> : null}
                  </td>
                  <td className={styles.num}>{part.qty}</td>
                  <td className={styles.num}>{part.price_usd === undefined ? "?" : formatUsd(part.price_usd)}</td>
                  <td>{part.role}</td>
                  <td>
                    {part.url ? (
                      <a href={part.url} target="_blank" rel="noopener noreferrer nofollow ugc">
                        {hostOf(part.url)}
                      </a>
                    ) : (
                      <span className={ui.muted}>None given</span>
                    )}
                  </td>
                </tr>
              ))}
              <tr className={styles.totalRow}>
                <td>Total</td>
                <td />
                <td className={styles.num} data-kit-total="">{formatUsd(total.required)}</td>
                <td colSpan={2}>{total.optional > 0 ? `plus ${formatUsd(total.optional)} for optional parts` : ""}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className={styles.totalNote}>
          The total adds up qty × price for the parts that list a price, at the prices the maker checked.
          {total.unpriced > 0 ? ` ${total.unpriced} ${total.unpriced === 1 ? "part has" : "parts have"} no price.` : ""}
          {" "}The maker&apos;s estimate for the whole kit is {costLabel(header)}.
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
          <h2 id="kit-software">Software</h2>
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
          <h2>{section.heading}</h2>
          <KitMarkdown markdown={section.markdown} />
        </section>
      ))}

      <section className={styles.block}>
        <p className={ui.muted}>
          {entry.source === "seed"
            ? "A starter kit written by Hackshop."
            : "Shared by a Hackshop builder and reviewed before publishing. Hackshop has not built it; check prices, safety notes and links yourself."}{" "}
          Want to share yours? <Link href="/kits/new">Share your kit</Link>.
        </p>
      </section>
    </article>
  );
}
