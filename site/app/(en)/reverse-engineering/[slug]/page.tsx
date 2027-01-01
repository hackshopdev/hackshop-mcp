import { storyUpdated } from "@/lib/use-cases/story-trials";
import { DeviceUses, DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { usesForLibraryPage } from "@/lib/device-uses";
import { StartHere } from "@/components/StartHere";
import { TeardownExample } from "@/components/use-cases/TeardownExample";
import { MakerGuide } from "@/components/maker-projects/MakerGuide";
import { BuildShort } from "@/components/shorts/BuildShort";
import { MakeThis } from "@/components/uses/MakeThis";
import { makerProjects } from "@/lib/maker-projects";
import { IpadMiniDashboard, ipadDashboardSlug } from "@/components/editorial/IpadMiniDashboard";
import { pageMetadata } from "@/lib/page-metadata";
import { LessonInvite } from "@/components/lessons/LessonLinks";
import { BenchProjectGuide } from "@/components/bench/BenchProjectGuide";
import { benchProjects, benchResourceUri } from "@/lib/bench-projects";
import { AgentPageBar } from "@/components/AgentPageBar";
import { TeardownPicture } from "@/components/reverse-engineering/TeardownPicture";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TellMyAgent } from "@/components/TellMyAgent";
import {
  allReverseEngineeringSlugs,
  availabilityLabels,
  buildReverseEngineeringAgentPrompt,
  buildReverseEngineeringDescription,
  buildReverseEngineeringDetailJsonLd,
  buildReverseEngineeringFaqs,
  buildReverseEngineeringSearchLinks,
  buildReverseEngineeringTitle,
  categoryLabels,
  evidenceBoundarySummary,
  evidenceLabels,
  formatDevicePrice,
  formatIsoDate,
  getRelatedFirmwarePlaybooksForExample,
  getRelatedReverseEngineeringExamples,
  getReverseEngineeringExample,
  jsonForScript,
  methodLabels,
  reproducibilityLabels,
  sourceKindLabels,
  useCaseLabels,
} from "@/lib/reverse-engineering-pages";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "./detail.module.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return allReverseEngineeringSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const example = getReverseEngineeringExample(slug);
  if (!example) return {};

  const maker = makerProjects.find(item => item.slug === slug);
  const title = maker?.en.title ?? buildReverseEngineeringTitle(example);
  const description = maker?.en.summary ?? buildReverseEngineeringDescription(example);
  const path = `/reverse-engineering/${example.id}`;

  const project = benchProjects.find((item) => item.slug === slug);
  const meta = pageMetadata(title, description, path);
  return {
    ...meta,
    keywords: example.tags,
    alternates: { ...meta.alternates, ...((project || maker) && { types: { "text/markdown": path + "/brief" } }) },
    openGraph: {
      ...meta.openGraph, type: "article",
      publishedTime: example.published_at ?? undefined,
      modifiedTime: storyUpdated(example.id, "teardown", example.last_verified),
    },
  };
}

export default async function ReverseEngineeringDetailPage({ params }: Props) {
  const { slug } = await params;
  const example = getReverseEngineeringExample(slug);
  if (!example) notFound();

  const project = benchProjects.find((item) => item.slug === slug);
  const maker = makerProjects.find(item => item.slug === slug);
  if (maker) return <>
    <SiteHeader />
    <main className={styles.page}>
      <MakerGuide project={maker} example={example} locale="en" />
      <div className={styles.contained}>
        <MakeThis deviceIds={example.catalog_device_ids} locale="en" surface="library_page" />
        <DeviceUsesLinks deviceIds={example.catalog_device_ids} locale="en" from={`/reverse-engineering/${example.id}`} />
      </div>
      <RelatedGuides locale="en" from="reverse-engineering" device={example.catalog_device_ids[0]} contained />
    </main>
    <SiteFooter />
  </>;
  const faqs = buildReverseEngineeringFaqs(example);
  const jsonLd = buildReverseEngineeringDetailJsonLd(example, faqs);
  const related = getRelatedReverseEngineeringExamples(example, 4);
  const relatedPlaybooks = getRelatedFirmwarePlaybooksForExample(example);
  const searchLinks = buildReverseEngineeringSearchLinks(example);
  const agentPrompt = buildReverseEngineeringAgentPrompt(example);

  return (
    <main className={styles.page}>
      <SiteHeader />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }}
      />
      <div className={styles.shell}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Hackshop</Link>
          <span aria-hidden="true">/</span>
          <Link href="/reverse-engineering">Teardowns &amp; hacks</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{example.device_name}</span>
        </nav>

        <header className={styles.hero}>
          <div className={styles.heroGrid}>
          <div>
          <div className={styles.badges}>
            <span className={styles.badge} data-evidence={example.evidence}>
              {evidenceLabels[example.evidence]}
            </span>
            <span className={styles.badge}>
              {reproducibilityLabels[example.reproducibility]}
            </span>
            <span className={styles.badge} data-risk={example.risk_level}>
              Risk: {example.risk_level}
            </span>
            <span className={styles.badge}>{methodLabels[example.method]}</span>
          </div>
          <h1>{example.title}</h1>
          <p className={styles.deviceLine}>{example.device_name}</p>
          <p className={styles.lede}>{example.summary}</p>
          <TeardownExample id={example.id} locale="en" />
          {example.id === "m5stack-stackchan-muse-body" && (
            <a className={styles.jump} href="#start-here-top">Have the K151 kit? Open the setup checklist ↓</a>
          )}
          <div className={styles.dates}>
            {example.published_at && (
              <span>
                Published{" "}
                <time dateTime={example.published_at}>
                  {formatIsoDate(example.published_at)}
                </time>
              </span>
            )}
            <span>
              Last verified{" "}
              <time dateTime={example.last_verified}>
                {formatIsoDate(example.last_verified)}
              </time>
            </span>
            <span>Category: {categoryLabels[example.category]}</span>
          </div>
          </div>
          <TeardownPicture example={example} />
          </div>
          <aside className={styles.evidenceBanner} data-evidence={example.evidence}>
            <strong>Evidence &amp; repeatability boundary</strong>
            <p>{evidenceBoundarySummary[example.evidence]}</p>
          </aside>
        </header>
        <StartHere path={`/reverse-engineering/${example.id}`} locale="en" placement="top" />
        <MakeThis deviceIds={example.catalog_device_ids} locale="en" surface="library_page" />
        <DeviceUsesLinks deviceIds={example.catalog_device_ids} locale="en" from={`/reverse-engineering/${example.id}`} />
        <BuildShort path={`/reverse-engineering/${example.id}`} locale="en" />

        <LessonInvite locale="en" guide={example.id} />
        {project && <BenchProjectGuide project={project} />}
        {slug === ipadDashboardSlug && <IpadMiniDashboard locale="en" />}

        <div style={{ margin: "0 0 28px" }}>
          <AgentPageBar
            title={example.title}
            pageUrl={`/reverse-engineering/${example.id}`}
            mcpHint={project ? benchResourceUri(project) : `hackshop://reverse-engineering/${example.id}`}
            prompt={agentPrompt}
            surface="reverse_engineering_detail"
          />
        </div>

        <div className={styles.layout}>
          <div className={styles.mainCol}>
            <section className={styles.outcomeBox} aria-labelledby="outcome-title">
              <h2 className={styles.cardHeading} id="outcome-title">
                Documented outcome
              </h2>
              <p>{example.outcome}</p>
            </section>

            <section aria-labelledby="exact-target-title">
              <h2 className={styles.sectionHeading} id="exact-target-title">
                Exact model &amp; revision scope
              </h2>
              <div className={styles.tableWrap}>
                <table className={styles.specTable}>
                  <tbody>
                    <tr>
                      <th scope="row">Device</th>
                      <td>{example.device_name}</td>
                    </tr>
                    <tr>
                      <th scope="row">Exact models / revisions</th>
                      <td>
                        {example.exact_models.length > 0 ? (
                          <ul className={styles.modelList}>
                            {example.exact_models.map((model) => (
                              <li key={model}>{model}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className={styles.unknownNote}>
                            Not published — verify exact hardware against primary sources before attempting.
                          </p>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">Method</th>
                      <td>{methodLabels[example.method]}</td>
                    </tr>
                    <tr>
                      <th scope="row">Evidence level</th>
                      <td>{evidenceLabels[example.evidence]}</td>
                    </tr>
                    <tr>
                      <th scope="row">Repeatability</th>
                      <td>{reproducibilityLabels[example.reproducibility]}</td>
                    </tr>
                    <tr>
                      <th scope="row">Risk rating</th>
                      <td>{example.risk_level}</td>
                    </tr>
                    <tr>
                      <th scope="row">Last verified</th>
                      <td>{formatIsoDate(example.last_verified)}</td>
                    </tr>
                    {example.catalog_device_ids.length > 0 && (
                      <tr>
                        <th scope="row">Catalog IDs</th>
                        <td>{example.catalog_device_ids.join(", ")}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              className={styles.warningCard}
              data-risk={example.risk_level}
              aria-labelledby="warnings-title"
            >
              <h2 id="warnings-title">Backup, recovery &amp; compatibility warnings</h2>
              {example.warnings.length > 0 ? (
                <ul>
                  {example.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : (
                <ul>
                  <li>
                    Match your exact hardware model, board revision, and firmware before modifying any
                    device, and capture a verifiable backup first.
                  </li>
                </ul>
              )}
            </section>

            {example.design_ideas && example.design_ideas.length > 0 && (
              <section aria-labelledby="design-ideas-title">
                <h2 className={styles.sectionHeading} id="design-ideas-title">
                  Design ideas for this hardware
                </h2>
                <div className={styles.ideaGrid}>
                  {example.design_ideas.map((idea) => (
                    <article className={styles.ideaCard} key={idea.title}>
                      <span>{useCaseLabels[idea.use_case]}</span>
                      <h3>{idea.title}</h3>
                      <p>{idea.description}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}

            <DeviceUses uses={usesForLibraryPage(example.id, "en")} locale="en" />

            <section aria-labelledby="sources-title">
              <h2 className={styles.sectionHeading} id="sources-title">
                Primary checked sources
              </h2>
              <ul className={styles.sourceList}>
                {example.sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} rel="noreferrer" target="_blank">
                      {source.label} ↗
                    </a>
                    <span className={styles.sourceMeta}>
                      {sourceKindLabels[source.kind]} · checked {formatIsoDate(source.checked_at)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="faq-title">
              <h2 className={styles.sectionHeading} id="faq-title">
                Frequently asked questions
              </h2>
              <div className={styles.faqList}>
                {faqs.map((item) => (
                  <article className={styles.faqItem} key={item.q}>
                    <h3>{item.q}</h3>
                    <p>{item.a}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <aside className={styles.sideCol} aria-label="Pricing, search links and related playbooks">
            {example.price && (
              <section className={styles.card} aria-labelledby="price-title">
                <h2 className={styles.cardHeading} id="price-title">
                  Checked device-only price
                </h2>
                <p className={styles.priceFigure}>{formatDevicePrice(example.price)}</p>
                <div className={styles.priceMeta}>
                  <span>{example.price.condition === "used" ? "Used device" : "New · device only"}</span>
                  <span>{availabilityLabels[example.price.availability]}</span>
                  <time dateTime={example.price.checked_at}>
                    Checked {formatIsoDate(example.price.checked_at)}
                  </time>
                </div>
                <p className={styles.priceNote}>{example.price.note}</p>
                <a
                  className={styles.sellerLink}
                  href={example.price.source_url}
                  rel="noreferrer"
                  target="_blank"
                >
                  Check seller &amp; variant ↗
                </a>
                <p className={styles.policyFoot}>
                  Hackshop has no checkout and never buys anything for you. Prices are dated
                  device-only observations; accessories, shipping, and tax are extra.
                </p>
              </section>
            )}

            {searchLinks.length > 0 && (
              <section className={styles.card} aria-labelledby="search-links-title">
                <h2 className={styles.cardHeading} id="search-links-title">
                  Find hardware &amp; teardowns
                </h2>
                <div className={styles.searchLinks} style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
                  {searchLinks.map((link) => (
                    <div className={styles.searchLinkItem} key={link.url}>
                      <a href={link.url} rel="noreferrer" target="_blank">
                        {link.label} ↗
                      </a>
                      <p>{link.note}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {relatedPlaybooks.length > 0 && (
              <section className={styles.card} aria-labelledby="playbooks-title">
                <h2 className={styles.cardHeading} id="playbooks-title">
                  Matching firmware playbooks
                </h2>
                <div className={styles.playbookLinks}>
                  {relatedPlaybooks.map((playbook) => (
                    <Link
                      className={styles.playbookLink}
                      href={`/firmware/${playbook.id}`}
                      key={playbook.id}
                    >
                      <strong>{playbook.title} →</strong>
                      <span>{playbook.summary}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className={styles.card} aria-labelledby="tags-title">
              <h2 className={styles.cardHeading} id="tags-title">
                Topics &amp; MCP access
              </h2>
              <div className={styles.tags}>
                {example.tags.map((tag) => (
                  <span className={styles.tag} key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
              <p className={styles.policyFoot}>
                MCP URI: <code>hackshop://reverse-engineering/{example.id}</code>
              </p>
            </section>
          </aside>
        </div>

        <div className={styles.agentWrap}>
          <TellMyAgent
            variant="hero"
            badge="Research with your agent (MCP)"
            title="Research or check this with your agent (MCP)"
            blurb="Paste this into Claude, ChatGPT, or any MCP-capable coding agent to verify exact hardware compatibility, review every backup and recovery warning, and inspect the primary sources."
            prompt={agentPrompt}
            surface="reverse_engineering_detail"
          />
        </div>

        {related.length > 0 && (
          <section className={styles.relatedSection} aria-labelledby="related-title">
            <h2 className={styles.sectionHeading} id="related-title">
              Related reverse-engineering examples
            </h2>
            <div className={styles.relatedGrid}>
              {related.map((item) => (
                <Link
                  className={styles.relatedCard}
                  href={`/reverse-engineering/${item.id}`}
                  key={item.id}
                >
                  <span>
                    {evidenceLabels[item.evidence]} · {methodLabels[item.method]}
                  </span>
                  <strong>{item.title}</strong>
                  <p>{item.device_name}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
        <RelatedGuides locale="en" from="reverse-engineering" device={example.catalog_device_ids[0]} />
      </div>
      <SiteFooter />
    </main>
  );
}
