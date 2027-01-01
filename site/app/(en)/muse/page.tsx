import { withStock } from "@/lib/ui/stock";
import Link from "next/link";
import { CardList, Fold } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import { DifficultyLegend } from "@/components/DifficultyBadge";
import { GadgetPlanner } from "@/components/GadgetPlanner";
import { BoardCard, BoardTable, boardTotals } from "@/components/muse/BoardCompare";
import { SdkBoardIndex } from "@/components/muse/SdkBoardIndex";
import { ProductTile } from "@/components/ProductTile";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { StartBuildButton } from "@/components/StartBuildButton";
import { TellMyAgent } from "@/components/TellMyAgent";
import ui from "@/components/ui.module.css";
import { GENERAL_AGENT_PROMPT } from "@/lib/agent-prompts";
import { boardPath } from "@/lib/board-slugs";
import { hasImage } from "@/lib/image-sources";
import { boardsForDisplay, getMusePageData, type MuseBoardRow } from "@/lib/muse-page";
import { pageMetadata } from "@/lib/page-metadata";
import { TEMPLATES } from "@/lib/templates";
import { difficultyMap } from "@/lib/ui/difficulty";
import { humanNote } from "@/lib/ui/labels";
import styles from "./muse.module.css";

const DESCRIPTION =
  "Every board on Meta's Muse Gadgets SDK list with its status, plus ESP32 boards and Linux boxes compared by price, voice, camera, touch and difficulty.";

const SITE_URL = "https://www.hackshop.dev";

export const metadata = pageMetadata(
  "Muse Gadgets boards: every supported board compared · Hackshop",
  DESCRIPTION,
  "/muse",
);

export const dynamic = "force-static";

export default function MusePage() {
  const data = getMusePageData();
  const boards = boardsForDisplay(data.esp32.boards);
  const museTemplates = TEMPLATES.filter((template) => template.category === "agents");
  const services = fabricationServices(data.esp32.boards);
  const totals = boardTotals(boards);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: data.faq.map((entry) => ({
        "@type": "Question",
        name: entry.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: entry.answer,
        },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: boards.map((row, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: row.device.name,
        url: `${SITE_URL}/muse#${row.device.id}`,
      })),
    },
  ];

  return (
    <main className={`${ui.page} ${catalogue.page}`}>
      <SiteHeader />
      <HashOpen />
      <div className={`${ui.shell} ${catalogue.shell}`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <header className={catalogue.hero}>
          <p className={ui.eyebrow}>Muse boards</p>
          <h1>Compare the boards that run Muse</h1>
          <p className={catalogue.lede}>
            Muse is Meta&apos;s personal AI agent. Its open-source Muse Gadgets SDK turns an off-the-shelf ESP32
            board into a device for it. See what each board costs and can do.
          </p>
          <div className={catalogue.heroActions}>
            <a className={ui.btnPrimary} href="#compare">
              Compare the boards
            </a>
            <a className={ui.btnSecondary} href="#start">
              Help me pick one
            </a>
          </div>
          <p className={catalogue.note}>
            Muse Gadgets launched {formatHumanDate(data.esp32.platform.launched)}. Last verified{" "}
            {data.esp32.platform.last_verified}. <a href="#sources">Sources</a>
          </p>
        </header>

        <section className={catalogue.section} aria-labelledby="compare">
          <div className={catalogue.head}>
            <h2 id="compare">{boards.length} ESP32 boards, side by side</h2>
            <p>
              Boards with a checked price come first. <Link href="/store">Parts &amp; sellers</Link> has the shop links.
            </p>
          </div>
          <BoardTable rows={boards} totals={totals} locale="en" />
          <details className={catalogue.fold}>
            <summary>What do Beginner, Intermediate and Expert mean?</summary>
            <div className={catalogue.foldBody}>
              <DifficultyLegend className={styles.legend} />
            </div>
          </details>
          <div className={styles.cardsHead}>
            <h3 id="board-cards">Every board in detail</h3>
            <p>
              Open a board for its notes, build command and print files. Most pictures are 3D renders, not product
              photos.
            </p>
          </div>
          <div className={catalogue.list}>
            {boards.map((row) => (
              <BoardCard row={row} total={totals.get(row.device.id) ?? null} locale="en" key={row.device.id} />
            ))}
          </div>
        </section>

        <section className={catalogue.section} id="start" aria-labelledby="how-to-start">
          <div className={catalogue.head}>
            <h2 id="how-to-start">Not sure which one?</h2>
            <p>
              Say what you want and the planner picks boards that can do it. Starting a build saves the parts list, print
              files and steps to My builds.
            </p>
          </div>
          <div className={styles.planner}>
            <GadgetPlanner
              source="muse"
              readQuery
              subhead="Answer a few quick questions, describe the Muse gadget you want, or both."
              difficulties={difficultyMap()}
            />
          </div>
          <div className={styles.agent}>
            <p>Rather have your AI agent walk you through it? Copy it the prompt.</p>
            <TellMyAgent prompt={GENERAL_AGENT_PROMPT} surface="muse_start" />
          </div>
        </section>

        <section className={catalogue.section} aria-labelledby="templates">
          <div className={catalogue.head}>
            <h2 id="templates">Gadget ideas</h2>
          </div>
          <CardList
            label="Gadget ideas"
            first={3}
            cards={museTemplates.map((template) => (
              <article className={catalogue.card} key={template.slug}>
                {template.device_id ? (
                  <ProductTile
                    deviceId={template.device_id}
                    name={template.title}
                    hasPhoto={hasImage(template.device_id)}
                    className={catalogue.thumb}
                    alt=""
                    sizes="92px"
                  />
                ) : (
                  <span className={catalogue.thumb} />
                )}
                <div className={catalogue.body}>
                  <h3 className={catalogue.title}>{template.title}</h3>
                  <p className={catalogue.meta}>{viabilityLabel(template.viability)}</p>
                </div>
                <p className={styles.blurb}>{template.blurb}</p>
                {template.device_id ? (
                  <div className={catalogue.cardButtons}>
                    <StartBuildButton
                      className={ui.btnSecondary}
                      deviceId={template.device_id}
                      idea={template.prompt}
                      source="muse_template"
                      label="Start this build"
                    />
                  </div>
                ) : null}
              </article>
            ))}
          />
        </section>

        <section className={catalogue.section} aria-labelledby="reference">
          <div className={catalogue.head}>
            <h2 id="reference">Reference</h2>
            <p>The full SDK list, the build steps, printing, and the limits to know before you buy.</p>
          </div>
          <div className={catalogue.folds}>
            <Fold id="sdk-boards" title={`Every board the Muse SDK lists (${data.sdkIndex.total})`}>
              <p>
                Status and caveats are in the SDK&apos;s words. Hackshop has a page for the boards linked here; the rest
                link to Meta&apos;s docs.
              </p>
              <SdkBoardIndex index={data.sdkIndex} />
            </Fold>

            <Fold id="build" title="How to build one">
              <p>
                First, <Link href="/tools/does-my-board-run-muse">check your exact board model</Link>.
                Open its guide and read the backup and recovery notes before you connect it.
                If you’re still choosing, <Link href="/resources/best-muse-gadget-setups">compare starter projects</Link>.
              </p>
              <ol className={styles.steps}>
                {data.esp32.platform.setup_steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <h3>Ask an agent to check your board</h3>
              <p>
                <a href="https://github.com/meta/muse-gadget-sdk/blob/main/esp32/README.md#get-going-with-muse-code"
                  rel="noreferrer" target="_blank">Muse Code setup guide ↗</a>
              </p>
              <blockquote>{data.esp32.platform.agent_quickstart}</blockquote>
              <p className={catalogue.callout}>
                Your SDK token ships inside the firmware: never commit it or paste it into a public repo.
              </p>
            </Fold>

            <Fold id="linux" title="Turn a Linux box into a Muse gadget">
              <p>{data.linux.platform.summary}</p>
              <h3>Official boards</h3>
              <ul>
                {data.linux.officialBoards.map((row) => (
                  <li key={row.device.id}>
                    <Link href={boardPath(row.device.id) ?? `/build/${row.device.id}`}>{row.device.name}</Link> · {withStock(row.priceLabel, row.device.stock, "en", row.device.id)} · {humanNote(row.board.note) || row.board.note}
                  </li>
                ))}
              </ul>
              <h3>Revive an old mini PC</h3>
              <ul>
                {data.linux.possibleBoards.map((row) => (
                  <li key={row.device.id}>
                    <Link href={boardPath(row.device.id) ?? `/build/${row.device.id}`}>{row.device.name}</Link> · {withStock(row.priceLabel, row.device.stock, "en", row.device.id)} · {row.board.note}
                  </li>
                ))}
              </ul>
              <h3>Built-in commands</h3>
              <ul className={styles.commands}>
                {(data.linux.platform.commands ?? []).map((command) => (
                  <li key={command}>
                    <code>{command}</code>
                  </li>
                ))}
              </ul>
              {data.linux.platform.extending ? <p>{data.linux.platform.extending}</p> : null}
              <p className={catalogue.callout}>{data.linux.platform.caveats[0]}</p>
            </Fold>

            <Fold id="print" title="Print a stand, or get it made">
              <p>
                Each package includes an STL for printing, STEP for CAD/CNC, and a fab.json file with print settings and
                checks. Open a board above to download its files.
              </p>
              <p>
                Need a stand for a board that doesn&apos;t have one yet?{" "}
                <a href="https://github.com/hackshopdev/hackshop-mcp/issues/new?title=Printable%20stand%20request">
                  Request one
                </a>
                .
              </p>
              <div className={catalogue.links}>
                {services.map((service) => (
                  <a key={`${service.process}-${service.name}`} href={service.url}>
                    {service.name} · {service.process}
                  </a>
                ))}
              </div>
              <p className={catalogue.callout}>Hackshop never places orders for you.</p>
            </Fold>

            <Fold id="caveats" title="Limits to know about">
              <ul>
                {data.esp32.platform.caveats.map((caveat) => (
                  <li key={caveat}>{caveat}</li>
                ))}
              </ul>
            </Fold>

            <Fold id="terms" title="SDK token terms">
              <p>
                {data.esp32.platform.terms.summary}{" "}
                <a href={data.esp32.platform.terms.url}>Read the terms</a>.
              </p>
              <ul>
                <li>Personal and non-commercial use only.</li>
                <li>≤ {data.esp32.platform.terms.max_devices_per_token} devices per token.</li>
                <li>No selling or public listing.</li>
                <li>Meta can revoke at any time.</li>
              </ul>
            </Fold>

            <Fold id="sources" title="Sources">
              <ul className={styles.sources}>
                {data.sources.map((source) => (
                  <li key={source}>
                    <a href={source}>{source}</a>
                  </li>
                ))}
              </ul>
            </Fold>
          </div>
        </section>

        <section className={catalogue.section} aria-labelledby="faq">
          <div className={catalogue.head}>
            <h2 id="faq">Questions</h2>
          </div>
          <div className={catalogue.folds}>
            {data.faq.map((entry) => (
              <Fold level={3} title={entry.question} key={entry.question}>
                <p>{entry.answer}</p>
              </Fold>
            ))}
          </div>
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}

function viabilityLabel(viability: string): string {
  if (viability === "official") return "Official SDK";
  if (viability === "verified") return "Community verified";
  if (viability === "iffy") return "Works with caveats";
  return "Experimental";
}

function fabricationServices(rows: MuseBoardRow[]) {
  const services = new Map<string, { name: string; url: string; process: string }>();
  for (const row of rows) {
    for (const part of row.printables) {
      for (const alternative of part.alternatives) {
        for (const service of alternative.services) {
          services.set(`${alternative.process}-${service.name}`, {
            name: service.name,
            url: service.url,
            process: alternative.process,
          });
        }
      }
    }
  }
  return [...services.values()];
}

function formatHumanDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

