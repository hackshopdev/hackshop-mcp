"use client";

import { useEffect, useState } from "react";
import { StartBuildButton } from "@/components/StartBuildButton";
import { publicShareTarget, sharePublicPage } from "@/lib/public-share";
import { track } from "@/lib/analytics";
import styles from "./stopwatch.module.css";

type Project = {
  id: string;
  title: string;
  maker: string;
  alt: string;
  description: string;
  hardware: string;
  links: { label: string; href: string; download?: boolean }[];
};

const projects: Project[] = [
  {
    id: "counter",
    title: "部品カウンター",
    maker: "Hackshop",
    alt: "個数を表示するStopWatchの3Dイメージ",
    description: "Aボタンで部品を1個追加。数えすぎたらBボタンで1個戻せます。",
    hardware: "C152用のArduinoスケッチ。コンパイル確認済みで、実機でのボタン操作は未検証です。",
    links: [
      { label: "スケッチをダウンロード", href: "/bench/counter/BenchCounter.ino", download: true },
      { label: "部品・書き込み手順", href: "/ja/reverse-engineering/m5stack-stopwatch-bench-counter" },
      { label: "AIにカウンターの作り方を聞く", href: "/ja/reverse-engineering/m5stack-stopwatch-bench-counter#mcp-example" },
    ],
  },
  {
    id: "trackpad",
    title: "Mac用トラックパッド",
    maker: "Hawkie’s App and Game Lab",
    alt: "トラックパッドとして使うStopWatchの3Dイメージ",
    description: "丸い画面をなぞってカーソルを動かし、外周でスクロール。BluetoothとUSB接続に対応します。",
    hardware: "作者の仕様はCST820搭載のC152向け。実機でカーソルの慣性を調整した記録があります。",
    links: [
      { label: "日本語のビルド手順", href: "https://github.com/hawkymisc/m5watch-trackpad/blob/main/README.ja.md" },
      { label: "作者の実機メモ", href: "https://github.com/hawkymisc/m5watch-trackpad/blob/main/SPEC.md" },
    ],
  },
  {
    id: "globe",
    title: "指で回せる地球儀",
    maker: "tsukurugakari",
    alt: "地球儀を表示するStopWatchの3Dイメージ",
    description: "CYBER WATCHは公開されたネットワーク観測データを地球儀に描きます。指で回して各地の動きを追えます。",
    hardware: "作者がCST820搭載機でv0.1.0の起動とデータ更新を確認。CST9217搭載機のピンチ操作は実機未検証です。",
    links: [
      { label: "配布ファイル・導入手順", href: "https://github.com/tsukurugakari/Cyber-Watch/blob/main/INSTALL.md" },
      { label: "作者の実機映像と記録", href: "https://github.com/tsukurugakari/Cyber-Watch#日本語" },
    ],
  },
];

function record(action: string, project: string) {
  track(action, { project, device_id: "m5stack-stopwatch", locale: "ja", cta_surface: "stopwatch_projects" });
}

function ProjectCard({ project, canShare }: { project: Project; canShare: boolean }) {
  const [copyState, setCopyState] = useState<"initial" | "copied" | "manual">("initial");
  const anchor = `project-${project.id}`;
  const path = `/ja/muse/stopwatch#${anchor}`;
  const target = publicShareTarget(path);
  if (!target) throw new Error("Unknown StopWatch project");
  const url = target.url;

  async function copyProjectLink() {
    const result = await sharePublicPage(path, { clipboard: navigator.clipboard });
    if (result === "copied") {
      setCopyState("copied");
      record("project_link_copied", project.id);
    } else {
      setCopyState("manual");
    }
  }

  async function shareProject() {
    const result = await sharePublicPage(path, navigator);
    if (result === "native") record("project_link_shared", project.id);
    if (result === "copied") {
      record("project_link_copied", project.id);
      setCopyState("copied");
    }
    if (result === "manual") setCopyState("manual");
  }

  return (
    <article id={anchor} className={styles.projectCard} aria-labelledby={`${anchor}-title`}>
      <img src={`/renders/m5stack-stopwatch/projects/${project.id}.webp`} alt={project.alt} width={960} height={720} loading="lazy" />
      <div className={styles.projectBody}>
        <p className={styles.maker}>{project.maker}</p>
        <h3 id={`${anchor}-title`}>{project.title}</h3>
        <p>{project.description}</p>
        <p className={styles.hardware}>{project.hardware}</p>
        <div className={styles.projectLinks}>
          {project.links.map(({ label, href, download }) => (
            <a key={href} href={href} download={download}
              onClick={() => record(download ? "project_download_clicked" : "project_resource_opened", project.id)}>
              {label}
            </a>
          ))}
        </div>
        {project.id === "counter" && (
          <StartBuildButton deviceId="m5stack-stopwatch" source="m5stack-stopwatch-bench-counter"
            locale="ja" projectName="StopWatch 部品カウンター" idea={project.description}
            className={styles.saveCounter} label="カウンターを保存" busyLabel="保存中…" />
        )}
        <div className={styles.handoff}>
          <button type="button" data-public-share={target.surface} onClick={copyProjectLink} aria-live="polite">
            {copyState === "copied" ? "リンクをコピーしました" : "PCで続けるリンクをコピー"}
          </button>
          {canShare && <button type="button" data-public-share={target.surface} onClick={shareProject} aria-label={`${project.title}を共有`}>共有</button>}
        </div>
        {copyState === "manual" && (
          <label className={styles.manualLink}>長押ししてリンクをコピー
            <input type="text" readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
          </label>
        )}
      </div>
    </article>
  );
}

export function StopwatchProjects() {
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);
  return (
    <section id="projects" className={styles.projects} aria-labelledby="projects-title">
      <h2 id="projects-title">C152で作れる3つのプロジェクト</h2>
      <p className={styles.projectIntro}>作りたいものを選んで、手順や配布ファイルを開けます。各画像は3Dレンダリングです。<a href="#projects-video">3つの作例を動画で見る ↓</a></p>
      <div className={styles.projectGrid}>
        {projects.map((project) => <ProjectCard project={project} canShare={canShare} key={project.id} />)}
      </div>
    </section>
  );
}
