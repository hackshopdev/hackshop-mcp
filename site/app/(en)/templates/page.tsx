import { formatUsd } from "@/lib/tools/sources";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { ProductTile } from "@/components/ProductTile";
import { StartBuildButton } from "@/components/StartBuildButton";
import { pageMetadata } from "@/lib/page-metadata";
import { embodimentRecipe } from "@/lib/embodiment-recipes";
import {
  TEMPLATES,
  TEMPLATE_CATEGORIES,
  TEMPLATE_COUNT,
  VERIFIED_TEMPLATE_COUNT,
  type Template,
} from "@/lib/templates";
import { templatePicture } from "@/lib/template-pictures";
import styles from "./templates.module.css";

export const metadata = pageMetadata(
  "Project templates · hackshop-mcp",
  "Verified project templates: idea + recommended hardware + viability assessment. Repurpose old phones, e-readers, Roombas, and DSLRs into useful new things.",
  "/templates",
);

const VIABILITY_LABEL: Record<Template["viability"], string> = {
  verified: "Verified",
  official: "Official SDK",
  iffy: "Works with caveats",
  experimental: "Experimental",
};

const VIABILITY_COLOR: Record<Template["viability"], string> = {
  verified: "var(--ok)",
  official: "var(--ok)",
  iffy: "var(--warn)",
  experimental: "var(--warn)",
};

function ProjectCard({ t }: { t: Template }) {
  const recipe = embodimentRecipe(t.slug);
  const picture = templatePicture(t);
  const cost =
    t.est_cost_usd.min === 0
      ? `~${formatUsd(t.est_cost_usd.max)} or free`
      : t.est_cost_usd.min === t.est_cost_usd.max
        ? `~${formatUsd(t.est_cost_usd.min)}`
        : `${formatUsd(t.est_cost_usd.min)}-${formatUsd(t.est_cost_usd.max).slice(1)}`;
  return (
    <article className={styles.card}>
      {picture ? (
        <ProductTile deviceId={picture} name="" className={styles.picture} sizes="(max-width: 700px) 92vw, 380px" />
      ) : null}
      <div className={styles.text}>
        <h3>{t.title}</h3>
        <p className={styles.meta}>
          <strong style={{ color: VIABILITY_COLOR[t.viability] }}>{VIABILITY_LABEL[t.viability]}</strong>
          <span>Difficulty {t.difficulty}/5</span>
          <span>{cost}</span>
          {t.est_setup_hours_max ? (
            <span>
              {t.est_setup_hours_min === t.est_setup_hours_max
                ? `~${t.est_setup_hours_min}h`
                : `${t.est_setup_hours_min}-${t.est_setup_hours_max}h`}{" "}
              setup
            </span>
          ) : null}
        </p>
        <p>{t.blurb}</p>
        <p className={styles.note}>
          <strong>Why this works: </strong>
          {t.viability_note}
        </p>
        <div className={styles.actions}>
          {recipe ? (
            <Link href={`/builds/${recipe.slug}`} className={styles.primary}>
              See full recipe →
            </Link>
          ) : null}
          {t.device_id ? (
            <StartBuildButton
              deviceId={t.device_id}
              idea={t.prompt}
              source="template"
              label="Start this build"
              className={recipe ? styles.secondary : styles.primary}
            />
          ) : null}
          <Link
            href={
              t.category === "agents"
                ? `/?idea=${encodeURIComponent(t.prompt)}#start`
                : `/?scout=${encodeURIComponent(t.prompt)}#scout`
            }
            className={t.device_id ? styles.secondary : styles.primary}
          >
            {t.category === "agents" ? "Compare boards for this →" : "Try this idea →"}
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function TemplatesPage() {
  // Group by category
  const byCategory = TEMPLATES.reduce<
    Record<Template["category"], Template[]>
  >(
    (acc, t) => {
      (acc[t.category] ||= []).push(t);
      return acc;
    },
    {} as Record<Template["category"], Template[]>,
  );

  return (
    <>
    <SiteHeader />
    <main className={styles.main}>
      <header>
        <h1>Project templates</h1>
        <p className="tagline">
          {TEMPLATE_COUNT} project templates. Each one is a real path. Press
          Start this build to save the parts and steps to My builds, or try the
          idea in the planner.
        </p>
        <ul style={{ margin: "0 0 18px", paddingLeft: 18, color: "var(--muted)", fontSize: 14, lineHeight: 1.7 }}>
          <li>
            <span style={{ color: "var(--ok)" }}>Verified</span>: the hack is documented and reproducible by the community.
          </li>
          <li>
            <span style={{ color: "var(--ok)" }}>Official SDK</span>: the board is supported by the vendor&apos;s own SDK (for example Meta&apos;s Muse Gadgets).
          </li>
          <li>
            <span style={{ color: "var(--warn)" }}>Works with caveats</span>: it works, but read the note first.
          </li>
          <li>
            <span style={{ color: "var(--warn)" }}>Experimental</span>: worth trying; expect to figure some things out.
          </li>
        </ul>
        <div className="badges">
          <Link className="badge" href="/">
            ← Home
          </Link>
          <a className="badge" href="https://github.com/hackshopdev/hackshop-mcp">
            GitHub
          </a>
          <span className="badge">{TEMPLATE_COUNT} templates</span>
          <span className="badge">{VERIFIED_TEMPLATE_COUNT} verified</span>
        </div>
      </header>

      {(Object.keys(TEMPLATE_CATEGORIES) as Template["category"][]).map(
        (cat) => {
          const items = byCategory[cat];
          if (!items || items.length === 0) return null;
          return (
            <section key={cat}>
              <h2>{TEMPLATE_CATEGORIES[cat]}</h2>
              <div className={styles.grid}>
                {items.map((t) => (
                  <ProjectCard key={t.slug} t={t} />
                ))}
              </div>
            </section>
          );
        },
      )}

      <hr />

      <footer>
        <p>
          Each template is a prompt that the live agent on the homepage can
          process. The agent picks 3-5 hardware candidates from the catalog and
          ranks them with brick risk, firmware links and eBay search links.
        </p>
        <p>
          Missing a project? <a href="https://github.com/hackshopdev/hackshop-mcp/issues">Open an issue</a>{" "}
          and we&apos;ll add it.
        </p>
      </footer>
    </main>
    <SiteFooter />
    </>
  );
}
