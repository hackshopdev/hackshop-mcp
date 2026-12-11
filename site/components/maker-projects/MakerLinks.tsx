import Link from "next/link";
import { makerProjectPath, makerProjects } from "@/lib/maker-projects";
import type { MakerLocale } from "@/lib/maker-projects/types";
import styles from "./maker-projects.module.css";

export function MakerLinks({ locale }: { locale: MakerLocale }) {
  return <section className={styles.shelf} aria-labelledby="maker-guides">
    <h2 id="maker-guides">{locale === "ja" ? "作ってみよう" : "Projects to try"}</h2>
    <div className={styles.cards}>{makerProjects.map(project =>
      <Link key={project.slug} className={styles.card} href={makerProjectPath(project, locale)}>
        <img src={`/renders/${project.deviceId}/poster.webp`} width={720} height={540} alt="" loading="lazy" />
        <h3>{project[locale].title}</h3>
      </Link>
    )}</div>
  </section>;
}
