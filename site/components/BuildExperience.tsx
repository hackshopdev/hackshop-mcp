"use client";

import { GalleryDeviceCover } from "./gallery/GalleryDeviceCover";
import { WaveshareModelCheck, waveshareModel } from "./WaveshareModelCheck";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import type { BuildPlan, BuildPlanPart, BuildPlanStep } from "@/lib/build-plan/types";
import { buildGuide, guideEffort, modelReferenceLabel, pairingPath } from "@/lib/build-guide";
import { track } from "@/lib/analytics";
import { shoppingListText } from "@/lib/projects/build";
import { sellerCapacity, sellerSelection } from "@/lib/store-links";
import { AgentHandoff } from "./AgentHandoff";
import { AgentPageBar } from "./AgentPageBar";
import { CopyButton } from "./CopyButton";
import { ASK_AGENT_TITLE, buildPlanToolHint, buildWithAgentPrompt } from "@/lib/agent-prompts";
import type { Difficulty } from "@/lib/ui/difficulty";
import { plainTierLabel } from "@/lib/ui/labels";
import { boardAndTotalLabel } from "@/lib/ui/price";
import { DifficultyBadge } from "./DifficultyBadge";
import { EmailBuildChecklist } from "./EmailBuildChecklist";
import { NextStepBar, type NextStepItem } from "./NextStepBar";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TellMyAgent } from "./TellMyAgent";
import { SharePublic } from "@/components/SharePublic";
import { StartBuildButton } from "./StartBuildButton";
import styles from "./build.module.css";

export function BuildExperience({
  plan,
  difficulty,
  boardHref,
  has3dModel = false,
  seeInside,
  guides,
  makeThis,
  firstCheck,
}: {
  plan: BuildPlan;
  firstCheck?: React.ReactNode;
  difficulty?: Difficulty;
  boardHref?: string | null;
  has3dModel?: boolean;
  /** Server-rendered "See inside" section (exploded 3D model). */
  seeInside?: React.ReactNode;
  /** Server-rendered build guide cards. */
  guides?: React.ReactNode;
  /** Server-rendered links to the /uses projects this board makes. */
  makeThis?: React.ReactNode;
}) {
  const guide = buildGuide(plan, boardHref);
  const tier = plainTierLabel(plan.tier_label);
  const price = guide.research ? plan.est_cost_label : boardAndTotalLabel(plan.est_cost_label, estimatedTotal(plan));
  const nextSteps = buildNextSteps(plan, guide, has3dModel);
  return (
    <main className={styles.page}>
      <SiteHeader cta={null} />
      <div className={styles.shell}>

        <header className={styles.hero}>
          <div>
            <p className={styles.breadcrumb}>
              <Link href={guide.directory.href}>{guide.directory.name}</Link> /{" "}
              <Link href={guide.hardwareHref}>{plan.name}</Link> / {guide.label}
            </p>
            <h1>{guide.heading}</h1>
            <WaveshareModelCheck deviceId={plan.device_id} locale="en" surface="build" firstCheck={firstCheck} />
            <EffortLine plan={plan} difficulty={difficulty} firstCheck={waveshareModel(plan.device_id) ? null : firstCheck} />
            <p className={styles.summary}>{plan.summary}</p>
            {guide.research && plan.warnings.map(warning => (
              <p key={warning} className={styles.warning}>{warning}</p>
            ))}
            <GalleryDeviceCover deviceId={plan.device_id} name={plan.name} large />
            <div className={styles.pillRow}>
              {tier ? <span className={styles.pill}>{tier}</span> : null}
              {price ? <span className={styles.pill}>{price}</span> : null}
            </div>
            <div className={styles.actions} style={{ marginTop: 18 }}>
              <TellMyAgent
                prompt={buildWithAgentPrompt({ name: plan.name, deviceId: plan.device_id })}
                surface="build_page"
                label={ASK_AGENT_TITLE}
              />
              <SharePublic path={`/build/${plan.device_id}`} label="Share build guide" />
              <Link href={`/devices/${plan.device_id}#reviews`}>Owner reviews</Link>
              <a className={styles.secondaryButton} href={plan.urls.build_md}>
                Download build.md
              </a>
            </div>
          </div>
          <PartsPreview plan={plan} />
        </header>
        {makeThis}

        {seeInside}

        <div style={{ margin: "24px 0" }}>
          <EmailBuildChecklist
            deviceId={plan.device_id}
            deviceName={plan.name}
            kind={guide.kind}
            uiSurface="build_page"
          />
        </div>

        <div className={styles.contentGrid}>
          <ProgressRail plan={plan} />
          <div className={styles.stepStack}>
            {plan.steps.map((step, index) => (
              <StepCard key={step.id} plan={plan} step={step} index={index} />
            ))}
            <AgentHandoff plan={plan} />
            <SourcesPanel plan={plan} />
          </div>
        </div>

        <div style={{ margin: "28px 0 0" }}>
          <AgentPageBar
            title={plan.name}
            pageUrl={`/build/${plan.device_id}`}
            mcpHint={buildPlanToolHint(plan.device_id)}
            prompt={buildWithAgentPrompt({ name: plan.name, deviceId: plan.device_id })}
            surface="build_page"
          />
        </div>

        {guides}

        <NextStepBar
          eyebrow="Next steps"
          heading="More for this build"
          items={nextSteps}
        />
      </div>
      <SiteFooter />
    </main>
  );
}

function buildNextSteps(plan: BuildPlan, guide: ReturnType<typeof buildGuide>, has3dModel: boolean): NextStepItem[] {
  const items: NextStepItem[] = [];

  if (plan.device_id === "apple-ipad-mini-4") {
    items.push({
      eyebrow: "First project",
      title: "Make a kitchen calendar",
      description: "Try the family calendar in Safari before deciding where to put the iPad.",
      href: "/displays/kitchen-calendar#build",
      cta: "Follow the guide",
    });
  }

  const devicePage = guide.hardwareHref.startsWith("/devices/");
  items.push({
    eyebrow: devicePage ? "Device details" : "Board details",
    title: `${plan.name} specs & limits`,
    description: "Check the model and its capabilities against what your project needs.",
    href: devicePage ? `${guide.hardwareHref}#specs` : guide.hardwareHref,
    cta: "Check the specs",
  });

  if (guide.research) {
    const reference = plan.steps.find(step => step.id === "research")?.links[0];
    // The reference is already in the research step. When a project and a
    // model are available, reserve the last of the three cards for the model.
    if (reference?.url.startsWith("https://") && (!has3dModel || items.length < 2)) {
      const url = new URL(reference.url);
      const playbook = url.origin === "https://www.hackshop.dev" && url.pathname.startsWith("/firmware/");
      items.push({
        eyebrow: "Compatibility",
        title: playbook ? reference.label : `Check the reference on ${hostLabel(reference.url)}`,
        description: "Match your exact model and revision before making changes.",
        href: playbook ? url.pathname : reference.url,
        external: !playbook,
        cta: playbook ? "Read the playbook" : "Open the source",
      });
    }
  } else if (plan.platform_id === "muse-esp32") {
    items.push({
      eyebrow: "Flashing helper",
      title: "ESP32 USB Port Finder",
      description: "Identify your COM or /dev/cu.* port and install CP210x, CH340, or CH342 drivers.",
      href: "/tools/esp32-port-finder",
      cta: "Find USB port",
    });
  } else {
    items.push({
      eyebrow: "Hardware & parts",
      title: "Shop boards & parts",
      description: "Compare sellers, accessories and used hardware listings.",
      href: "/store",
      cta: "Open store",
    });
  }

  if (has3dModel) {
    items.push({
      eyebrow: "3D assembly",
      title: "Inspect the exploded 3D view",
      description: `See inside the ${plan.name} with labeled components, connectors, and outer dimensions.`,
      href: `/models/${plan.device_id}`,
      cta: "Open 3D model",
    });
  } else if (!guide.research) {
    items.push({
      eyebrow: "Compare boards",
      title: "Compare all Muse boards",
      description: "Compare ESP32 boards and Linux boxes by price, voice, camera, and difficulty, and see every board on the SDK list.",
      href: "/muse",
      cta: "Compare boards",
    });
  }

  return items.slice(0, 3);
}

function EffortLine({ plan, difficulty, firstCheck }: { plan: BuildPlan; difficulty?: Difficulty; firstCheck?: React.ReactNode }) {
  const research = plan.steps.find(step => step.id === "research");
  return (
    <div className={styles.effort} data-effort-line>
      <p className={styles.effortText}>{guideEffort(plan)}</p>
      {firstCheck && <p className={styles.task}>{firstCheck}</p>}
      <div className={styles.effortActions}>
        <StartBuildButton
          className={styles.primaryButton}
          deviceId={plan.device_id}
          source="build_page"
        />
        <a className={styles.secondaryButton} href="#agent-handoff">Get the agent brief</a>
        <a className={styles.effortLink} href={`#step-${research?.id ?? plan.steps[0]?.id ?? "parts"}`}>
          {research ? "Check model references" : "View the steps"} ↓
        </a>
      </div>
      <p className={styles.checklistHint}>{research ? "Save a model checklist and record what you try." : "Save the parts list and check off setup steps."} No account needed.</p>
      {difficulty ? <DifficultyBadge difficulty={difficulty} showWhy /> : null}
    </div>
  );
}

function PartsPreview({ plan }: { plan: BuildPlan }) {
  const firstParts = plan.parts.slice(0, 4);
  return (
    <aside className={styles.heroPanel} aria-label="Parts preview">
      <h2>{plan.platform_id ? "What you need" : "Check your device"}</h2>
      <div className={styles.partsPreview}>
        {firstParts.map((part) => (
          <div className={styles.partPreviewRow} key={part.id}>
            <div>
              <div className={styles.partTitle}>
                {part.qty} × {part.name}
              </div>
              <div className={styles.muted}>{part.required ? "Required" : "Optional"} · {part.note}</div>
            </div>
            <PartLink plan={plan} part={part} compact />
          </div>
        ))}
      </div>
      <div className={styles.actions}>
        <CopyButton
          className={styles.copyButton}
          text={shoppingListText(plan)}
          label="Copy shopping list"
          onCopied={() => track("parts_list_copied", { device_id: plan.device_id })}
        />
        {plan.parts.some(part => part.required && part.kind === "part") && estimatedTotal(plan) !== null ? (
          <span className={styles.muted}>About ${estimatedTotal(plan)} for the required parts</span>
        ) : null}
      </div>
      <p className={styles.muted} style={{ margin: "12px 0 0" }}>
        {plan.shopping_list?.board_price_checked && `Board price checked ${plan.shopping_list.board_price_checked}. `}
        Hackshop never buys for you. Links open the store.
      </p>
    </aside>
  );
}

function ProgressRail({ plan }: { plan: BuildPlan }) {
  return (
    <aside className={styles.rail} aria-label="Build steps">
      {plan.steps.map((step, index) => (
        <a key={step.id} href={`#step-${step.id}`}>
          <span>{index + 1}. {step.title}</span>
        </a>
      ))}
      <a href="#agent-handoff">Agent handoff</a>
    </aside>
  );
}

function StepCard({
  plan,
  step,
  index,
}: {
  plan: BuildPlan;
  step: BuildPlanStep;
  index: number;
}) {
  return (
    <section id={`step-${step.id}`} className={styles.stepCard}>
      <div className={styles.stepHeader}>
        <span className={styles.stepNumber}>{index + 1}</span>
        <div>
          <h2>{step.title}</h2>
          <p className={styles.muted}>{step.why}</p>
        </div>
      </div>

      {step.id === "parts" ? <PartsList plan={plan} /> : null}
      {step.id === "try" && plan.try_saying.length > 0 ? (
        <div className={styles.quoteGrid}>
          {plan.try_saying.map((prompt) => (
            <span className={styles.quoteChip} key={prompt}>
              “{prompt}”
            </span>
          ))}
        </div>
      ) : step.id === "parts" ? null : (
        <div className={styles.markdown}>
          <ReactMarkdown>{step.body_md}</ReactMarkdown>
        </div>
      )}

      {step.commands.length > 0 ? (
        <div className={styles.codeBlock}>
          <pre>
            <code>{step.commands.join("\n")}</code>
          </pre>
          <CopyButton className={styles.copyButton} text={step.commands.join("\n")} label="Copy commands" />
        </div>
      ) : null}

      {step.id === "print" ? <PrintPanel plan={plan} step={step} /> : null}

      {step.links.length > 0 && step.id !== "print" && step.id !== "parts" ? (
        <div className={styles.linkRow}>
          {step.links.map((link) => (
            <a className={styles.smallButton} href={pairingPath(link.url, "en") ?? link.url} key={`${link.label}-${link.url}`}>
              {step.id === "research" ? modelReferenceLabel(link) : link.label}
            </a>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function PartsList({ plan }: { plan: BuildPlan }) {
  return (
    <div>
      <div className={styles.partsTable}>
        {plan.parts.map((part) => (
          <article className={styles.partCard} key={part.id}>
            <div>
              <div className={styles.partTitle}>
                {part.qty} × {part.name}
              </div>
              <div className={styles.pillRow} style={{ margin: "6px 0" }}>
                <span className={styles.pill}>{part.required ? "Required" : "Optional"}</span>
                <span className={styles.pill}>{!plan.platform_id && part.kind === "board" ? "device" : part.kind}</span>
              </div>
              <p className={styles.muted}>{part.note}</p>
              {part.kind === "printed" ? <PrintedDownloads plan={plan} /> : null}
            </div>
            <PartLink plan={plan} part={part} />
          </article>
        ))}
      </div>
      <div className={styles.actions}>
        <CopyButton
          className={styles.copyButton}
          text={shoppingListText(plan)}
          label="Copy shopping list"
          onCopied={() => track("parts_list_copied", { device_id: plan.device_id })}
        />
        <span className={styles.muted}>Hackshop never buys for you. Links open the store.</span>
      </div>
    </div>
  );
}

function PartLink({
  plan,
  part,
  compact,
}: {
  plan: BuildPlan;
  part: BuildPlanPart;
  compact?: boolean;
}) {
  const url = part.buy_url ?? part.search_url;
  if (!url) return <span className={styles.muted}>{compact ? "Print" : "Use print files"}</span>;
  if (part.kind === "printed") {
    return (
      <a
        className={compact ? styles.smallButton : styles.secondaryButton}
        href={url} download
        onClick={() => track("stand_downloaded", { device_id: plan.device_id, format: "stl" })}
      >
        STL file
      </a>
    );
  }
  const host = hostLabel(url);
  const capacity = part.kind === "board" ? sellerCapacity(plan.device_id) : undefined;
  const hint = part.kind === "board" && sellerSelection(plan.device_id, "en");
  const label = part.buy_url ? hint ? `View at ${host}` : `Buy from ${host}` : `Find on ${host}`;
  const options = capacity ? [[url, capacity.primary], [capacity.url, capacity.alternate]] : [[url, label]];
  return options.map(([href, text]) => (
    <a
      key={href}
      className={compact ? styles.smallButton : styles.secondaryButton}
      href={href}
      target="_blank"
      rel="noreferrer"
      data-shop-device={plan.device_id} data-shop-kind={part.kind}
      onClick={() => track("part_link_clicked", { device_id: plan.device_id, kind: part.kind })}
    >
      {text}
    </a>
  ));
}

function PrintedDownloads({ plan }: { plan: BuildPlan }) {
  const printStep = plan.steps.find((step) => step.id === "print");
  if (!printStep) return null;
  return (
    <div className={styles.linkRow}>
      {printStep.links
        .filter((link) => /STL|STEP/i.test(link.label))
        .map((link) => (
          <a
            className={styles.smallButton}
            href={link.url}
            key={link.url}
            onClick={() =>
              track("stand_downloaded", {
                device_id: plan.device_id,
                format: link.label.toLowerCase().includes("step") ? "step" : "stl",
              })
            }
          >
            {link.label.includes("STEP") ? "STEP" : "STL"}
          </a>
        ))}
    </div>
  );
}

function PrintPanel({ plan, step }: { plan: BuildPlan; step: BuildPlanStep }) {
  const svg = step.links.find((link) => link.label.includes("SVG"));
  return (
    <div className={styles.stepStack}>
      {svg ? (
        <div className={styles.svgPreview}>
          <img src={svg.url} alt={`${plan.name} stand preview`} />
        </div>
      ) : null}
      <div className={styles.linkRow}>
        {step.links.map((link) => (
          <a
            className={styles.smallButton}
            href={link.url}
            key={link.url}
            onClick={() => {
              if (/STL|STEP|fab\.json/i.test(link.label)) {
                track("stand_downloaded", {
                  device_id: plan.device_id,
                  format: link.label.toLowerCase().includes("step")
                    ? "step"
                    : link.label.toLowerCase().includes("fab")
                      ? "fab"
                      : "stl",
                });
              }
            }}
          >
            {link.label}
          </a>
        ))}
        <a className={styles.smallButton} href="https://jlc3dp.com/" target="_blank" rel="noreferrer">
          JLC3DP
        </a>
        <a className={styles.smallButton} href="https://craftcloud3d.com/" target="_blank" rel="noreferrer">
          Craftcloud
        </a>
      </div>
      <p className={styles.muted}>Read fab.json before ordering; print-service materials and tolerances vary.</p>
    </div>
  );
}

function SourcesPanel({ plan }: { plan: BuildPlan }) {
  if (!plan.terms && !plan.caveats.length) return null;
  return (
    <section className={styles.panel}>
      <h2>Caveats + terms</h2>
      {plan.terms ? (
        <p>
          {plan.terms.summary} <a href={plan.terms.url}>Read terms</a>.
        </p>
      ) : null}
      {plan.caveats.length > 0 ? (
        <ul>
          {plan.caveats.map((caveat) => (
            <li key={caveat}>{caveat}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "store";
  }
}

// The shopping list (with an estimated total) is added to build plans by the
// planner core; older plans don't have it.
function estimatedTotal(plan: BuildPlan): number | null {
  const list = (plan as BuildPlan & { shopping_list?: { est_total_usd?: number | null } })
    .shopping_list;
  const total = list?.est_total_usd;
  return typeof total === "number" && Number.isFinite(total) ? Math.round(total) : null;
}
