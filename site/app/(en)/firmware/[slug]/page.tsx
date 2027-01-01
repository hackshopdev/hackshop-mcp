import { TeardownExample } from "@/components/use-cases/TeardownExample";
import { storyUpdated } from "@/lib/use-cases/story-trials";
import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { DevicePicture, LeadSplit } from "@/components/editorial/LeadPicture";
import { originalTile } from "@/lib/tile-media";
import { pageMetadata } from "@/lib/page-metadata";
import { MakeThis } from "@/components/uses/MakeThis";
import { AgentPageBar } from "@/components/AgentPageBar";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TellMyAgent } from "@/components/TellMyAgent";
import { ECHO_HUB_FAMILY, ECHO_HUB_PATHS } from "@/lib/firmware-echo-hub";
import {
  allFirmwareSlugs,
  artifactPolicyLabels,
  buildFirmwareAgentPrompt,
  buildFirmwareDescription,
  buildFirmwareDetailJsonLd,
  buildFirmwareFaqs,
  buildFirmwareTitle,
  cloudAfterLabels,
  compatibilityLabels,
  compatibilityNotes,
  formatIsoDate,
  getFirmwarePlaybookBySlug,
  getRelatedFirmwarePlaybooks,
  getRelatedReverseEngineeringForPlaybook,
  highestRisk,
  identifierLabels,
  interventionLabels,
  jsonForScript,
  projectHealthLabels,
  recoveryLevelLabels,
  riskAxisLabels,
  sourceKindLabels,
  targetAllowedValues,
} from "@/lib/firmware-pages";
import type { FirmwareIdentifier, FirmwarePlaybook } from "@/lib/core/firmware";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "../firmware.module.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return allFirmwareSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const playbook = getFirmwarePlaybookBySlug(slug);
  if (!playbook) return {};

  const title = buildFirmwareTitle(playbook);
  const description = buildFirmwareDescription(playbook);
  const path = `/firmware/${playbook.id}`;

  const meta = pageMetadata(title, description, path);
  return {
    ...meta, keywords: playbook.tags,
    openGraph: { ...meta.openGraph, type: "article", modifiedTime: storyUpdated(playbook.id, "firmware", playbook.last_verified) },
  };
}

const ALL_IDENTIFIERS: FirmwareIdentifier[] = [
  "model_number",
  "codename",
  "hardware_revision",
  "soc",
  "sensor",
  "wifi_module",
  "firmware_version",
];

const RISK_KEYS: Array<keyof FirmwarePlaybook["risks"]> = [
  "brick",
  "electrical",
  "physical_safety",
  "privacy_security",
  "warranty_legal",
];

export default async function FirmwarePlaybookDetailPage({ params }: Props) {
  const { slug } = await params;
  const playbook = getFirmwarePlaybookBySlug(slug);
  if (!playbook) notFound();

  const faqs = buildFirmwareFaqs(playbook);
  const jsonLd = buildFirmwareDetailJsonLd(playbook, faqs);
  const relatedPlaybooks = getRelatedFirmwarePlaybooks(playbook, 4);
  const relatedExamples = getRelatedReverseEngineeringForPlaybook(playbook);
  const agentPrompt = buildFirmwareAgentPrompt(playbook);
  const peakRisk = highestRisk(playbook.risks);
  const primaryTarget = playbook.targets[0];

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
          <Link href="/firmware">Firmware playbooks</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{primaryTarget?.marketing_name ?? playbook.title}</span>
        </nav>

        <header className={styles.detailHero}>
          <LeadSplit picture={originalTile(playbook.device_id) ? <DevicePicture deviceId={playbook.device_id} name={primaryTarget?.marketing_name ?? playbook.title} /> : null}>
          <div className={styles.badges}>
            <span className={styles.badge} data-compat={playbook.compatibility}>
              {compatibilityLabels[playbook.compatibility]}
            </span>
            <span className={styles.badge}>{interventionLabels[playbook.intervention]}</span>
            <span className={styles.badge} data-risk={peakRisk}>
              Peak risk: {peakRisk}
            </span>
            <span className={styles.badge}>
              {cloudAfterLabels[playbook.cloud_dependency_after]}
            </span>
          </div>
          <h1>{playbook.title}</h1>
          <p className={styles.lede}>{playbook.summary}</p>
          <div className={styles.metaRow}>
            <span>
              Last verified{" "}
              <time dateTime={playbook.last_verified}>
                {formatIsoDate(playbook.last_verified)}
              </time>
            </span>
            <span>
              Upstream: {projectHealthLabels[playbook.project_health.status]} (checked{" "}
              {formatIsoDate(playbook.project_health.checked_at)})
            </span>
            <span>Playbook ID: {playbook.id}</span>
          </div>
          {playbook.family === ECHO_HUB_FAMILY && (
            <p style={{ margin: "12px 0 0" }}>
              <Link className={styles.cardAction} href={ECHO_HUB_PATHS.en}>
                All Echo models: which are supported →
              </Link>
            </p>
          )}
          </LeadSplit>

          <aside className={styles.humanGateBanner} data-risk={peakRisk}>
            <strong>You run the risky steps yourself</strong>
            <p>
              {compatibilityNotes[playbook.compatibility]} Hackshop never flashes a device for you
              and never hosts firmware files.
            </p>
            <p className={styles.confirmPrompt}>
              Before you start, confirm: &ldquo;{playbook.confirmation_prompt}&rdquo;
            </p>
          </aside>
          <TeardownExample id={playbook.id} source="firmware" locale="en" />
        </header>
        <MakeThis deviceIds={[playbook.device_id]} locale="en" surface="firmware_page" />
        <DeviceUsesLinks deviceIds={[playbook.device_id]} locale="en" />

        <div style={{ margin: "0 0 28px" }}>
          <AgentPageBar
            title={playbook.title}
            pageUrl={`/firmware/${playbook.id}`}
            mcpHint={`check_firmware_compatibility · hackshop://firmware/${playbook.id}`}
            prompt={agentPrompt}
            surface="firmware_playbook_detail"
          />
        </div>

        <div className={styles.layout}>
          <div className={styles.mainCol}>
            <section aria-labelledby="targets-title">
              <h2 className={styles.sectionHeading} id="targets-title">
                Exact models this works on
              </h2>
              {playbook.targets.map((target) => {
                const requiredSet = new Set(target.required_identifiers);
                const rows = ALL_IDENTIFIERS.filter(
                  (identifier) =>
                    requiredSet.has(identifier) ||
                    targetAllowedValues(target, identifier).length > 0,
                );
                return (
                  <div className={styles.targetCard} key={target.marketing_name}>
                    <h3>{target.marketing_name}</h3>
                    <p className={styles.targetNote}>{target.note}</p>
                    <div className={styles.tableWrap}>
                      <table className={styles.specTable}>
                        <tbody>
                          {rows.map((identifier) => {
                            const values = targetAllowedValues(target, identifier);
                            const isRequired = requiredSet.has(identifier);
                            return (
                              <tr key={identifier}>
                                <th scope="row">
                                  {identifierLabels[identifier]}
                                  {isRequired && (
                                    <span className={styles.requiredPill}>Required</span>
                                  )}
                                </th>
                                <td>
                                  {values.length > 0 ? (
                                    values.join(" / ")
                                  ) : (
                                    <span className={styles.unpinned}>
                                      Unpinned — verify exact value against current upstream support
                                      matrix before proceeding (fails closed).
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </section>

            <section aria-labelledby="capabilities-title">
              <h2 className={styles.sectionHeading} id="capabilities-title">
                Capabilities before &amp; after
              </h2>
              <div className={styles.capGrid}>
                <div className={styles.capBox}>
                  <h3>Before</h3>
                  <ul>
                    {playbook.capabilities_before.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className={styles.capBox}>
                  <h3>After ({cloudAfterLabels[playbook.cloud_dependency_after]})</h3>
                  <ul>
                    {playbook.capabilities_after.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            <section className={styles.card} aria-labelledby="prereqs-title">
              <h2 className={styles.sectionHeading} id="prereqs-title">
                Prerequisites
              </h2>
              <ul className={styles.plainList}>
                {playbook.prerequisites.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>

            <section className={styles.card} aria-labelledby="backup-recovery-title">
              <h2 className={styles.sectionHeading} id="backup-recovery-title">
                Backup &amp; recovery plan
              </h2>
              <p className={styles.cardKicker}>
                Backup status: {playbook.backup.required ? "Required before any write" : "Recommended"}
              </p>
              <ul className={styles.plainList}>
                {playbook.backup.artifacts.map((artifact) => (
                  <li key={artifact}>{artifact}</li>
                ))}
              </ul>
              <p className={styles.cardKicker} style={{ marginTop: 18 }}>
                Backup verification checks
              </p>
              <ul className={styles.plainList}>
                {playbook.backup.verification.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ul>
              <p className={styles.cardKicker} style={{ marginTop: 18 }}>
                Recovery path · {recoveryLevelLabels[playbook.recovery.level]}
              </p>
              <p className={styles.targetNote} style={{ marginBottom: 0 }}>
                {playbook.recovery.instructions}
              </p>
              {playbook.recovery.url && (
                <a
                  className={styles.recoveryLink}
                  href={playbook.recovery.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  Read upstream recovery documentation ↗
                </a>
              )}
            </section>

            <section aria-labelledby="steps-title">
              <h2 className={styles.sectionHeading} id="steps-title">
                Playbook stages (human-executed)
              </h2>
              <ol className={styles.stepList}>
                {playbook.steps.map((step, index) => (
                  <li
                    className={styles.stepItem}
                    data-destructive={step.destructive ? "true" : "false"}
                    key={`${step.title}-${index}`}
                  >
                    <div className={styles.stepHead}>
                      <h3>
                        {index + 1}. {step.title}
                      </h3>
                      <span className={step.destructive ? styles.destructiveTag : styles.safeTag}>
                        {step.destructive ? "Human-run destructive step" : "Verification / prep"}
                      </span>
                    </div>
                    <p>{step.instruction}</p>
                    <p className={styles.stepVerify}>
                      <strong>Verify before continuing:</strong> {step.verify}
                    </p>
                  </li>
                ))}
              </ol>
            </section>

            <section className={styles.card} aria-labelledby="validation-title">
              <h2 className={styles.sectionHeading} id="validation-title">
                Post-install validation checks
              </h2>
              <ul className={styles.plainList}>
                {playbook.validation.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="sources-title">
              <h2 className={styles.sectionHeading} id="sources-title">
                Authoritative upstream sources
              </h2>
              <ul className={styles.sourceList}>
                {playbook.sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} rel="noreferrer" target="_blank">
                      {source.filename ?? source.url} ↗
                    </a>
                    <span className={styles.sourceMeta}>
                      {sourceKindLabels[source.kind]} · checked {formatIsoDate(source.checked_at)}
                    </span>
                    {source.sha256 && (
                      <span className={styles.sourceMeta}>
                        SHA-256 <code style={{ overflowWrap: "anywhere" }}>{source.sha256}</code>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p className={styles.policyFoot}>
                Artifact policy: {artifactPolicyLabels[playbook.proprietary_artifacts_policy]}.
                Hackshop does not mirror firmware binaries or bypass upstream provenance checks.
              </p>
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

          <aside className={styles.sideCol} aria-label="Risk assessment and upstream health">
            <section className={styles.card} aria-labelledby="risk-title">
              <h2 className={styles.cardKicker} id="risk-title">
                Independent risk profile
              </h2>
              <div className={styles.riskGrid}>
                {RISK_KEYS.map((axis) => (
                  <div className={styles.riskRow} key={axis}>
                    <span>{riskAxisLabels[axis]}</span>
                    <strong className={styles.riskValue} data-risk={playbook.risks[axis]}>
                      {playbook.risks[axis]}
                    </strong>
                  </div>
                ))}
              </div>
              {(playbook.risks.electrical === "high" ||
                playbook.risks.physical_safety === "high") && (
                <p className={styles.policyFoot} style={{ color: "#ef8f84" }}>
                  High electrical or physical safety hazard: disconnect mains power completely and
                  follow qualified safety procedures before opening the enclosure or attaching a
                  serial adapter.
                </p>
              )}
            </section>

            <section className={styles.card} aria-labelledby="health-title">
              <h2 className={styles.cardKicker} id="health-title">
                Upstream project health
              </h2>
              <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
                {projectHealthLabels[playbook.project_health.status]}
              </p>
              <p className={styles.targetNote} style={{ marginBottom: 8 }}>
                {playbook.project_health.note}
              </p>
              <p className={styles.policyFoot} style={{ marginTop: 0 }}>
                Checked {formatIsoDate(playbook.project_health.checked_at)} · Device ID:{" "}
                <code>{playbook.device_id}</code>
              </p>
            </section>

            {relatedExamples.length > 0 && (
              <section className={styles.card} aria-labelledby="re-cross-title">
                <h2 className={styles.cardKicker} id="re-cross-title">
                  Related reverse-engineering records
                </h2>
                <div className={styles.riskGrid}>
                  {relatedExamples.map((example) => (
                    <Link
                      className={styles.crossLink}
                      href={`/reverse-engineering/${example.id}`}
                      key={example.id}
                    >
                      <strong>{example.title} →</strong>
                      <span>{example.device_name}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>

        <div className={styles.agentWrap}>
          <TellMyAgent
            variant="hero"
            badge="Verify with your agent (MCP)"
            title="Check compatibility & prepare a checklist with MCP"
            blurb="Paste this into Claude, ChatGPT, or an MCP-capable coding agent. It calls check_firmware_compatibility and get_firmware_playbook, fails closed on missing identifiers, and keeps all destructive actions human-run only."
            prompt={agentPrompt}
            surface="firmware_playbook_detail"
          />
        </div>

        {relatedPlaybooks.length > 0 && (
          <section className={styles.relatedSection} aria-labelledby="related-playbooks-title">
            <h2 className={styles.sectionHeading} id="related-playbooks-title">
              Related firmware playbooks
            </h2>
            <div className={styles.relatedGrid}>
              {relatedPlaybooks.map((item) => (
                <Link className={styles.relatedCard} href={`/firmware/${item.id}`} key={item.id}>
                  <span>
                    {compatibilityLabels[item.compatibility]} ·{" "}
                    {interventionLabels[item.intervention]}
                  </span>
                  <strong>{item.title}</strong>
                  <p>{item.targets[0]?.marketing_name ?? item.summary}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
        <RelatedGuides locale="en" from="firmware" device={playbook.device_id} />
      </div>
      <SiteFooter />
    </main>
  );
}
