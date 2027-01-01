import { BoardFirstLook } from "@/components/BoardFirstLook";
import { sellerSelection } from "@/lib/store-links";
import { SharePublic } from "@/components/SharePublic";
import { WaveshareModelCheck } from "@/components/WaveshareModelCheck";
import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { BuildShort } from "@/components/shorts/BuildShort";
import { StockPill } from "@/components/StockPill";
import { withStock } from "@/lib/ui/stock";
import Link from "next/link";
import { StopwatchGuide, stopwatchMetadata } from "@/components/stopwatch/StopwatchGuide";
import { notFound } from "next/navigation";
import { AgentPageBar } from "@/components/AgentPageBar";
import { CopyButton } from "@/components/CopyButton";
import { DifficultyBadge } from "@/components/DifficultyBadge";
import { EmailBuildChecklist } from "@/components/EmailBuildChecklist";
import { NextStepBar, type NextStepItem } from "@/components/NextStepBar";
import { ProductTile } from "@/components/ProductTile";
import { BoardSeeInside } from "@/components/renders/BoardSeeInside";
import { RenderHero } from "@/components/renders/RenderHero";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { StartBuildButton } from "@/components/StartBuildButton";
import { TellMyAgent } from "@/components/TellMyAgent";
import { MakeThis } from "@/components/uses/MakeThis";
import ui from "@/components/ui.module.css";
import { ASK_AGENT_TITLE, buildPlanToolHint, buildWithAgentPrompt } from "@/lib/agent-prompts";
import { allBoardSlugs, boardPath, deviceIdForSlug } from "@/lib/board-slugs";
import { hasImage } from "@/lib/image-sources";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { buildGuideKind } from "@/lib/build-guide";
import { getBoardModel } from "@/lib/models/boards";
import { getMusePageData, type MuseBoardRow } from "@/lib/muse-page";
import { pageMetadata } from "@/lib/page-metadata";
import {
  jsonForScript,
  museBoardDescription,
  museBoardFaqs,
  museBoardJsonLd,
  museBoardTitle,
} from "@/lib/seo-schema";
import { getBoardRender, renderAlt } from "@/lib/renders";
import { difficultyFor } from "@/lib/ui/difficulty";
import { hasDeveloperDetail, humanNote, plainTierLabel } from "@/lib/ui/labels";
import { boardAndTotalLabel } from "@/lib/ui/price";
import { retailerLabel } from "@/lib/store-links";
import styles from "./board.module.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return allBoardSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  if (slug === "stopwatch") return stopwatchMetadata("en");
  const found = findRow(slug);
  if (!found) return {};
  const { row } = found;
  const difficulty = difficultyFor(row.device.id);
  return pageMetadata(
    museBoardTitle(row.device.name, row.device.id),
    museBoardDescription(row, difficulty),
    `/muse/${slug}`,
  );
}

export default async function BoardPage({ params }: Props) {
  const { slug } = await params;
  const found = findRow(slug);
  if (!found) notFound();
  const { row, platformName, siblings } = found;
  const plan = buildPlanForDevice(row.device.id);
  const features = featureRows(row);
  const compare = closestByPrice(row, siblings).slice(0, 3);
  const buyUrl = row.device.buy_url ?? null;
  const hint = sellerSelection(row.device.id, "en");
  const difficulty = difficultyFor(row.device.id);
  const priceLine = buyUrl && retailerLabel(buyUrl) === "Amazon" ? "Check the current price at the seller"
    : boardAndTotalLabel(row.priceLabel, plan?.shopping_list.est_total_usd ?? null);
  const summary = humanNote(row.device.notes);
  const boardNote = humanNote(row.board.note);
  const devNotes = [row.device.notes, row.board.note].filter((note) => hasDeveloperDetail(note));
  const hasPhoto = hasImage(row.device.id);
  const render = getBoardRender(row.device.id);
  const description = museBoardDescription(row, difficulty);
  const faqs = museBoardFaqs(row, plan, difficulty);
  const isLinux = row.board.features.compute !== undefined;
  const has3dModel = Boolean(getBoardModel(row.device.id));
  const nextSteps = boardNextSteps({ row, slug, isLinux, has3dModel });
  const jsonLd = museBoardJsonLd({
    slug,
    row,
    description,
    faqs,
    hasPhoto,
    // The studio render leads the product images when there is one.
    renderImage: render?.hero.src,
  });

  return (
    <main className={ui.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }} />
      <SiteHeader />
      <div className={ui.shell}>
        {slug === "stopwatch" ? <StopwatchGuide locale="en" /> : <>
        <p className={styles.crumbs}>
          <Link href="/muse">Muse gadgets</Link> / {row.device.name} · Specs &amp; review
        </p>

        <section className={styles.hero}>
          {render ? (
            <RenderHero
              render={render}
              deviceId={row.device.id}
              name={row.device.name}
              alt={renderAlt(row.device.name, render)}
              hasVendorPhoto={hasPhoto}
              className={styles.heroTile}
            />
          ) : (
            <ProductTile deviceId={row.device.id} name={row.device.name} priority hasPhoto={hasPhoto} className={styles.heroTile} />
          )}
          <div className={styles.heroCopy}>
            <div className={ui.pillRow}>
              <span className={row.tier === "full-ui" ? ui.pillAccent : ui.pill}>{plainTierLabel(row.tier) ?? row.tierLabel}</span>
              <span className={ui.pill}>
                {row.board.support === "official" ? "Officially supported" : "Community path"}
              </span>
              <span className={ui.pill}>{platformName}</span>
              {row.device.stock ? <StockPill stock={row.device.stock} deviceId={row.device.id} /> : row.board.eol ? <span className={ui.pillWarn}>End of life</span> : null}
            </div>
            <h1>{row.device.name}</h1>
            <p className={styles.price}>{priceLine ?? row.priceLabel}</p>
            {difficulty ? (
              <div className={styles.difficulty}>
                <DifficultyBadge difficulty={difficulty} showWhy />
              </div>
            ) : null}
            <p className={styles.summary}>{summary || boardNote}</p>
            <WaveshareModelCheck deviceId={row.device.id} locale="en" surface="board" />
            <BoardFirstLook id={row.device.id} locale="en" />
            <div className={ui.actions}>
              <StartBuildButton className={ui.btnPrimary} deviceId={row.device.id} source="board_page" />
              <TellMyAgent
                prompt={buildWithAgentPrompt({ name: row.device.name, deviceId: row.device.id })}
                surface="board_page"
                label={ASK_AGENT_TITLE}
              />
            </div>
            <div className={styles.secondaryLinks}>
              <SharePublic path={`/muse/${slug}`} label="Share board" />
              <a href={`/gallery#view=${row.device.id}`}>Inspect the hardware render</a>
              <Link href={`/devices/${row.device.id}#reviews`}>Owner reviews</Link>
              <Link className={ui.linkArrow} href={`/build/${row.device.id}`}>
                {isLinux ? "Open the build & setup guide" : "Open the build & flash guide"}
              </Link>
              {buyUrl ? (
                <a className={ui.linkArrow} href={buyUrl} data-shop-device={row.device.id} data-shop-kind="board" target="_blank" rel="noreferrer">
                  {hint ? "View at" : "Buy from"} {hostOf(buyUrl)}
                </a>
              ) : null}
              <Link className={ui.linkArrow} href={`/store#${slug}`}>
                Compare prices, new and used
              </Link>
            </div>
          </div>
        </section>
        {buyUrl && hint && <p>{hint}</p>}
        <MakeThis deviceIds={[row.device.id]} locale="en" surface="board_page" />
        <DeviceUsesLinks deviceIds={[row.device.id]} locale="en" />
        <BuildShort path={`/muse/${slug}`} locale="en" />

        </>}

        <div className={styles.columns}>
          <section className={ui.card} aria-labelledby="can-do">
            <h2 id="can-do" className={styles.h2}>What it can do</h2>
            <ul className={styles.features}>
              {features.map((feature) => (
                <li key={feature.label} className={feature.value ? styles.yes : styles.no}>
                  <span aria-hidden="true">{feature.value ? "✓" : "—"}</span>
                  <span>
                    {feature.label}
                    {feature.detail ? <em> · {feature.detail}</em> : null}
                  </span>
                  <span className={ui.srOnly}>{feature.value ? "yes" : "no"}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={ui.card} aria-labelledby="say">
            <h2 id="say" className={styles.h2}>Things to say to it</h2>
            {plan && plan.try_saying.length > 0 ? (
              <div className={styles.quotes}>
                {plan.try_saying.map((line) => (
                  <span className={styles.quote} key={line}>
                    “{line}”
                  </span>
                ))}
              </div>
            ) : (
              <p className={ui.muted}>Ask Muse anything once it&apos;s paired.</p>
            )}
            {plan ? (
              <>
                <h2 className={styles.h2} style={{ marginTop: 24 }}>
                  What you need
                </h2>
                <ul className={styles.parts}>
                  {plan.parts.map((part) => {
                    const url = part.buy_url ?? part.search_url;
                    return (
                      <li key={part.id}>
                        <span>
                          {part.qty} × {part.name}
                          {part.required ? "" : <em> (optional)</em>}
                        </span>
                        {url && part.kind === "printed" ? (
                          <a href={url} download aria-label={`Download ${part.name} (STL)`}>Download STL</a>
                        ) : url ? (
                          <a href={url} target="_blank" data-shop-device={row.device.id} data-shop-kind={part.kind} rel="noreferrer"
                            aria-label={`${part.buy_url ? "Buy" : "Find"} ${part.name}`}>
                            {part.buy_url ? "Buy" : "Find"}
                          </a>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : null}
          </section>
        </div>

        <div className={ui.section} id="email-checklist">
          <EmailBuildChecklist
            deviceId={row.device.id}
            deviceName={row.device.name}
            kind={plan ? buildGuideKind(plan) : undefined}
            uiSurface="board_page"
          />
        </div>

        {row.printables.length > 0 ? (
          <section className={ui.section} aria-labelledby="stand">
            <div className={ui.sectionHead}>
              <p className={ui.eyebrow}>Printable stand</p>
              <h2 id="stand">Print it, or get it made</h2>
              <p>STL for printing, STEP for CAD, and a fab.json with print settings and fit checks.</p>
            </div>
            {row.printables.map((part) => (
              <div className={styles.stand} key={part.urls.fab}>
                <div className={styles.standPreview}>
                  <img
                    src={part.urls.svg}
                    alt={`${row.device.name} printable stand preview`}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div>
                  <h3>{part.title}</h3>
                  <p className={ui.muted}>
                    {[part.bboxLabel, part.estimatedMassLabel].filter(Boolean).join(" · ")}
                  </p>
                  <div className={ui.actions}>
                    <a className={`${ui.btnSecondary} ${ui.btnSmall}`} href={part.urls.stl}>
                      STL
                    </a>
                    <a className={`${ui.btnSecondary} ${ui.btnSmall}`} href={part.urls.step}>
                      STEP
                    </a>
                    <a className={`${ui.btnSecondary} ${ui.btnSmall}`} href={part.urls.fab}>
                      fab.json
                    </a>
                  </div>
                  {part.caveat ? <p className={styles.caveat}>{part.caveat}</p> : null}
                </div>
              </div>
            ))}
          </section>
        ) : null}

        <BoardSeeInside deviceId={row.device.id} name={row.device.name} />

        <section className={ui.section} aria-labelledby="dev-details">
          <details className={styles.devDetails}>
            <summary>
              <span id="dev-details">Developer details</span>
              <span className={ui.muted}> · build command and SDK notes</span>
            </summary>
            <p className={ui.muted}>
              Your coding agent runs this for you. The full sequence (token, flash, pair) is on the{" "}
              <Link className={ui.linkArrow} href={`/build/${row.device.id}`}>
                build page
              </Link>
              .
            </p>
            {devNotes.map((note) => (
              <p className={styles.devNote} key={note}>
                {note}
              </p>
            ))}
            <pre className={ui.codeBox}>
              <code>{row.board.build}</code>
            </pre>
            <div style={{ marginTop: 10 }}>
              <CopyButton className={`${ui.btnSecondary} ${ui.btnSmall}`} text={row.board.build} label="Copy command" />
            </div>
          </details>
        </section>

        {plan && plan.caveats.length > 0 ? (
          <section className={ui.section} aria-labelledby="good-to-know">
            <div className={ui.sectionHead}>
              <p className={ui.eyebrow}>Limits</p>
              <h2 id="good-to-know">Good to know</h2>
            </div>
            <ul className={styles.caveats}>
              {plan.caveats.map((caveat) => (
                <li key={caveat}>{caveat}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {compare.length > 0 ? (
          <section className={ui.section} aria-labelledby="compare-with">
            <div className={ui.sectionHead}>
              <p className={ui.eyebrow}>Alternatives</p>
              <h2 id="compare-with">Compare with</h2>
            </div>
            <div className={ui.grid3}>
              {compare.map((other) => (
                <Link
                  key={other.device.id}
                  href={boardPath(other.device.id) ?? `/build/${other.device.id}`}
                  className={styles.compareCard}
                >
                  <ProductTile deviceId={other.device.id} name={other.device.name} hasPhoto={hasImage(other.device.id)} />
                  <strong>{other.device.name}</strong>
                  <span className={ui.muted}>
                    {plainTierLabel(other.tier) ?? other.tierLabel} · {withStock(other.priceLabel, other.device.stock, "en", other.device.id)}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <RelatedGuides locale="en" from="muse" device={row.device.id} />

        {faqs.length > 0 ? (
          <section className={ui.section} aria-labelledby="board-faq">
            <div className={ui.sectionHead}>
              <p className={ui.eyebrow}>FAQ</p>
              <h2 id="board-faq">Common questions about {row.device.name}</h2>
            </div>
            <div className={styles.faqList}>
              {faqs.map((entry) => (
                <article className={styles.faqItem} key={entry.question}>
                  <h3>{entry.question}</h3>
                  <p>{entry.answer}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className={ui.section} aria-label="Hand this board to your agent">
          <AgentPageBar
            title={row.device.name}
            pageUrl={`/muse/${slug}`}
            mcpHint={buildPlanToolHint(row.device.id)}
            prompt={buildWithAgentPrompt({ name: row.device.name, deviceId: row.device.id })}
            surface="board_page"
          />
        </section>

        <NextStepBar
          eyebrow="Next steps"
          heading={`Ready to build with ${row.device.name}?`}
          items={nextSteps}
        />

        <section className={ui.section} aria-labelledby="sources">
          <div className={ui.sectionHead}>
            <p className={ui.eyebrow}>Primary links</p>
            <h2 id="sources">Sources</h2>
          </div>
          <ul className={styles.sources}>
            {[...new Set([...row.device.firmware_links, row.device.physical?.source_url].filter(Boolean) as string[])].map(
              (link) => (
                <li key={link}>
                  <a href={link}>{link}</a>
                </li>
              ),
            )}
          </ul>
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}

function boardNextSteps({
  row,
  slug,
  isLinux,
  has3dModel,
}: {
  row: MuseBoardRow;
  slug: string;
  isLinux: boolean;
  has3dModel: boolean;
}): NextStepItem[] {
  const items: NextStepItem[] = [
    {
      eyebrow: "Step-by-step guide",
      title: isLinux ? "Build & set up this board" : "Build & flash this board",
      description: isLinux
        ? `Follow the complete ${row.device.name} setup steps, parts checklist, and agent handoff.`
        : `Follow the exact ${row.device.name} wiring, token, flash commands, and verification checks.`,
      href: `/build/${row.device.id}`,
      cta: isLinux ? "Open setup guide" : "Open flash guide",
    },
  ];

  if (has3dModel) {
    items.push({
      eyebrow: "3D assembly",
      title: "Inspect the exploded 3D model",
      description: `Spin the interactive ${row.device.name} assembly to check ports, dimensions, and stand fit.`,
      href: `/models/${row.device.id}`,
      cta: "Open 3D viewer",
    });
  } else {
    items.push({
      eyebrow: "Hardware & parts",
      title: "Compare new & used prices",
      description: "Check vendor links, USB-C data cables, and used listings side by side.",
      href: `/store#${slug}`,
      cta: "Open store",
    });
  }

  if (!isLinux) {
    items.push({
      eyebrow: "Troubleshooting",
      title: "Find your ESP32 USB port",
      description: "Detect COM ports, /dev/cu.* paths, and CP210x/CH340/CH342 drivers before flashing.",
      href: "/tools/esp32-port-finder",
      cta: "Open port finder",
    });
  } else {
    items.push({
      eyebrow: "Compare boards",
      title: "See all Muse-supported boards",
      description: "Compare ESP32 handhelds, e-paper panels, and Linux boxes by price and features.",
      href: "/muse",
      cta: "Compare boards",
    });
  }

  return items;
}

function findRow(slug: string) {
  const deviceId = deviceIdForSlug(slug);
  if (!deviceId) return null;
  const data = getMusePageData();
  const esp32 = data.esp32.boards;
  const linux = [...data.linux.officialBoards, ...data.linux.possibleBoards];
  const inEsp32 = esp32.find((row) => row.device.id === deviceId);
  if (inEsp32) {
    return { row: inEsp32, platformName: "ESP32 SDK", siblings: esp32 };
  }
  const inLinux = linux.find((row) => row.device.id === deviceId);
  if (inLinux) {
    return { row: inLinux, platformName: "Linux SDK", siblings: data.linux.officialBoards };
  }
  return null;
}

function featureRows(row: MuseBoardRow) {
  const f = row.board.features;
  const isLinux = f.compute !== undefined;
  if (isLinux) {
    return [
      { label: "Shell, files and health commands", value: true, detail: null },
      { label: "Messages back to you", value: true, detail: null },
      { label: "Bluetooth LE built in", value: f.ble_builtin === true, detail: f.ble_builtin === true ? null : "add a USB adapter" },
      { label: "Server workloads", value: f.compute === "standard" || f.compute === "desktop", detail: typeof f.compute === "string" ? `${f.compute} compute` : null },
    ];
  }
  return [
    { label: "Voice", value: row.voiceLabel !== null, detail: row.voiceLabel },
    { label: "Images", value: row.imageLabel !== null, detail: row.imageLabel },
    { label: "Touchscreen", value: f.touch === true, detail: null },
    { label: "Camera", value: f.camera === true, detail: null },
    { label: "Air sensors", value: f.air_sensors === true || f.air_sensors === "temperature-humidity", detail: f.air_sensors === "temperature-humidity" ? "temperature and humidity only" : null },
    { label: "Home-network tunnel", value: f.home_tunnel === true, detail: null },
    { label: "Battery", value: f.battery === "yes" || f.battery === "optional", detail: f.battery === "optional" ? "optional" : null },
    { label: "Over-the-air updates", value: f.ota === true, detail: null },
  ];
}

function closestByPrice(row: MuseBoardRow, siblings: MuseBoardRow[]): MuseBoardRow[] {
  const price = row.device.est_used_price_usd_min ?? 0;
  return siblings
    .filter((other) => other.device.id !== row.device.id && boardPath(other.device.id))
    .sort(
      (a, b) =>
        Math.abs((a.device.est_used_price_usd_min ?? 0) - price) -
        Math.abs((b.device.est_used_price_usd_min ?? 0) - price),
    );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "the store";
  }
}
