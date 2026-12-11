import React from "react";
import { benchProjects, proofForBench } from "@/lib/bench-projects";
import { isFeaturedBuildReady } from "@/lib/build-proof";
import styles from "./bench.module.css";

export function BenchProjectLinks({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const projects = benchProjects.filter((project) => isFeaturedBuildReady(proofForBench(project)));
  if (!projects.length) return null;
  return (
    <section className={styles.projectShelf} aria-labelledby="project-files">
      <h2 id="project-files">{ja ? "ファイルを使って作れるプロジェクト" : "Projects with files you can use"}</h2>
      <div className={styles.projectGrid}>
        {projects.map((project) => {
          const counter = project.key === "counter";
          const title = ja ? (counter ? "StopWatchで部品カウンターを作る" : "SmallTV Ultraに「集中中」を表示する") : project.title;
          const file = counter ? "Arduino · .ino" : "240 × 240 · GIF";
          return (
            <a key={project.slug} className={styles.projectLink} href={`${ja ? "/ja" : ""}/reverse-engineering/${project.slug}`}>
              <img src={`/bench/${project.key}/poster.webp`} alt="" width={1920} height={1080} loading="lazy" />
              <h3>{title}</h3>
              <span>{file} · {ja ? "16秒のコンセプト動画" : "16-second concept demo"}</span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
