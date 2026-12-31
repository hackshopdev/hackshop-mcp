import Link from "next/link";
import { CardList, Fold } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { StoreLinkOut } from "@/components/StoreLinkOut";
import { StoreCard } from "@/components/store/StoreCard";
import { TellMyAgent } from "@/components/TellMyAgent";
import ui from "@/components/ui.module.css";
import { hasAffiliateLinks } from "@/lib/affiliate";
import { ASK_AGENT_BADGE, ASK_AGENT_BLURB, ASK_AGENT_TITLE, SITE_URL, STORE_AGENT_PROMPT } from "@/lib/agent-prompts";
import { fetchEbayListingsMany, isEbayConfigured } from "@/lib/ebay";
import { pageMetadata } from "@/lib/page-metadata";
import { commonParts, storeBoards, storeBoardsByGroup } from "@/lib/store";
import { formatUsd } from "@/lib/tools/sources";
import styles from "./store.module.css";

export const revalidate = 3600;

export const metadata = pageMetadata(
  "Store: every board and part for a Muse gadget · Hackshop",
  "Buy the boards and parts for a Muse gadget: seller links for every Muse-supported board and the full parts list for each build.",
  "/store",
);

const FAQ = [
  {
    question: "Does hackshop sell these?",
    answer:
      "No. Hackshop doesn't stock or ship hardware. Every link goes to the seller, Amazon or eBay, and you check out there.",
  },
  {
    question: "Can my agent help me build one?",
    answer:
      "Yes. Use \"Ask my agent to help me build one\". Your agent asks what you want the gadget to do, helps you pick the board, and lists the parts with prices and the total. Before it buys anything it asks \"Place this order for $<total> at <seller>?\" and waits for a clear yes. If a site doesn't allow automated checkout (Amazon and eBay don't), it gives you the links to buy yourself.",
  },
  {
    question: "New or used?",
    answer:
      "Small ESP32 boards are cheap new, so buy those from the seller. Raspberry Pis and mini PCs are often half price used on eBay. Check the listing says it powers on and ships with the board, not just a case.",
  },
  {
    question: "Which USB cable do I need to flash an ESP32?",
    answer:
      "Check the parts list for your board and match its connector. Some boards use USB-C and others use Micro-USB. The cable must carry data. A charge-only cable can power the board without connecting it to your computer.",
  },
];

export default async function StorePage() {
  const groups = storeBoardsByGroup();
  const boards = storeBoards();
  const parts = commonParts();
  const ebayLive = isEbayConfigured();
  const showAffiliateDisclosure = hasAffiliateLinks();
  const listings = ebayLive
    ? await fetchEbayListingsMany(
        Object.fromEntries(boards.map((board) => [board.device_id, board.ebay.query])),
        3,
      )
    : {};

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Boards that run Muse",
      itemListElement: boards.map((board, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: board.name,
        url: board.board_page ?? board.build_page,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ];

  return (
    <main className={`${ui.page} ${catalogue.page}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader />
      <HashOpen />
      <div className={`${ui.shell} ${catalogue.shell}`}>
        <div className={styles.top}>
          <header className={catalogue.hero}>
            <p className={ui.eyebrow}>Parts &amp; sellers</p>
            <h1>Where to buy boards and parts for Muse</h1>
            <p className={catalogue.lede}>
              Every board Muse supports, with a link to buy it and the parts each build needs.
            </p>
            <div className={catalogue.heroActions}>
              <a className={ui.btnPrimary} href="#featured">
                Shop the boards
              </a>
              <Link className={ui.btnSecondary} href="/muse#start">
                Help me pick one
              </Link>
            </div>
            <ul className={styles.trust}>
              <li>Links go straight to the seller</li>
              <li>Hackshop doesn&apos;t sell hardware</li>
              <li>Your agent never buys anything without your OK</li>
            </ul>
            {showAffiliateDisclosure ? (
              <p className={catalogue.note}>
                Some links are affiliate links. If you buy, hackshop may earn a small commission at no cost to you.
              </p>
            ) : null}
          </header>
          <TellMyAgent
            variant="hero"
            prompt={STORE_AGENT_PROMPT}
            surface="store_hero"
            badge={ASK_AGENT_BADGE}
            title={ASK_AGENT_TITLE}
            blurb={ASK_AGENT_BLURB}
            collapsePrompt
          />
        </div>

        <nav className={styles.jump} aria-label="Store sections">
          {groups.map((group) => (
            <a key={group.id} href={`#${group.id}`}>
              {group.title} <span>{group.boards.length}</span>
            </a>
          ))}
          <a href="#parts">Parts</a>
          <a href="#from-meta">From Meta</a>
        </nav>

        {groups.map((group) => (
          <section className={`${catalogue.section} ${styles.group}`} id={group.id} key={group.id} aria-labelledby={`${group.id}-h`}>
            <div className={catalogue.head}>
              <h2 id={`${group.id}-h`}>{group.title}</h2>
              <p>{group.blurb}</p>
            </div>
            <CardList
              label={group.title}
              cards={group.boards.map((board) => (
                <StoreCard
                  key={board.device_id}
                  board={board}
                  listings={listings[board.device_id] ?? null}
                  ebayLive={ebayLive}
                />
              ))}
            />
          </section>
        ))}

        <section className={`${catalogue.section} ${styles.group}`} id="parts" aria-labelledby="parts-h">
          <div className={catalogue.head}>
            <h2 id="parts-h">Parts most builds need</h2>
            <p>Cables, power and storage. Any decent brand works; these are the specs that matter.</p>
          </div>
          <ul className={styles.parts}>
            {parts.map((part) => (
              <li key={part.name}>
                <div>
                  <strong>{part.name}</strong>
                  <span className={ui.muted}>
                    {part.est_price_usd !== null ? `~${formatUsd(part.est_price_usd)} · ` : ""}
                    used by {part.used_by.length} board{part.used_by.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className={catalogue.links}>
                  {part.links.map((link) => (
                    <StoreLinkOut key={link.url} href={link.url} event={{ kind: "part", seller: link.label }}>
                      {link.label}
                    </StoreLinkOut>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${catalogue.section} ${styles.group}`} id="from-meta" aria-labelledby="from-meta-h">
          <div className={catalogue.head}>
            <h2 id="from-meta-h">From Meta</h2>
            <p>Muse hardware Meta makes itself. Nothing to build.</p>
          </div>
          <div className={styles.metaCards}>
            <article className={styles.metaCard}>
              <div className={catalogue.pills}>
                <h3 className={catalogue.title}>Muse Home Link</h3>
                <span className={ui.pillAccent}>Free with Muse</span>
              </div>
              <p>
                Connects Muse to your home Wi-Fi so it can reach compatible devices you already own, or anything you
                build with a local HTTP API. Community-built skills can let Muse turn on a light, control your TV, send a
                document to a printer, and more, depending on your setup.
              </p>
              <p className={catalogue.meta}>
                Included with an active Muse subscription in the United States only, limit one per subscriber.
              </p>
              <div className={catalogue.links}>
                <StoreLinkOut
                  href="https://muse.ai/?settings_tab=general&pane=home-link"
                  event={{ kind: "meta_device", seller: "Meta" }}
                >
                  Order on muse.ai
                </StoreLinkOut>
                <StoreLinkOut
                  href="https://github.com/meta/muse-gadget-sdk/blob/main/skills/README.md"
                  event={{ kind: "meta_device", seller: "Meta" }}
                >
                  Browse the community skills
                </StoreLinkOut>
              </div>
            </article>
            <article className={styles.metaCard}>
              <div className={catalogue.pills}>
                <h3 className={catalogue.title}>Muse on your TV</h3>
                <span className={ui.pill}>Coming soon</span>
              </div>
              <p>An HDMI stick so Muse can put things on the TV.</p>
              <div className={catalogue.links}>
                <StoreLinkOut href="https://gadgets.muse.ai/" event={{ kind: "meta_device", seller: "Meta" }}>
                  See gadgets.muse.ai
                </StoreLinkOut>
              </div>
            </article>
          </div>
        </section>

        <section className={catalogue.section} aria-labelledby="faq-h">
          <div className={catalogue.head}>
            <h2 id="faq-h">Questions</h2>
          </div>
          <div className={catalogue.folds}>
            {FAQ.map((item) => (
              <Fold level={3} title={item.question} key={item.question}>
                <p>{item.answer}</p>
              </Fold>
            ))}
          </div>
          <p className={catalogue.note}>
            Agents: the same data is at <a href={`${SITE_URL}/store.json`}>{SITE_URL}/store.json</a>.
          </p>
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}
