import { pageMetadata } from "@/lib/page-metadata";
import { ProductTile } from "@/components/ProductTile";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TellMyAgent } from "@/components/TellMyAgent";
import { ECHO_HUB_FAMILY, ECHO_HUB_PATHS } from "@/lib/firmware-echo-hub";
import {
  allFirmwarePlaybooks,
  buildFirmwareHubAgentPrompt,
  buildFirmwareHubJsonLd,
  cloudAfterLabels,
  compatibilityLabels,
  firmwarePlaybooksByFamily,
  highestRisk,
  identifierLabels,
  interventionLabels,
  jsonForScript,
} from "@/lib/firmware-pages";
import type { Metadata } from "next";
import Link from "next/link";
import styles from "./firmware.module.css";

const TITLE = "Firmware playbooks & local control · Hackshop";
const DESCRIPTION =
  "Curated local-control, cloud-replacement, and firmware playbooks with fail-closed hardware checks, required backups, recovery paths, and human-run gates.";

export const metadata: Metadata = pageMetadata(TITLE, DESCRIPTION, "/firmware");

export default function FirmwareHubPage() {
  const playbooks = allFirmwarePlaybooks();
  const families = firmwarePlaybooksByFamily();
  const jsonLd = buildFirmwareHubJsonLd(playbooks);

  return (
    <main className={styles.page}>
      <SiteHeader />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }}
      />
      <div className={styles.shell}>
        <header className={styles.hero}>
          <p className={styles.eyebrow}>Curated firmware &amp; local-control playbooks</p>
          <h1>Reclaim devices without guessing the board revision.</h1>
          <p className={styles.lede}>
            Source-checked playbooks for local protocols, cloud replacement, custom Linux userspace,
            and open firmware. Every playbook prefers the least-invasive compatible path, requires
            exact hardware identifiers, and keeps destructive actions strictly human-run.
          </p>
          <div className={styles.indexLine}>
            <span>{playbooks.length} playbooks</span>
            {families.map((group) => (
              <a href={`#family-${group.family}`} key={group.family}>
                {group.label}
              </a>
            ))}
            <Link href="/reverse-engineering">Teardowns &amp; hacks</Link>
          </div>
        </header>

        <section className={styles.safetyNotice} aria-labelledby="safety-notice-title">
          <h2 id="safety-notice-title">Safety &amp; fail-closed compatibility rules</h2>
          <p>
            Hardware sold under one retail name frequently ships incompatible SoCs, sensors, or
            locked firmware revisions. Hackshop playbooks enforce three hard boundaries:
          </p>
          <ul>
            <li>
              <strong>Fail-closed target matching:</strong> Every required identifier (model number,
              codename, hardware revision, SoC, sensor, Wi-Fi module, or firmware version) must
              match before a playbook is considered compatible. Missing or mismatched values return{" "}
              <code>unknown</code> or <code>unsupported</code>.
            </li>
            <li>
              <strong>Human-run destructive steps only:</strong> Hackshop and its MCP tools never
              execute flash commands or modify device partitions automatically. Back up and verify
              recovery first, then run upstream steps yourself.
            </li>
            <li>
              <strong>No binary redistribution:</strong> Playbooks link only to authoritative
              upstream documentation and repositories—never mirrored vendor blobs or unverified
              binary downloads.
            </li>
          </ul>
        </section>

        {families.map((group) => (
          <section
            className={styles.familySection}
            id={`family-${group.family}`}
            key={group.family}
            aria-labelledby={`family-title-${group.family}`}
          >
            <header className={styles.familyHeader}>
              <div>
                <p className={styles.sectionKicker}>
                  {String(group.playbooks.length).padStart(2, "0")} playbook
                  {group.playbooks.length === 1 ? "" : "s"}
                </p>
                <h2 id={`family-title-${group.family}`}>{group.label}</h2>
              </div>
              {group.family === ECHO_HUB_FAMILY && (
                <Link className={styles.cardAction} href={ECHO_HUB_PATHS.en}>
                  Which Echo models are supported? →
                </Link>
              )}
            </header>

            <div className={styles.cardGrid}>
              {group.playbooks.map((playbook) => {
                const primaryTarget = playbook.targets[0];
                const requiredLabels = [
                  ...new Set(
                    playbook.targets.flatMap((target) =>
                      target.required_identifiers.map((id) => identifierLabels[id]),
                    ),
                  ),
                ];
                const maxRisk = highestRisk(playbook.risks);

                return (
                  <article className={styles.playbookCard} key={playbook.id}>
                    <ProductTile
                      deviceId={playbook.device_id}
                      name=""
                      className={styles.cardPicture}
                      sizes="(max-width: 640px) 92vw, 380px"
                    />
                    <div className={styles.badges}>
                      <span className={styles.badge} data-compat={playbook.compatibility}>
                        {compatibilityLabels[playbook.compatibility]}
                      </span>
                      <span className={styles.badge}>
                        {interventionLabels[playbook.intervention]}
                      </span>
                      <span className={styles.badge} data-risk={maxRisk}>
                        Peak risk: {maxRisk}
                      </span>
                    </div>
                    <h3>
                      <Link href={`/firmware/${playbook.id}`}>{playbook.title}</Link>
                    </h3>
                    {primaryTarget && (
                      <p className={styles.cardTarget}>{primaryTarget.marketing_name}</p>
                    )}
                    <p className={styles.cardSummary}>{playbook.summary}</p>
                    <div className={styles.cardFacts}>
                      <span>
                        <strong>Required IDs:</strong> {requiredLabels.join(", ")}
                      </span>
                      <span>
                        <strong>Cloud after:</strong> {cloudAfterLabels[playbook.cloud_dependency_after]}
                      </span>
                      <span>
                        <strong>Backup:</strong>{" "}
                        {playbook.backup.required ? "Required before write" : "Recommended"}
                      </span>
                    </div>
                    <Link className={styles.cardAction} href={`/firmware/${playbook.id}`}>
                      Open playbook &amp; exact targets →
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        <div className={styles.agentWrap}>
          <TellMyAgent
            variant="hero"
            badge="Check compatibility with MCP"
            title="Check your device with your agent (MCP)"
            blurb="Paste this into Claude, ChatGPT, or an MCP-capable coding agent to run find_firmware_playbooks, check_firmware_compatibility, and get_firmware_playbook before touching your hardware."
            prompt={buildFirmwareHubAgentPrompt()}
            surface="firmware_hub"
          />
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
