import type { Metadata } from "next";
import Link from "next/link";
import { CardList, Fold } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import { MakerLinks } from "@/components/maker-projects/MakerLinks";
import { EvidenceCard, EvidenceLegend } from "@/components/reverse-engineering/EvidenceCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import type { ReverseEngineeringExample } from "@/lib/core/reverse-engineering";
import { pageMetadata } from "@/lib/page-metadata";
import {
  allReverseEngineeringExamples,
  buildReverseEngineeringHubJsonLd,
  jsonForScript,
} from "@/lib/reverse-engineering-pages";

const DESCRIPTION =
  "A source-linked library of current hardware reverse-engineering projects, exact device targets, recovery warnings, author demos and reusable analysis methods.";

export const metadata: Metadata = pageMetadata(
  "Hardware teardowns & reverse engineering library | Hackshop",
  DESCRIPTION,
  "/reverse-engineering",
);

const examples = allReverseEngineeringExamples();

const EVIDENCE_ORDER = ["reproduced", "documented", "author_demo", "analysis_method"] as const;

const SECTIONS: Array<{
  id: string;
  title: string;
  description: string;
  kinds: Array<ReverseEngineeringExample["evidence"]>;
}> = [
  {
    id: "builds",
    title: "Builds with public code or a guide",
    description: "Check the exact target and the warnings before you change a device.",
    kinds: ["reproduced", "documented"],
  },
  {
    id: "demos",
    title: "Author demos",
    description: "Shown working on real hardware, without enough detail to repeat yet.",
    kinds: ["author_demo"],
  },
  {
    id: "methods",
    title: "Analysis methods",
    description: "Saved firmware and signal files you can inspect yourself.",
    kinds: ["analysis_method"],
  },
];

export default function ReverseEngineeringPage() {
  const jsonLd = buildReverseEngineeringHubJsonLd(examples);
  const kinds = EVIDENCE_ORDER.filter((kind) => examples.some((example) => example.evidence === kind));

  return (
    <main className={`${ui.page} ${catalogue.page}`}>
      <SiteHeader />
      <HashOpen />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }} />
      <div className={`${ui.shell} ${catalogue.shell}`}>
        <header className={catalogue.hero}>
          <p className={ui.eyebrow}>Teardowns &amp; hacks</p>
          <h1>Hardware teardowns and hacks, with sources</h1>
          <p className={catalogue.lede}>
            {examples.length} projects that reuse displays, speakers, appliances and abandoned hubs. Each one says
            which models it covers, what can go wrong and where it was published.
          </p>
          <div className={catalogue.heroActions}>
            <a className={ui.btnPrimary} href="#builds">
              Browse the builds
            </a>
            <Link className={ui.btnSecondary} href="/firmware">
              Firmware playbooks
            </Link>
          </div>
        </header>

        <section aria-label="What the badges mean">
          <EvidenceLegend kinds={kinds} locale="en" />
        </section>

        {SECTIONS.map((section) => {
          const entries = examples.filter((example) => section.kinds.includes(example.evidence));
          return (
            <section className={catalogue.section} id={section.id} aria-labelledby={`${section.id}-title`} key={section.id}>
              <div className={catalogue.head}>
                <h2 id={`${section.id}-title`}>
                  {section.title} <span>{entries.length}</span>
                </h2>
                <p>{section.description}</p>
              </div>
              <CardList
                label={section.title}
                cards={entries.map((example) => (
                  <EvidenceCard example={example} key={example.id} />
                ))}
              />
            </section>
          );
        })}

        <div className={catalogue.section}>
          <MakerLinks locale="en" />
        </div>

        <section className={catalogue.section} aria-label="Notes">
          <div className={catalogue.folds}>
            <Fold level={3} title="Field note, October 14, 2026: one listing, two different boards">
              <p>
                The two $50 photo frames sold under one Amazon listing contain incompatible Rockchip and Allwinner
                boards. They stay separate here. REA&apos;s public showcase contains software cases, not hardware, but
                its corpus does contain three hardware artifacts: an Archer C7 image, a Wii Nunchuk I²C capture and a
                MAX3232E UART capture.
              </p>
            </Fold>
          </div>
          <p className={catalogue.note}>
            Checked October 14, 2026. Sources are linked per entry. See also{" "}
            <Link href="/displays">cheap display designs</Link>. For agent access, use the MCP tool{" "}
            <code>find_reverse_engineering_examples</code> or read <code>hackshop://reverse-engineering/examples</code>.
          </p>
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}
