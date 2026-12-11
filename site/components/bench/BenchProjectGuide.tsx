import { StartBuildButton } from "@/components/StartBuildButton";
import { proofForBench, type BenchProject } from "@/lib/bench-projects";
import { BenchMedia, BenchPartLink } from "./BenchMedia";
import styles from "./bench.module.css";

export function BenchProjectGuide({ project }: { project: BenchProject }) {
  const proof = proofForBench(project);
  return (
    <section className={styles.guide} aria-label={project.title}>
      <BenchMedia folder={project.key} title={project.title} device={project.device} slug={project.slug} />
      <p className={styles.caption}><strong>Concept render — not yet built.</strong> {project.geometry} <a href={proof.interactive_3d?.source_href}>Blender source</a>.</p>
      <div className={styles.actions}>
        <a className={styles.primary} href={project.download} download>{project.downloadLabel} ↓</a>
        <StartBuildButton deviceId={project.device} source={project.slug} idea={project.summary} className={styles.secondary} label="Save this project" />
      </div>
      <div className={styles.columns}>
        <div>
          <h2>Build it at your bench</h2>
          <ol className={styles.steps}>
            {project.steps.map((step) => <li key={step.title}>
              <h3>{step.title}</h3><p>{step.text}{step.link && <> <a href={step.link.url}>{step.link.label}</a>.</>}</p>
            </li>)}
          </ol>
        </div>
        <aside>
          <h2>Parts and setup</h2>
          {project.parts.map((part) => <div className={styles.part} key={part.name}>
            <h3>{part.name}</h3><p>{part.note}</p>
            {part.unitPrice !== undefined && <p>US${part.unitPrice.toFixed(2)} · Dec 11, 2026</p>}
            <BenchPartLink device={project.device} slug={project.slug} href={part.source} label={part.unitPrice !== undefined ? "Check seller" : "Setup reference"} />
          </div>)}
          <h3>Acceptance check</h3><p>{project.acceptance}</p>
          <a href={`/reverse-engineering/${project.slug}/brief`}>Read the agent brief →</a>
        </aside>
      </div>
    </section>
  );
}
