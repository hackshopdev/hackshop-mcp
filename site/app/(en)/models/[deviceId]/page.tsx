import { loadCatalog } from "@/lib/catalog";
import { StockPill } from "@/components/StockPill";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentPageBar } from "@/components/AgentPageBar";
import { DifficultyBadge } from "@/components/DifficultyBadge";
import { EmailBuildChecklist } from "@/components/EmailBuildChecklist";
import { ExplodedViewerLazy } from "@/components/exploded/ExplodedViewerLazy";
import { KIND_LABELS, MODEL_NOTE, formatOuter } from "@/components/exploded/labels";
import { NextStepBar, type NextStepItem } from "@/components/NextStepBar";
import { SiteFooter } from "@/components/SiteFooter";
import { LessonLink } from "@/components/lessons/LessonLinks";
import { SiteHeader } from "@/components/SiteHeader";
import { StartBuildButton } from "@/components/StartBuildButton";
import { StoreLinkOut } from "@/components/StoreLinkOut";
import { TellMyAgent } from "@/components/TellMyAgent";
import ui from "@/components/ui.module.css";
import { ASK_AGENT_TITLE, buildPlanToolHint, buildWithAgentPrompt } from "@/lib/agent-prompts";
import { boardSlug } from "@/lib/board-slugs";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { getBoardModel, EXPLODED_MODELS } from "@/lib/models/boards";
import { AgentLinks } from "@/components/directory/AgentLinks";
import { modelStepsForDevice } from "@/lib/models/plan-steps";
import { DIMENSION_SOURCES } from "@/lib/models/sources";
import { directoryShareImage } from "@/lib/directory";
import { pageMetadata } from "@/lib/page-metadata";
import { difficultyFor } from "@/lib/ui/difficulty";
import { boardAndTotalLabel } from "@/lib/ui/price";
import styles from "../models.module.css";

type Props = { params: Promise<{ deviceId: string }> };

const SITE_URL = "https://www.hackshop.dev";

export const dynamicParams = false;

export function generateStaticParams() {
  return EXPLODED_MODELS.map(({ deviceId }) => ({ deviceId }));
}

export async function generateMetadata({ params }: Props) {
  const { deviceId } = await params;
  const model = getBoardModel(deviceId);
  if (!model) return {};
  return pageMetadata(
    `${model.name} exploded view · Hackshop`,
    `Explore the ${model.name} in 3D. Inspect ${model.parts.length} labeled parts and export a schematic drawing as SVG or PNG. Outer size ${formatOuter(model)}.`,
    `/models/${deviceId}`, directoryShareImage(deviceId),
  );
}

const DIM_LABELS = { w: "Width", h: "Height", t: "Thickness" } as const;

export default async function ModelPage({ params }: Props) {
  const { deviceId } = await params;
  const model = getBoardModel(deviceId);
  if (!model) notFound();
  const steps = modelStepsForDevice(deviceId);
  const schematic = model.parts.every(part => !!part.lessonJa);
  const slug = boardSlug(deviceId);
  const dims = DIMENSION_SOURCES[deviceId];
  const plan = buildPlanForDevice(deviceId);
  const difficulty = difficultyFor(deviceId);
  const priceBadge = boardAndTotalLabel(plan?.est_cost_label, plan?.shopping_list.est_total_usd ?? null);
  const stock = loadCatalog().devices.find((device) => device.id === deviceId)?.stock;
  const boardPart = plan?.parts.find((part) => part.kind === "board");
  const buyUrl = boardPart?.buy_url ?? null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "3D models", item: `${SITE_URL}/models` },
      { "@type": "ListItem", position: 2, name: model.name, item: `${SITE_URL}/models/${deviceId}` },
    ],
  };

  return (
    <main className={ui.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <SiteHeader />
      <div className={ui.shell}>
        <p className={styles.crumbs}>
          <Link href="/models">3D models</Link> / {model.name}
        </p>
        <section className={styles.hero}>
          <p className={ui.eyebrow}>Exploded view</p>
          <h1>{model.name} exploded view</h1>
          {priceBadge || difficulty ? (
            <div className={styles.heroBadges}>
              {priceBadge ? <span className={ui.pillAccent}>{priceBadge}</span> : null}
              <StockPill stock={stock} deviceId={deviceId} />
              {difficulty ? <DifficultyBadge difficulty={difficulty} /> : null}
            </div>
          ) : null}
          <p className={styles.intro}>
            Turn the model, separate the layers and tap a part to see its role. Use Line drawing to save a labeled SVG or PNG.
            {schematic && " Component positions and screen artwork are illustrative. The view does not show a disassembly sequence."}
            {" "}Outer size {formatOuter(model)}.
          </p>
          <div className={`${ui.actions} ${styles.heroActions}`}>
            <LessonLink id={deviceId} locale="en" surface="model" />
            <Link href={`/devices/${deviceId}#reviews`}>Owner reviews</Link>
            {plan ? <>
            <StartBuildButton className={ui.btnPrimary} deviceId={deviceId} source="model_page" />
            <TellMyAgent
              prompt={buildWithAgentPrompt({ name: model.name, deviceId })}
              surface="model_page"
              label={ASK_AGENT_TITLE}
            />
            {buyUrl ? (
              <StoreLinkOut
                className={ui.btnSecondary}
                href={buyUrl}
                event={{ kind: "seller", seller: hostOf(buyUrl), device_id: deviceId }}
              >
                Buy from {hostOf(buyUrl)} ↗
              </StoreLinkOut>
            ) : (
              <Link className={ui.btnSecondary} href={`/store#${slug ?? deviceId}`}>
                Compare prices
              </Link>
            )}
            </> : <Link href={`/devices/${deviceId}`} className={ui.btnPrimary}>Specs and sources</Link>}
          </div>
          <div className={styles.links}>
            <a className={ui.linkArrow} href="#drawing">Open the labeled drawing</a>
            {plan && <><Link className={ui.linkArrow} href={`/build/${deviceId}`}>
              See the build steps
            </Link>
            {slug ? (
              <Link className={ui.linkArrow} href={`/muse/${slug}`}>
                Board page: features and parts
              </Link>
            ) : null}
            <Link className={ui.linkArrow} href={`/store#${slug ?? deviceId}`}>
              Compare prices, new and used
            </Link></>}
            <Link className={ui.linkArrow} href={`/gadgets#view=${deviceId}`}>View in the directory</Link>
            <Link className={ui.linkArrow} href="/models">
              All 3D models
            </Link>
          </div>
        </section>

        <div id="drawing" className={styles.viewerWrap}>
          <ExplodedViewerLazy model={model} steps={steps} />
        </div>

        {plan && <div className={styles.checklistWrap}>
          <EmailBuildChecklist deviceId={deviceId} deviceName={model.name} uiSurface="model_page" />
        </div>}

        <section className={ui.section} aria-labelledby="inside">
          <div className={styles.sectionGrid}>
            <div>
              <div className={ui.sectionHead}>
                <p className={ui.eyebrow}>Parts</p>
                <h2 id="inside">What&apos;s inside the {model.name}</h2>
                <p>{MODEL_NOTE}</p>
              </div>
              <ul className={styles.lessons}>
                {model.parts.map((part) => (
                  <li key={part.id}>
                    <h3>
                      {part.name}
                      <span className={styles.kind}>{KIND_LABELS[part.kind]}</span>
                      {part.optional ? <span className={styles.flag}>optional</span> : null}
                    </h3>
                    <p>{part.lesson}</p>
                    {!part.external && !part.stl && <a className={ui.linkArrow} href={`#drawing=${part.id}`}>Show in drawing</a>}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className={ui.sectionHead}>
                <p className={ui.eyebrow}>Size</p>
                <h2 id="size">Measurements and sources</h2>
                <p>{schematic
                  ? "Only the outer dimensions below come from the manufacturer drawing. Individual parts are approximate."
                  : "The linked drawings and product pages give the outer size. Estimated dimensions are marked below."}</p>
              </div>
              {dims ? (
                <table className={styles.dimTable}>
                  <thead>
                    <tr>
                      <th scope="col">Side</th>
                      <th scope="col">Size</th>
                      <th scope="col">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(["w", "h", "t"] as const).map((key) => {
                      const dim = dims[key];
                      return (
                        <tr key={key}>
                          <th scope="row">{DIM_LABELS[key]}</th>
                          <td className={styles.dimValue}>
                            {dim.value} mm{dim.approx ? " (approx.)" : ""}
                          </td>
                          <td>
                            <a href={dim.url} target="_blank" rel="noreferrer">
                              {hostOf(dim.url)}
                            </a>
                            {dim.note ? <span className={styles.dimNote}>{dim.note}</span> : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : null}
              <ul className={styles.sources}>
                {model.sources.map((url) => (
                  <li key={url}>
                    <a href={url} target="_blank" rel="noreferrer">
                      {url.replace(/^https:\/\//, "")}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {plan ? <><section className={ui.section} aria-label="Hand this 3D model to your agent">
          <AgentPageBar
            title={`${model.name} 3D model`}
            pageUrl={`/models/${deviceId}`}
            mcpHint={buildPlanToolHint(deviceId)}
            prompt={buildWithAgentPrompt({ name: model.name, deviceId })}
            surface="model_page"
          />
        </section>

        <NextStepBar
          eyebrow="Next steps"
          heading={`Keep building with ${model.name}`}
          items={modelNextSteps({ deviceId, name: model.name, slug, isLinux: plan.platform_id === "muse-linux", isEsp32: plan.platform_id === "muse-esp32" })}
        /></> : <section className={ui.section}>
          <h2>Explore this device with an agent</h2>
          <p>This reference includes a schematic drawing and source links. Hackshop has no build plan for this model yet.</p>
          <AgentLinks id={deviceId} locale="en" />
        </section>}
      </div>
      <div style={{ height: 72 }} />
      <SiteFooter />
    </main>
  );
}

function modelNextSteps({
  deviceId,
  name,
  slug,
  isLinux,
  isEsp32,
}: {
  deviceId: string;
  name: string;
  slug: string | null;
  isLinux: boolean;
  isEsp32: boolean;
}): NextStepItem[] {
  if (!isLinux && !isEsp32) return [
    { eyebrow: "Checklist", title: "Read the build plan", description: "Check the exact model, requirements and limitations before making changes.", href: `/build/${deviceId}`, cta: "Open build plan" },
    { eyebrow: "Sources", title: "Read the device profile", description: "Review the listed hardware, software references and owner feedback.", href: `/devices/${deviceId}`, cta: "Open profile" },
    { eyebrow: "Explore", title: "Compare hardware", description: "See what other devices offer and compare up to three side by side.", href: `/gadgets#view=${deviceId}`, cta: "Explore the directory" },
  ];
  const items: NextStepItem[] = [
    {
      eyebrow: "Step-by-step guide",
      title: isLinux ? "Build & set up this board" : "Build & flash this board",
      description: `Open the complete ${name} parts list, flash warnings, commands, and verification checks.`,
      href: `/build/${deviceId}`,
      cta: isLinux ? "Open setup guide" : "Open flash guide",
    },
  ];
  if (slug) {
    items.push({
      eyebrow: "Board specs & review",
      title: `${name} specs & limits`,
      description: "Compare verified capabilities, pricing, printable stand files, and alternatives.",
      href: `/muse/${slug}`,
      cta: "View board specs",
    });
  } else {
    items.push({
      eyebrow: "Hardware & parts",
      title: "Compare new & used prices",
      description: "Check direct vendor links, USB-C data cables, and used hardware listings.",
      href: `/store#${deviceId}`,
      cta: "Open store",
    });
  }
  items.push(
    isLinux
      ? {
          eyebrow: "Compare boards",
          title: "Browse all Muse boards",
          description: "Compare ESP32 voice/display boards and Linux boxes side by side.",
          href: "/muse",
          cta: "Compare boards",
        }
      : {
          eyebrow: "Troubleshooting",
          title: "ESP32 USB Port Finder",
          description: "Detect your USB bridge chip, COM or /dev/cu.* port, and official drivers.",
          href: "/tools/esp32-port-finder",
          cta: "Find USB port",
        },
  );
  return items;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
