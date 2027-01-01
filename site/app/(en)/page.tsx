import { StockPill } from "@/components/StockPill";
import { formatUsd } from "@/lib/tools/sources";
import { ResumeBuild } from "@/components/home/ResumeBuild";
import { LessonInvite } from "@/components/lessons/LessonLinks";
import { HomeProjects } from "@/components/home/HomeProjects";
import { UseCaseLinks } from "@/components/use-cases/UseCases";
import { HomeLinks } from "@/components/hero/HomeLinks";
import { RotatingHero } from "@/components/hero/RotatingHero";
import { heroCopy, heroItems } from "@/components/hero/hero-items";
import Link from "next/link";
import { NewArrivals } from "@/components/whats-new/WhatsNew";
import { WorkbenchBand } from "@/components/workbench/WorkbenchBand";
import { AgentConnect } from "@/components/AgentConnect";
import { DemoForm } from "@/components/DemoForm";
import { GadgetPlanner } from "@/components/GadgetPlanner";
import { ProductTile } from "@/components/ProductTile";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TellMyAgent } from "@/components/TellMyAgent";
import ui from "@/components/ui.module.css";
import { GENERAL_AGENT_PROMPT } from "@/lib/agent-prompts";
import { pageMetadata } from "@/lib/page-metadata";
import { hasImage } from "@/lib/image-sources";
import { boardPath } from "@/lib/board-slugs";
import { getMusePageData, type MuseBoardRow } from "@/lib/muse-page";
import { difficultyMap } from "@/lib/ui/difficulty";
import { plainTierLabel } from "@/lib/ui/labels";
import styles from "./home.module.css";

export const metadata = pageMetadata(
  "Hackshop | Put your AI on your fridge, desk or keychain",
  "Pick a place for your AI: a fridge calendar, a desk buddy, a keychain charm, a pocket stopwatch or an old Echo. Hackshop finds the board, parts and build steps.",
  "/",
);

export const dynamic = "force-static";
// No `revalidate` here. When Vercel regenerated this page in the background
// (ISR), it rendered it with the pathname "/index" while the browser hydrates
// it at "/". Pathname-dependent client UI (the header's 日本語 link) then
// rendered differently on the server and the client: React error #418 on
// every load. The page is now built once per deploy, so both sides agree.
// test/hero-hydration.test.tsx guards this.


/** One row of boards; the rest are on /muse. */
const POPULAR_BOARDS = [
  "m5stack-sticks3",
  "m5stack-stopwatch",
  "seeed-reterminal-e1001",
  "waveshare-esp32-s3-touch-amoled-1-75c",
];

export default function Home() {
  const data = getMusePageData();
  const esp32 = data.esp32.boards;
  const popular = POPULAR_BOARDS.flatMap((id) => esp32.find((row) => row.device.id === id) ?? []);
  const cheapest = Math.min(
    ...esp32.map((row) => row.device.est_used_price_usd_min ?? Number.POSITIVE_INFINITY),
  );
  const faq = homeFaq(Number.isFinite(cheapest) ? cheapest : 10, esp32.length);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };

  return (
    <main className={ui.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader />

      <div className={ui.shell}>
        {/* Hero */}
        <ResumeBuild locale="en" />
        <RotatingHero
          items={heroItems("en")}
          lead={heroCopy.en.lead}
          accessible={heroCopy.en.accessible}
          labels={{ pause: heroCopy.en.pause, play: heroCopy.en.play, list: heroCopy.en.listLabel, see: heroCopy.en.see }}
          lang="en"
          before={<HomeLinks locale="en" />}
        >
          <p className={styles.lede}>
            Pick a project. Get a board recommendation, a parts list, build steps
            and a brief for your coding agent.
          </p>
          <div className={ui.actions}>
            <a className={ui.btnPrimary} href="#start">
              Start a build
            </a>
            <Link className={ui.btnSecondary} href="/uses">
              See all projects
            </Link>
          </div>
          <p className={styles.trust}>
            Free and open source · No account needed to start · Never buys anything without your OK
          </p>
        </RotatingHero>

        <LessonInvite locale="en" />
        <UseCaseLinks locale="en" source="home" />
        {/* Projects: what you can make, verb first, from the /uses data */}
        <HomeProjects locale="en" />

        <div className={ui.section}><WorkbenchBand /></div>

        <NewArrivals locale="en" />

        {/* How it works: the agent route and the do-it-yourself route, side by side */}
        <section className={ui.section} aria-labelledby="how">
          <div className={ui.sectionHead}>
            <p className={ui.eyebrow}>How it works</p>
            <h2 id="how">Two ways to build it</h2>
            <p>Let your agent drive, or do it yourself here. Both end with a parts list and steps.</p>
          </div>
          <div className={ui.grid2}>
            <TellMyAgent
              variant="hero"
              className={styles.agentPath}
              prompt={GENERAL_AGENT_PROMPT}
              surface="home_hero"
              badge="With your agent"
              title="Point your agent at hackshop.dev"
              blurb="Copy the prompt into Claude, ChatGPT or your coding agent. It asks what you want your AI to do, picks the board, makes the shopping list for you to approve and walks you through the build."
              showPrompt={false}
              headingLevel={3}
            />
            <article className={styles.path}>
              <span className={styles.pathBadgeAlt}>On your own</span>
              <h3>Use the planner below</h3>
              <ol>
                <li>Answer a few quick questions, or describe the gadget.</li>
                <li>Compare the boards that can do it, with prices.</li>
                <li>Press Start this build. Parts, steps and a checklist save to My builds.</li>
              </ol>
              <a className={ui.linkArrow} href="#start">
                Find your board →
              </a>
            </article>
          </div>
        </section>

        {/* Planner */}
        <section className={`${ui.section} ${styles.plannerSection}`} id="start" aria-label="Find your board">
          <div className={ui.panel}>
            <GadgetPlanner source="home" readQuery difficulties={difficultyMap()} />
          </div>
        </section>

        {/* Boards */}
        <section className={ui.section} aria-labelledby="boards">
          <div className={ui.sectionHead}>
            <p className={ui.eyebrow}>Hardware</p>
            <h2 id="boards">Popular boards</h2>
            <p>Four of the {esp32.length} ESP32 boards Hackshop covers for Meta&apos;s Muse. You can also compare <Link href="/muse#linux">supported Raspberry Pi models</Link>.</p>
          </div>
          <div className={`${ui.grid4} ${styles.boardRow}`}>
            {popular.map((row) => (
              <BoardCard row={row} key={row.device.id} />
            ))}
          </div>
          <p className={ui.actions} style={{ marginTop: 20, gap: "10px 24px" }}>
            <Link className={ui.linkArrow} href="/muse#compare">
              Compare every board →
            </Link>
            <Link className={ui.linkArrow} href="/store">
              Parts and sellers →
            </Link>
          </p>
        </section>

        {/* Agents */}
        <section className={ui.section} id="use-with-your-agent" aria-labelledby="agents">
          <div className={styles.agentGrid}>
            <div>
              <p className={ui.eyebrow}>For agents</p>
              <h2 id="agents" className={styles.h2}>
                Use it from your agent
              </h2>
              <p className={ui.muted}>
                Hackshop is also an MCP server. Add it to Claude, ChatGPT, Claude
                Code, Codex or Cursor and ask it to plan a gadget. Your agent gets
                the same planner, build steps, shopping lists and assembly
                instructions you see here.
              </p>
              <p className={ui.muted}>
                No MCP? Agents can read <a href="/agents.md">/agents.md</a> and
                call the plain JSON endpoints listed there.
              </p>
            </div>
            <AgentConnect />
          </div>
        </section>

        {/* Repurpose */}
        <section className={ui.section} id="scout" aria-labelledby="repurpose">
          <div className={ui.sectionHead}>
            <p className={ui.eyebrow}>Hardware scout</p>
            <h2 id="repurpose">Repurpose hardware you already have</h2>
            <p>
              Old Kindle, spare phone, a Roomba in the closet? Ask the hardware
              scout which ones are hackable and what they could become.{" "}
              <Link className={ui.linkArrow} href="/templates">
                Browse templates →
              </Link>{" "}
              <Link className={ui.linkArrow} href="/displays/kitchen-calendar">
                Turn an old iPad into a kitchen calendar →
              </Link>
            </p>
          </div>
          <div className={styles.scout}>
            <DemoForm />
          </div>
        </section>

        {/* FAQ */}
        <section className={ui.section} aria-labelledby="faq">
          <div className={ui.sectionHead}>
            <p className={ui.eyebrow}>Questions</p>
            <h2 id="faq">FAQ</h2>
          </div>
          <div className={styles.faq}>
            {faq.map((entry) => (
              <details key={entry.question}>
                <summary>{entry.question}</summary>
                <p>{entry.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <SiteFooter />
    </main>
  );
}

function BoardCard({ row }: { row: MuseBoardRow }) {
  const href = boardPath(row.device.id) ?? `/build/${row.device.id}`;
  return (
    <article className={styles.boardCard}>
      <Link href={href} className={styles.boardLink}>
        <ProductTile deviceId={row.device.id} name={row.device.name} hasPhoto={hasImage(row.device.id)} />
        <span className={styles.boardName}>{row.device.name}</span>
      </Link>
      <div className={ui.pillRow}>
        <span className={row.tier === "full-ui" ? ui.pillAccent : ui.pill}>{plainTierLabel(row.tier) ?? row.tierLabel}</span>
        <span className={ui.pill}>{row.priceLabel}</span>
        <StockPill stock={row.device.stock} deviceId={row.device.id} short />
      </div>
      <p className={styles.boardFeatures}>{featureChips(row).join(" · ") || "Status light and button"}</p>
    </article>
  );
}

function featureChips(row: MuseBoardRow): string[] {
  const f = row.board.features;
  const chips: string[] = [];
  if (row.voiceLabel === "Voice in, text replies") chips.push("Voice in");
  else if (row.voiceLabel) chips.push(row.voiceLabel === "Text replies" ? "Text replies" : "Voice in, no speaker");
  if (f.touch === true) chips.push("Touch");
  if (f.camera === true) chips.push("Camera");
  if (f.air_sensors === true) chips.push("Air sensors");
  if (f.round_display === true) chips.push("Round");
  if (f.battery === "yes") chips.push("Battery");
  if (row.imageLabel === "B&W" || row.imageLabel === "Grayscale") chips.push("E-paper");
  if (f.compute !== undefined) {
    return ["Shell and files", f.compute === "light" ? "Light tasks" : "Server-ready"];
  }
  return chips.slice(0, 3);
}

function homeFaq(cheapest: number, boardCount: number) {
  return [
    {
      question: "What is hackshop?",
      answer:
        "A free, open-source helper for building physical gadgets for AI agents. It picks a board that can do what you want, lists the parts with store links, and gives you build and assembly steps plus a brief your coding agent can follow. It also scouts old hardware you could repurpose.",
    },
    {
      question: "What is Muse?",
      answer: `Muse is Meta's personal AI agent. Its open-source Gadgets SDK turns small off-the-shelf boards into devices Muse can talk through, show things on and control. Hackshop tracks all ${boardCount} supported ESP32 boards and the Raspberry Pi.`,
    },
    {
      question: "Do I need to know how to code?",
      answer:
        "No. Your coding agent (Claude Code, Codex, Cursor or Muse Code) does the typing. You plug in a USB cable, press a button when asked, and pair it in the Muse app.",
    },
    {
      question: "What does it cost?",
      answer: `Boards start at about ${formatUsd(cheapest)}. Hackshop itself is free.`,
    },
    {
      question: "Does hackshop buy anything for me?",
      answer:
        "No. Store links open the store. If your agent helps you buy the parts, it shows you the exact items and total and waits for a clear yes before it checks out. Amazon and eBay checkout is always yours.",
    },
    {
      question: "Can I use it without Muse?",
      answer:
        "Yes. The hardware scout, the templates and the MCP tools work for any hardware project.",
    },
    {
      question: "Where are my builds saved?",
      answer: "In your browser. Sign in to keep them on all your devices.",
    },
  ];
}
