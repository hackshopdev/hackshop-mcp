import { pageMetadata } from "@/lib/page-metadata";
import { ResourceStarts } from "@/components/editorial/ResourceStarts";
import { UseCaseLinks } from "@/components/use-cases/UseCases";
import { CollectionCover } from "@/components/editorial/CollectionCover";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import type { Metadata } from "next";
import Link from "next/link";
import { EDITORIAL_CLUSTERS, postsInCluster } from "@/lib/editorial";
import styles from "./editorial.module.css";

const DESCRIPTION =
  "Guides for giving your AI agent a body: the best Muse setups, build versus buy, your first hardware project, 3D printing options, and hardware field guides.";

export const metadata: Metadata = pageMetadata("Field guides | Hackshop", DESCRIPTION, "/resources");

export default function ResourcesPage() {
  return (
    <main className={styles.page}>
      <SiteHeader />
      <div className={styles.shell}>
        <CollectionCover kind="resources"><header className={styles.hero}>
          <h1>Hardware field guides</h1>
          <p>
            Pick a board, price the parts and find a first project for hardware you already own. Each guide links to the sources behind its recommendations.
          </p>
        </header></CollectionCover>
        <UseCaseLinks locale="en" source="resources" />
        <ResourceStarts locale="en" />
        {EDITORIAL_CLUSTERS.map((cluster) => {
          const posts = postsInCluster(cluster.id);
          if (posts.length === 0) return null;
          return (
            <section key={cluster.id} aria-labelledby={`cluster-${cluster.id}`}>
              <div className={styles.clusterHead}>
                <h2 id={`cluster-${cluster.id}`}>{cluster.title}</h2>
                <p>{cluster.blurb}</p>
              </div>
              <div className={styles.grid} style={{ paddingBottom: 24 }}>
                {posts.map((post) => (
                  <Link
                    className={`${styles.card} ${post.pillar ? styles.pillar : ""}`}
                    href={`/resources/${post.slug}`}
                    key={post.slug}
                  >
                    <div className={styles.meta}>
                      <span className={styles.pill}>
                        {post.pillar ? "Deep guide" : `${post.readingMinutes} minute guide`}
                      </span>
                      {post.tags.slice(0, 2).map((tag) => (
                        <span className={styles.pill} key={tag}>
                          {tag}
                        </span>
                      ))}
                    </div>
                    <h2>{post.title}</h2>
                    <p>{post.description}</p>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
        <footer className={styles.footer}>
          Updated October 5, 2026 · Sources are linked at the claim they support · Free tools:{" "}
          <Link href="/tools">board picker, 3D print cost calculator and more</Link> · For home-robot test methods, visit{" "}
          <a href="https://housebrokenlabs.com/resources">Housebroken Labs</a>.
        </footer>
      </div>
      <SiteFooter />
    </main>
  );
}
