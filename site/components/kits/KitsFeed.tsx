import Link from "next/link";
import { TellMyAgent } from "@/components/TellMyAgent";
import { WorkbenchBand } from "@/components/workbench/WorkbenchBand";
import ui from "@/components/ui.module.css";
import { KIT_AGENT_PROMPT } from "@/lib/agent-prompts";
import { kitUrl, SITE_URL } from "@/lib/kits/present";
import type { KitEntry } from "@/lib/kits/types";
import { AgentPlans, type AgentPlanView } from "./AgentPlans";
import { KitCard } from "./KitCard";
import styles from "./kits.module.css";

export function kitsJsonLd(kits: ReadonlyArray<KitEntry>) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Kits: rebuild what other people made",
    url: `${SITE_URL}/kits`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: kits.map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: entry.kit.header.title,
        url: kitUrl(entry.slug),
      })),
    },
  };
}

/** /kits: what a kit is, the agent prompt, then kits and recent agent plans. */
export function KitsFeed({
  kits,
  plans,
  source,
  now,
}: {
  kits: ReadonlyArray<KitEntry>;
  plans: ReadonlyArray<AgentPlanView>;
  source: "live" | "seed";
  now?: Date;
}) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(kitsJsonLd(kits)) }} />
      <section className={styles.hero}>
        <p className={ui.eyebrow}>Kits</p>
        <h1>Rebuild what other people made</h1>
        <p>
          A kit is one file, kit.md, with everything you need to build a project yourself: the parts with prices
          and links, the accounts it needs, how it all connects, and the steps with a check after each one.
        </p>
        <div className={ui.actions}>
          <Link className={ui.btnPrimary} href="/kits/new">
            Share your kit
          </Link>
          <a className={ui.btnSecondary} href="/kits/format.md">
            Read the kit format
          </a>
        </div>
      </section>

      <WorkbenchBand slug="macro-pad" />

      <TellMyAgent
        prompt={KIT_AGENT_PROMPT}
        surface="kits_index"
        variant="hero"
        badge="Make a kit"
        title="Turn your project into a kit"
        blurb="Paste this into Claude, ChatGPT or your coding agent where it can see your project. It reads the kit format, asks about what it can't see, leaves out secrets and personal details, and gives you a kit.md to paste here."
        className={styles.promptCard}
      />

      <section aria-labelledby="kits-heading">
        <div className={styles.sectionHead}>
          <h2 id="kits-heading">Kits</h2>
          <p>
            {kits.length} {kits.length === 1 ? "kit" : "kits"}, newest first
          </p>
        </div>
        {source === "seed" ? (
          <p className={styles.notice} role="status">
            Community kits could not load, so this shows the starter kits only.
          </p>
        ) : null}
        {kits.length === 0 ? (
          <div className={styles.empty}>
            <h3>No kits yet</h3>
            <p>Be the first. Ask your agent to turn your project into a kit, then paste it here.</p>
            <Link className={ui.btnPrimary} href="/kits/new">
              Share your kit
            </Link>
          </div>
        ) : (
          <ol className={styles.list} aria-label="Kits, newest first">
            {kits.map((entry) => (
              <li key={entry.slug}>
                <KitCard entry={entry} />
              </li>
            ))}
          </ol>
        )}
      </section>

      <AgentPlans plans={plans} now={now} />
    </>
  );
}
