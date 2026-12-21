import Link from "next/link";
import { MakeThis } from "@/components/uses/MakeThis";
import {
  ECHO_HUB_CHECKED,
  ECHO_HUB_COPY,
  ECHO_HUB_SOURCES,
  ECHO_NOT_SUPPORTED,
  ECHO_RECOVERY_NOTES,
  ECHO_SHOW_BASE_BUILDS,
  buildEchoHubFaqs,
  buildEchoHubJsonLd,
  buildEchoHubRows,
  type EchoHubSourceRef,
} from "@/lib/firmware-echo-hub";
import {
  cloudAfterLabels,
  compatibilityLabels,
  formatIsoDate,
  jsonForScript,
  riskAxisLabels,
} from "@/lib/firmware-pages";
import type { FirmwarePlaybook } from "@/lib/core/firmware";
import styles from "../firmware.module.css";
import hub from "./echo-hub.module.css";

const S = ECHO_HUB_SOURCES;
const RISK_KEYS: Array<keyof FirmwarePlaybook["risks"]> = [
  "brick",
  "privacy_security",
  "warranty_legal",
  "electrical",
  "physical_safety",
];

function SourceLinks({ sources }: { sources: EchoHubSourceRef[] }) {
  return (
    <>
      {sources.map((source) => (
        <span className={hub.checked} key={source.url}>
          <a href={source.url} rel="noreferrer" target="_blank">
            {source.label?.en ?? source.url} ↗
          </a>{" "}
          (checked {source.checked})
        </span>
      ))}
    </>
  );
}

function Cite({ source, children }: { source: EchoHubSourceRef; children: string }) {
  return (
    <a href={source.url} rel="noreferrer" target="_blank">
      {children}
    </a>
  );
}

/** Body of /firmware/amazon-echo. Server-rendered only: no state, no handlers. */
export function EchoHubContent() {
  const rows = buildEchoHubRows();
  const faqs = buildEchoHubFaqs(rows, "en");
  const jsonLd = buildEchoHubJsonLd(rows, faqs, "en");
  const copy = ECHO_HUB_COPY.en;
  const noneVerified = rows.supported.every((row) => row.compatibility !== "verified");
  const builds = ECHO_SHOW_BASE_BUILDS;

  return (
    <div className={styles.shell}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }}
      />
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link href="/">Hackshop</Link>
        <span aria-hidden="true">/</span>
        <Link href="/firmware">Firmware playbooks</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Amazon Echo custom firmware</span>
      </nav>

      <header className={styles.detailHero}>
        <p className={styles.eyebrow}>Amazon Echo custom firmware · TECHO5 Linux</p>
        <h1>{copy.h1}</h1>
        <p className={styles.lede}>
          {rows.supported.length} Echo models have a Hackshop playbook. {rows.upstreamOnly.length}{" "}
          more are listed by the upstream project, TECHO5, and Hackshop has not checked those. Treat
          every other Echo as unsupported, including the Echo Show 5 3rd gen, the Echo Show 15 and
          the Echo Pop: none was in TECHO5&apos;s device list when it was read on{" "}
          {formatIsoDate(ECHO_HUB_CHECKED)}. Match the model number on the label, not the product
          name.
        </p>
        <aside className={styles.humanGateBanner} data-risk="high">
          <strong>High brick risk · destructive steps are human-run only</strong>
          <p>
            Unlocking an Echo uses bootloader exploits and can leave it unable to boot. Hackshop and
            its MCP tools never run a flash command, and Hackshop does not host firmware files.{" "}
            {noneVerified
              ? "No Echo playbook is rated Verified: Hackshop has not run these installs itself. The ratings below rest on the upstream project's reports and on Hackshop's reading of its documents."
              : "Check each playbook's rating before relying on it."}
          </p>
        </aside>
        <div className={hub.jump}>
          <a href="#find-model">Find your model number</a>
          <a href="#supported">Supported models</a>
          <a href="#not-supported">Not supported</a>
          <a href="#risk">Risk</a>
          <a href="#recovery">Going back</a>
          <a href="#faq">FAQ</a>
        </div>
      </header>
      <MakeThis projects={["old-echo-muse-speaker"]} locale="en" surface="firmware_page" boardName={null} />

      <section className={hub.section} id="find-model" aria-labelledby="find-model-title">
        <h2 className={styles.sectionHeading} id="find-model-title">
          Find your Echo&apos;s exact model number
        </h2>
        <p>
          The model number is printed on the bottom of the device. It is also in the Alexa app,
          under the device&apos;s settings. That is where the upstream{" "}
          <Cite source={S.gettingStarted}>getting started guide</Cite> says to look, and it is the
          only identifier this page matches on.
        </p>
        <ul className={styles.plainList}>
          <li>
            The product name is not enough. The Echo Show 8 1st gen (C7H6N3) and 2nd gen (A8H3N2)
            look almost the same. Upstream says the label tells them apart where a seller&apos;s
            listing, the serial number or the box may not.
          </li>
          <li>
            C76N8S is the model number{" "}
            <Cite source={S.amazonShow5}>Amazon&apos;s compliance page</Cite> gives for the Echo
            Show 5 (2nd Gen). Amazon lists the same number for the Kids edition. TECHO5&apos;s
            documents do not mention the Kids edition and Hackshop has not checked it.
          </li>
          <li>
            If the model number on your device is in neither table below, treat the device as
            unsupported.
          </li>
        </ul>
      </section>

      <section className={hub.section} id="supported" aria-labelledby="supported-title">
        <h2 className={styles.sectionHeading} id="supported-title">
          Echo models with a Hackshop playbook
        </h2>
        <p>
          Each row links to the playbook for that exact model: identifiers, backups, recovery and
          the human-run stages.
        </p>
        <div className={styles.tableWrap}>
          <table className={hub.matrix}>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Model number</th>
                <th scope="col">Codename</th>
                <th scope="col">Hackshop rating</th>
                <th scope="col">Upstream status</th>
                <th scope="col">Playbook</th>
              </tr>
            </thead>
            <tbody>
              {rows.supported.map((row) => (
                <tr key={row.slug}>
                  <th scope="row">{row.name}</th>
                  <td className={hub.mono}>{row.modelNumbers.join(" / ")}</td>
                  <td className={hub.mono}>{row.codenames.join(" / ")}</td>
                  <td>
                    <span className={styles.badge} data-compat={row.compatibility}>
                      {compatibilityLabels[row.compatibility]}
                    </span>
                    <span className={hub.checked}>
                      Playbook last verified {row.lastVerified}
                    </span>
                  </td>
                  <td>
                    {row.upstream ? (
                      <>
                        &ldquo;{row.upstream.status}&rdquo;
                        <span className={hub.checked}>
                          TECHO5 README, checked {row.upstream.sources[0]?.checked}
                        </span>
                      </>
                    ) : (
                      "Not matched to an upstream row"
                    )}
                  </td>
                  <td>
                    <Link href={row.href.en}>Open the {row.upstream?.name.en ?? row.name} playbook →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={hub.note}>
          &ldquo;Hackshop rating&rdquo; is Hackshop&apos;s own evidence label for the playbook.
          &ldquo;Upstream status&rdquo; is the Status cell of the device table in the{" "}
          <Cite source={S.readme}>TECHO5 README</Cite>, quoted as written. Where the two differ,
          Hackshop keeps the stricter one.
        </p>

        <div className={hub.upstreamOnly} id="upstream-only">
          <h3>Listed by TECHO5, no Hackshop playbook</h3>
          <p>
            Listed by the upstream project; Hackshop has no playbook and has not checked it. These
            rows repeat what the upstream documents said on {formatIsoDate(ECHO_HUB_CHECKED)}. They
            are not a Hackshop compatibility rating, and they have no link because there is nothing
            of ours to link to.
          </p>
          <div className={styles.tableWrap}>
            <table className={hub.matrix}>
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">Model number</th>
                  <th scope="col">Codename</th>
                  <th scope="col">Upstream status</th>
                  <th scope="col">What upstream says is different</th>
                  <th scope="col">Source</th>
                </tr>
              </thead>
              <tbody>
                {rows.upstreamOnly.map((row) => (
                  <tr key={row.modelNumber}>
                    <th scope="row">
                      {row.name.en} ({row.year})
                    </th>
                    <td className={hub.mono}>{row.modelNumber}</td>
                    <td className={hub.mono}>{row.codename}</td>
                    <td>&ldquo;{row.status}&rdquo;</td>
                    <td>{row.note?.en ?? "Nothing noted here."}</td>
                    <td>
                      <SourceLinks sources={row.sources} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className={hub.section} id="not-supported" aria-labelledby="not-supported-title">
        <h2 className={styles.sectionHeading} id="not-supported-title">
          Echo models that are not supported
        </h2>
        <p>
          None of these has a Hackshop playbook, and none is in TECHO5&apos;s device list. Product
          names follow <Cite source={S.amazonLineup}>Amazon&apos;s own list of Echo devices</Cite>.
        </p>
        <div className={styles.tableWrap}>
          <table className={hub.matrix}>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Why</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {ECHO_NOT_SUPPORTED.map((entry) => (
                <tr key={entry.name.en}>
                  <th scope="row">{entry.name.en}</th>
                  <td>{entry.reason.en}</td>
                  <td>
                    <SourceLinks sources={entry.sources} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={hub.note}>
          &ldquo;Not in TECHO5&apos;s device list&rdquo; means the model was absent from the README
          device table when it was read on {formatIsoDate(ECHO_HUB_CHECKED)}. It says nothing about
          other projects, and it is not a claim that nobody has ever unlocked that model.
        </p>
      </section>

      <section className={hub.section} id="what-changes" aria-labelledby="what-changes-title">
        <h2 className={styles.sectionHeading} id="what-changes-title">
          What the firmware replaces and what works
        </h2>
        <p>
          TECHO5 replaces Fire OS and Alexa with a small Alpine Linux image and one background
          program, according to its <Cite source={S.readme}>README</Cite>. Upstream says the result
          uses no Alexa, no Amazon account and no Amazon cloud, so Amazon shopping and Alexa skills
          are gone. The device becomes a voice and display endpoint for your own setup, such as
          Home Assistant. Upstream also offers optional voice services from third parties that need
          your own key.
        </p>
        <p>What each Hackshop playbook records for the device after the install:</p>
        <ul className={styles.plainList}>
          {rows.supported.map((row) => (
            <li key={row.slug}>
              <strong>{row.upstream?.name.en ?? row.name}:</strong>{" "}
              {row.playbook.capabilities_after.join(", ")}.{" "}
              {cloudAfterLabels[row.playbook.cloud_dependency_after]}.
            </li>
          ))}
        </ul>
        <p className={hub.note}>
          What works differs by model and changes with each upstream release. Read the playbook and
          the upstream notes for your model before deciding.
        </p>
      </section>

      <section className={hub.section} id="risk" aria-labelledby="risk-title">
        <h2 className={styles.sectionHeading} id="risk-title">
          The risk
        </h2>
        <ul className={styles.plainList}>
          <li>
            The unlock uses bootloader exploits. The upstream{" "}
            <Cite source={S.gettingStarted}>getting started guide</Cite> warns that it can brick the
            device, voids whatever warranty is left and wipes the device&apos;s data. It tells
            readers to use a unit they can afford to lose.
          </li>
          <li>Upstream describes TECHO5 as a hobby project, not a product.</li>
          <li>
            Stock firmware can be too new. Upstream says a new Echo Show 5 1st gen may ship with
            firmware its unlock does not support, and that the Echo Dot 5th gen install stops on
            newer builds.
          </li>
          <li>
            The Echo Spot unlock supports three Fire OS versions only: 5.5.6.9, 5.5.5.2 and 5.5.3.4.
            The <Cite source={S.gettingStarted}>getting started guide</Cite> says to let a Spot on
            an older version update first.
          </li>
          <li>
            The <Cite source={S.install}>install guide</Cite> describes the Echo Show unlock as a
            separate exploit that includes a shorting trick to reach the boot ROM mode. The{" "}
            <Cite source={S.dot}>TECHO5 Dot README</Cite> says the Echo 2nd gen, Echo Dot 3rd gen
            and Echo Dot 4th gen need wires soldered to pads on the board. The Echo Dot 5th gen
            also needs access to the board: USB is connected to the 3×3 test pads under its rubber
            foot.
          </li>
          <li>
            On the Echo Show models, the{" "}
            <Cite source={S.installAthena}>Show 8 2nd gen install guide</Cite> says the USB serial
            console has no password, so anyone who can plug in a cable gets full control of the
            device.
          </li>
        </ul>
        <p className={hub.note}>
          Hackshop&apos;s own risk ratings, the same on every Echo playbook unless a range is shown:{" "}
          {RISK_KEYS.map((axis) => {
            const values = [...new Set(rows.supported.map((row) => row.playbook.risks[axis]))];
            return `${riskAxisLabels[axis]}: ${values.join(" to ")}`;
          }).join(" · ")}
          . Destructive actions are human-run only on all of them.
        </p>
      </section>

      <section className={hub.section} id="recovery" aria-labelledby="recovery-title">
        <h2 className={styles.sectionHeading} id="recovery-title">
          Going back: what the upstream documents actually cover
        </h2>
        <p>
          The way back is different for each model, and for some models the documents stop short of
          stock Alexa. Hackshop has not tested any of these routes.
        </p>
        <ul className={styles.plainList}>
          {ECHO_RECOVERY_NOTES.map((note) => (
            <li key={note.modelNumbers.join("-")}>
              {note.text.en}
              <SourceLinks sources={note.sources} />
            </li>
          ))}
          <li>
            Models without a Hackshop playbook have their own upstream notes on going back. Hackshop
            has not checked them.
          </li>
          <li>
            If an unlock fails before TECHO5 is installed, upstream points to the unbrick section of
            that unlock&apos;s forum thread and warns against improvising with bootloader images.
          </li>
        </ul>
        <p className={hub.note}>
          None of the documents read for this page says whether Alexa works normally after a return
          to Fire OS. Treat the install as one-way unless you hold backups you have read back on a
          second machine.
        </p>
      </section>

      <section className={hub.section} id="lineage-build" aria-labelledby="lineage-build-title">
        <h2 className={styles.sectionHeading} id="lineage-build-title">
          Echo Show 5 and Show 8 1st gen: the LineageOS build matters
        </h2>
        <p>
          On these three models the TECHO5 installer expects the device to be running LineageOS
          18.1, and only one build of it. The <Cite source={S.install}>install guide</Cite> asks
          for the {builds.buildDate} build and says the {builds.unsupportedDate} builds run a
          different kernel and are not supported yet. The newest build is the wrong one.
        </p>
        <div className={styles.tableWrap}>
          <table className={hub.matrix}>
            <thead>
              <tr>
                <th scope="col">Model number</th>
                <th scope="col">Codename</th>
                <th scope="col">Build upstream asks for ({builds.buildDate})</th>
                <th scope="col">Not supported yet ({builds.unsupportedDate})</th>
              </tr>
            </thead>
            <tbody>
              {builds.boards.map((board) => (
                <tr key={board.codename}>
                  <th scope="row" className={hub.mono}>{board.modelNumber}</th>
                  <td className={hub.mono}>{board.codename}</td>
                  <td className={hub.mono}>{board.supported}</td>
                  <td className={hub.mono}>{board.unsupported}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={hub.note}>
          The version numbers of the {builds.unsupportedDate} builds come from the{" "}
          <Cite source={S.gettingStarted}>getting started guide</Cite>; the install guide gives
          only their date and kernel. Kernel the install guide expects:{" "}
          <code>{builds.kernel}</code>. Checked{" "}
          {formatIsoDate(ECHO_HUB_CHECKED)}; upstream may have moved on since, so read the guide
          again before you start.
        </p>
      </section>

      <section className={hub.section} id="faq" aria-labelledby="faq-title">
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

      <section className={hub.section} id="sources" aria-labelledby="sources-title">
        <h2 className={styles.sectionHeading} id="sources-title">
          Sources and dates checked
        </h2>
        <ul className={styles.sourceList}>
          {Object.values(ECHO_HUB_SOURCES).map((source) => (
            <li key={source.url}>
              <a href={source.url} rel="noreferrer" target="_blank">
                {source.label.en} ↗
              </a>
              <span className={styles.sourceMeta}>checked {formatIsoDate(source.checked)}</span>
            </li>
          ))}
        </ul>
        <p className={styles.policyFoot}>
          Every statement about TECHO5 on this page was read from these documents on the date
          shown. Each playbook lists its own sources and the dates they were checked. Hackshop
          links to upstream documents only and does not mirror firmware files.
        </p>
      </section>

      <Link className={hub.back} href="/firmware">
        ← All firmware playbooks
      </Link>
    </div>
  );
}
