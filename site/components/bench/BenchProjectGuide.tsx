import { TellMyAgent } from "@/components/TellMyAgent";
import { StartBuildButton } from "@/components/StartBuildButton";
import { proofForBench, type BenchProject } from "@/lib/bench-projects";
import { BenchDownload, BenchMedia, BenchPartLink } from "./BenchMedia";
import styles from "./bench.module.css";

export function BenchProjectGuide({ project, locale = "en" }: { project: BenchProject; locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const proof = proofForBench(project);
  return (
    <section className={styles.guide} aria-label={project.title}>
      <BenchMedia locale={locale} folder={project.key} title={project.title} device={project.device} slug={project.slug} />
      <p className={styles.caption}><strong>{ja ? "設計のレンダリングです。実機での製作はこれからです。" : "Concept render — not yet built."}</strong> {project.geometry} <a href={proof.interactive_3d?.source_href}>{ja ? "Blender のソース" : "Blender source"}</a>.</p>
      <div className={styles.actions}>
        <BenchDownload className={styles.primary} href={project.download} label={project.downloadLabel} device={project.device} project={project.key} locale={locale} />
        <StartBuildButton deviceId={project.device} source={project.slug} idea={project.summary} projectName={project.title} className={styles.secondary} locale={locale} label={ja ? "この作例を保存" : "Save this project"} busyLabel={ja ? "保存中…" : undefined} />
      </div>
      {project.key === "counter" && <div id="mcp-example" className={styles.recipe}>
        <h2>{ja ? "AIと一緒に部品カウンターを作る" : "Make a parts counter with your agent"}</h2>
        <p>{ja ? "HackshopのMCPを接続したAIに、この依頼文を貼り付けてください。" : "Paste this request into an agent with the Hackshop MCP connector enabled."}</p>
        <blockquote>{counterPrompt(locale)}</blockquote>
        <TellMyAgent locale={locale} surface={ja ? "counter_recipe_ja" : "counter_recipe_en"}
          prompt={counterPrompt(locale)} label={ja ? "依頼文をコピー" : "Copy counter request"} />
        <a href="https://github.com/hackshopdev/hackshop-mcp/blob/main/site/public/agents.md#make-a-parts-counter-with-my-c152">{ja ? "MCPリクエストの例を見る" : "See the two MCP requests"}</a>
      </div>}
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

function counterPrompt(locale: "en" | "ja") {
  return locale === "ja"
    ? "手元のM5Stack StopWatch C152で部品カウンターを作りたいです。Hackshopのget_build_planでdevice_id=m5stack-stopwatchの機種と注意点を確認し、hackshop://bench/counter/briefを読んでください。Arduinoスケッチのリンク、必要な部品、A・A・Bを押したときの確認手順を日本語で教えてください。"
    : "Help me make a parts counter with my M5Stack StopWatch C152. Use Hackshop’s get_build_plan with device_id=m5stack-stopwatch for board checks, then read hackshop://bench/counter/brief. Give me the Arduino sketch link, parts, and the expected result when I press A, A, B.";
}
