import { StartBuildButton } from "@/components/StartBuildButton";
import { proofForBench, type BenchProject } from "@/lib/bench-projects";
import { BenchMedia, BenchPartLink } from "./BenchMedia";
import styles from "./bench.module.css";

export function BenchProjectGuide({ project, locale = "en" }: { project: BenchProject; locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const proof = proofForBench(project);
  return (
    <section className={styles.guide} aria-label={project.title}>
      <BenchMedia locale={locale} folder={project.key} title={project.title} device={project.device} slug={project.slug} />
      <p className={styles.caption}><strong>{ja ? "設計のレンダリングです。実機での製作はこれからです。" : "Concept render — not yet built."}</strong> {project.geometry} <a href={proof.interactive_3d?.source_href}>{ja ? "Blender のソース" : "Blender source"}</a>.</p>
      <div className={styles.actions}>
        <a className={styles.primary} href={project.download} download>{project.downloadLabel} ↓</a>
        <StartBuildButton deviceId={project.device} source={project.slug} idea={project.summary} projectName={project.title} className={styles.secondary} locale={locale} label={ja ? "この作例を保存" : "Save this project"} busyLabel={ja ? "保存中…" : undefined} />
      </div>
      <div className={styles.columns}>
        <div>
          <h2>{ja ? "作り方" : "Build it at your bench"}</h2>
          <ol className={styles.steps}>
            {project.steps.map((step) => <li key={step.title}>
              <h3>{step.title}</h3><p>{step.text}{step.link && <> <a href={step.link.url}>{step.link.label}</a>.</>}</p>
            </li>)}
          </ol>
        </div>
        <aside>
          <h2>{ja ? "部品と準備" : "Parts and setup"}</h2>
          {project.parts.map((part) => <div className={styles.part} key={part.name}>
            <h3>{part.name}</h3><p>{part.note}</p>
            {part.unitPrice !== undefined && <p>US${part.unitPrice.toFixed(2)} · {ja ? "2026年12月11日確認" : "Dec 11, 2026"}</p>}
            <BenchPartLink device={project.device} slug={project.slug} href={part.source} kind={part.unitPrice !== undefined ? "board" : "part"} label={part.unitPrice !== undefined ? (ja ? "販売元を見る" : "Check seller") : (ja ? "設定資料" : "Setup reference")} />
          </div>)}
          <h3>{ja ? "動作の確認" : "Acceptance check"}</h3><p>{project.acceptance}</p>
          <a href={`${ja ? "/ja" : ""}/reverse-engineering/${project.slug}/brief`}>{ja ? "日本語のエージェント向け手順を読む" : "Read the agent brief"} →</a>
        </aside>
      </div>
    </section>
  );
}
