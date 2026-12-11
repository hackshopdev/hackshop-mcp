import Link from "next/link";
import { BenchDownload } from "@/components/bench/BenchMedia";
import { TellMyAgent } from "@/components/TellMyAgent";
import { makerProjectPath, makerPhotoStatus, blenderSource } from "@/lib/maker-projects";
import type { MakerLocale, MakerProjectGuide } from "@/lib/maker-projects/types";
import type { ReverseEngineeringExample } from "@/lib/core/reverse-engineering";
import { jsonForScript } from "@/lib/seo-schema";
import { ProjectMedia } from "./ProjectMedia";
import styles from "./maker-projects.module.css";

const renderDescriptions: Record<string, Record<MakerLocale, string>> = {
  "clockworkpi-picocalc": {
    en: "A PicoCalc handheld with a BASIC program on the screen above its compact keyboard.",
    ja: "小型キーボードの上の画面にBASICプログラムを表示したPicoCalc。",
  },
  "seeed-reterminal-sticky": {
    en: "A reTerminal Sticky with a light control on its portrait e-paper screen and buttons along the side.",
    ja: "縦長の電子ペーパー画面に照明スイッチを表示したreTerminal Sticky。側面に操作ボタンが並ぶ。",
  },
  "waveshare-esp32-s3-touch-lcd-4-3b": {
    en: "A Waveshare 4.3B dashboard with a landscape screen in an orange desktop enclosure.",
    ja: "オレンジ色の卓上ケースに収めたWaveshare 4.3B。横長の画面にダッシュボードを表示している。",
  },
};

export function MakerGuide({ project, example, locale }: {
  project: MakerProjectGuide; example: ReverseEngineeringExample; locale: MakerLocale;
}) {
  const ja = locale === "ja";
  const copy = project[locale];
  const path = makerProjectPath(project, locale);
  const base = ja ? "/ja" : "";
  const brief = "https://www.hackshop.dev" + path + "/brief";
  const prompt = ja
    ? `${brief} を読み、${copy.title}に必要な機材と手順を日本語で説明してください。まず手元の型番を一緒に確認してください。`
    : `Help me build this project: ${copy.title}. Read ${brief}, confirm my model, and walk me through the parts, steps and checks.`;
  const schema = {
    "@context": "https://schema.org", "@type": "TechArticle", headline: copy.title,
    description: copy.summary, inLanguage: locale, url: "https://www.hackshop.dev" + path,
    author: { "@type": "Organization", name: "Hackshop", url: "https://www.hackshop.dev" },
    image: "https://www.hackshop.dev/renders/" + project.deviceId + "/hero.webp",
    dateModified: example.last_verified, citation: project.sourceLinks.map(source => source.url),
  };
  return <article className={styles.guide} lang={locale}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(schema) }} />
    <nav className={styles.nav} aria-label={ja ? "ガイドのナビゲーション" : "Guide navigation"}>
      <Link href={base + "/reverse-engineering"}>← {ja ? "作例ライブラリ" : "Project library"}</Link>
      <Link href={makerProjectPath(project, ja ? "en" : "ja")} hrefLang={ja ? "en" : "ja"} lang={ja ? "en" : "ja"}>{ja ? "English" : "日本語"}</Link>
    </nav>
    <header className={styles.hero}>
      <div className={styles.intro}>
        <Link className={styles.device} href={base + "/devices/" + project.deviceId}>{example.device_name}</Link>
        <h1>{copy.title}</h1>
        <p>{copy.summary}</p>
        <div className={styles.actions}>
          <a className={styles.primary} href="#steps">{ja ? "作り方を見る" : "Read build steps"} ↓</a>
          {project.download && <BenchDownload href={project.download} label={copy.downloadLabel ?? (ja ? "ファイルを取得" : "Project download")}
            device={project.deviceId} project={project.slug} locale={locale} className={styles.secondary} />}
        </div>
      </div>
      <figure className={styles.figure}>
        <img src={`/renders/${project.deviceId}/hero.webp`} srcSet={`/renders/${project.deviceId}/poster.webp 720w, /renders/${project.deviceId}/hero.webp 1280w`}
          sizes="(max-width: 760px) 100vw, 55vw" alt={renderDescriptions[project.deviceId]?.[locale] ?? example.device_name}
          width={1280} height={960} fetchPriority="high" />
        <figcaption>
          {ja ? "Hackshopによる3Dイラスト。" : "3D illustration by Hackshop. "}
          <a href={blenderSource}>{ja ? "Blenderの生成スクリプト" : "Blender source"}</a>
        </figcaption>
      </figure>
    </header>
    <div className={styles.workbench}>
      <section className={styles.demonstration} aria-labelledby="demo">
        <h2 id="demo">{ja ? "動画と3Dモデル" : "Demo and 3D model"}</h2>
        <ProjectMedia deviceId={project.deviceId} slug={project.slug} title={copy.title} locale={locale} />
        <p className={styles.sceneSource}>{makerPhotoStatus(project, locale)}</p>
      </section>
      <aside className={styles.parts} aria-labelledby="parts">
        <h2 id="parts">{ja ? "用意するもの" : "What you need"}</h2>
        <ul>{copy.parts.map(part => <li key={part}>{part}</li>)}</ul>
      </aside>
    </div>
    <div className={styles.instructions}>
      <section id="steps" aria-labelledby="steps-heading">
        <h2 id="steps-heading">{ja ? "作り方" : "Build steps"}</h2>
        <ol className={styles.steps}>{copy.steps.map(step => <li key={step.title}>
          <h3>{step.title}</h3><p>{step.text}</p>
        </li>)}</ol>
      </section>
      <div className={styles.notes}>
        <section aria-labelledby="checks"><h2 id="checks">{ja ? "動作の確認" : "Check your build"}</h2>
          <ul>{copy.checks.map(check => <li key={check}>{check}</li>)}</ul>
        </section>
        <section aria-labelledby="evidence"><h2 id="evidence">{ja ? "検証状況" : "What’s been tested"}</h2><p>{copy.evidence}</p></section>
      </div>
    </div>
    <section className={styles.sources} aria-labelledby="sources"><h2 id="sources">{ja ? "作者と出典" : "Maker and sources"}</h2>
      <p>{project.credit}</p>
      <ul>{project.sourceLinks.map(source => <li key={source.url}>
        <a href={source.url}>{ja ? source.labelJa ?? source.label : source.label} ↗</a>
      </li>)}</ul>
    </section>
    <div className={styles.bottom}>
      <TellMyAgent prompt={prompt} surface={project.slug} locale={locale} label={ja ? "AIへの依頼文をコピー" : "Copy a prompt for my agent"} />
      <a href={path + "/brief"}>{ja ? "手順をMarkdownで読む" : "Read the Markdown brief"}</a>
    </div>
  </article>;
}
