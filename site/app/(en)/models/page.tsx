import { directoryDevice } from "@/lib/directory";
import { CollectionCover } from "@/components/editorial/CollectionCover";
import Link from "next/link";
import { ModelTile } from "@/components/renders/ModelTile";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { ExplodedViewerLazy } from "@/components/exploded/ExplodedViewerLazy";
import { formatOuter } from "@/components/exploded/labels";
import ui from "@/components/ui.module.css";
import { EXPLODED_MODELS, getBoardModel } from "@/lib/models/boards";
import { modelStepsForDevice } from "@/lib/models/plan-steps";
import { pageMetadata } from "@/lib/page-metadata";
import styles from "./models.module.css";

export const metadata = pageMetadata(
  "Exploded 3D models and hardware drawings · Hackshop",
  "Explore boards, pocket computers and desktop robots in 3D. Inspect each component and download a labeled SVG or PNG.",
  "/models",
);

const FEATURED_ID = "m5stack-sticks3";

export default function ModelsPage() {
  const featured = getBoardModel(FEATURED_ID);
  return (
    <main className={ui.page}>
      <SiteHeader />
      <div className={ui.shell}>
        <p className={styles.crumbs}>
          <Link href="/muse">Muse gadgets</Link> / 3D models
        </p>
        <CollectionCover kind="models"><section className={styles.hero}>
          <p className={ui.eyebrow}>3D models</p>
          <h1>See what’s inside</h1>
          <p className={styles.intro}>
            Explore {EXPLODED_MODELS.length} devices in 3D. Separate the layers, select a part and save a labeled drawing
            as SVG or PNG. Each model links to its dimension sources. Internal layouts are approximate.
          </p>
        </section></CollectionCover>

        <ul className={styles.grid}>
          {EXPLODED_MODELS.map((model) => (
            <li key={model.deviceId}>
              <Link className={styles.card} href={`/models/${model.deviceId}`}>
                <ModelTile deviceId={model.deviceId} name={model.name} illustration={directoryDevice(model.deviceId)?.support === "reference" ? "/directory-art/" + model.deviceId + ".svg" : undefined} />
                <div className={styles.cardBody}>
                  <h2>{model.name}</h2>
                  <p className={styles.meta}>
                    {model.parts.length} parts · {formatOuter(model)}
                  </p>
                  <span className={styles.cta}>See inside</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        {featured ? (
          <section className={ui.section} aria-labelledby="try-one">
            <div className={ui.sectionHead}>
              <p className={ui.eyebrow}>Try one here</p>
              <h2 id="try-one">Pull apart the {featured.name}</h2>
              <p>
                Press Explode, drag to turn it, and tap a part. The printed stand comes from hackshop&apos;s own STL.
              </p>
            </div>
            <ExplodedViewerLazy model={featured} steps={modelStepsForDevice(FEATURED_ID)} />
          </section>
        ) : null}
      </div>
      <div style={{ height: 72 }} />
      <SiteFooter />
    </main>
  );
}
