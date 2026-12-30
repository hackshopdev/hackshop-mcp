"use client";

import { BuildElsewhere } from "@/components/BuildElsewhere";
import { BuildReminder } from "@/components/BuildReminder";
import { BuildProgress, stepName } from "@/components/BuildProgress";
import { Checkpoint } from "@/components/Checkpoint";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import { hardwareWarnings } from "@/lib/japanese/HardwareWarnings";
import { buildOpenProperties, summarizeProject } from "@/lib/ui/project-summary";
import { SharePublic } from "@/components/SharePublic";
import { formatUsd } from "@/lib/tools/sources";
import { benchProjects } from "@/lib/bench-projects";
import { japaneseBench, japaneseBenchBrief } from "@/lib/japanese/BenchJapanese";

import { partNameJa } from "@/app/(en)/tools/_components/UtilitiesParts";
import Link from "next/link";
import { JAPANESE_SETUP_GUIDES } from "@/lib/start-here";
import { useEffect, useRef, useState } from "react";
import type { Project, PartStatus, ProjectStatus } from "@/lib/projects/types";
import { CopyButton } from "@/components/CopyButton";
import { appendProjectNotesToBrief, attachPlanToProject, projectMilestones, shoppingListText } from "@/lib/projects/build";
import { watchLocalProjects } from "@/lib/projects/local";
import { saveInBrowser } from "@/lib/projects/store";
import { openedFromReminder } from "@/lib/reminders/client";
import { listProjectsFor, removeProjectFor, getProjectFor, saveProjectFor, useSyncAuth } from "@/lib/ui/project-sync";
import { buildPlanForDevice, buildPlanForProject, platformBuildDeviceIds, deviceNameFor } from "@/lib/build-plan-data";
import { track } from "@/lib/analytics";
import { japaneseSellersFor } from "@/lib/japanese-sellers";
import styles from "@/components/japanese/japanese.module.css";
import own from "./project.module.css";

const statuses: Record<ProjectStatus, string> = { draft: "下書き", ordering: "部品を手配中", building: "製作中", done: "完成" };
const partStates: Record<PartStatus, string> = { need: "未入手", ordered: "注文済み", have: "手元にあり" };

function projectSteps(project: Project) {
  const device = project.device_ids[0];
  const plan = device ? buildPlanForProject(device, project.source) : null;
  const bench = benchProjects.find(item => item.slug === project.source && item.device === device);
  const jaBench = bench ? japaneseBench(bench) : null;
  const tasks = (plan?.steps ?? []).map((step, i) => ({
    id: step.id,
    title: jaBench?.steps[i]?.title ?? stepName(step, "ja"),
    detail: jaBench?.steps[i]?.text ?? hardwareSteps[step.id]?.[1],
  }));
  return { plan, bench, jaBench, tasks };
}

export function ResumeProjectJa({ project }: { project: Project }) {
  const { tasks } = projectSteps(project);
  if (!tasks.length) return null;
  const { stepsDone, stepsTotal, nextStep, continueHref, reviewStatus } = summarizeProject(project, tasks);
  return <div className={own.resume}>
    <span>{`完了した工程 ${stepsDone} / ${stepsTotal}`}</span>
    {(nextStep || reviewStatus) && <Link href={`/ja${continueHref}`} prefetch={false} scroll={false}
      onClick={() => track("build_next_step_clicked", { locale: "ja", cta_surface: "projects_list", destination: reviewStatus ? "status" : "step" })}>
      {nextStep ? `続きから始める · ${nextStep.number}. ${stepName(tasks[nextStep.number - 1], "ja")}` : "進行状況を確認する"} →
    </Link>}
  </div>;
}

export function UtilitiesProjects() {
  const auth = useSyncAuth();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!auth.ready) return;
    let active = true;
    const refresh = () => listProjectsFor(auth.signedIn).then(list => { if (active) setProjects(list); }).catch(() => { if (active) setError(true); });
    void refresh();
    const unsubscribe = watchLocalProjects(setProjects);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth.ready, auth.signedIn]);
  return <section className={styles.section}>
    {error && <p role="alert">保存内容を更新できませんでした。接続を確認してください。</p>}
    {!projects ? <p>読み込み中…</p> : !projects.length ? <p>保存した工作はまだありません。テンプレートから工作を選ぶと、ここで部品と進み具合を管理できます。</p> :
      projects.map(p => <article className={styles.card} key={p.id}><h2><Link href={`/ja/projects/${p.id}`}>{p.title}</Link></h2><p>{statuses[p.status]} · {p.synced ? "同期済み" : "ブラウザーに保存"}</p>
        <ResumeProjectJa project={p} />
        <button type="button" data-agent-danger="true" onClick={async () => {
          if (!window.confirm(`「${p.title}」を削除しますか？`)) return;
          try { await removeProjectFor(p.id, auth.signedIn); setProjects(await listProjectsFor(auth.signedIn)); }
          catch { setError(true); }
        }}>削除</button></article>)}
  </section>;
}

const SAVED_LOCAL = "このブラウザーに保存済み（自動保存）";
const SAVED_ACCOUNT = "アカウントに保存済み（自動保存）";
const NOT_SAVED = "保存できませんでした。ブラウザーの空き容量と設定を確認してください。";

export function UtilitiesProject({ id }: { id: string }) {
  const auth = useSyncAuth();
  const [project, setProject] = useState<Project | null>();
  const lastSaved = useRef<Project | null>(null);
  const lastMeasured = useRef<Project | null>(null);
  const [message, setMessage] = useState("");
  const unsynced = useRef<Project | null>(null);
  useEffect(() => {
    if (!auth.ready) return;
    let active = true;
    getProjectFor(id, auth.signedIn).then(p => {
      if (!active) return;
      if (p?.device_ids.length && lastSaved.current?.id !== p.id) track("saved_build_opened", buildOpenProperties(p, "ja"));
      if (p && lastSaved.current?.id !== p.id && openedFromReminder()) track("build_reminder_opened", { locale: "ja", found: true });
      lastSaved.current = lastMeasured.current = p;
      setProject(p);
      if (p) setMessage(p.synced ? SAVED_ACCOUNT : SAVED_LOCAL);
    }).catch(() => {
      if (active) setMessage("読み込めませんでした。接続を確認してください。");
    });
    return () => { active = false; };
  }, [id, auth.ready, auth.signedIn]);

  // Saves like the English page (ProjectDetailClient): the browser copy at
  // once, the account copy when typing pauses.
  useEffect(() => {
    if (!project || JSON.stringify(project) === JSON.stringify(lastSaved.current)) return;
    const settle = (saved: Project, synced: boolean) => {
      if (lastMeasured.current) {
        const plan = buildPlanForProject(saved.device_ids[0] ?? "", saved.source);
        for (const event of projectMilestones(lastMeasured.current, saved, plan?.steps)) track(event, { locale: "ja", synced });
      }
      lastMeasured.current = saved;
    };
    const local = saveInBrowser(project);
    if (local.error === "invalid" || (!auth.signedIn && !local.persisted)) {
      unsynced.current = null;
      if (local.error !== "invalid") track("project_save_failed", { cta_surface: "project_edit_ja" });
      setMessage(local.error !== "invalid" ? NOT_SAVED : project.title.length ? "保存できない内容があります。入力を確認してください。" : "保存するには工作名を入力してください。");
      return;
    }
    if (local.persisted) settle(local.project, false);
    if (!auth.signedIn) {
      lastSaved.current = project;
      setMessage(SAVED_LOCAL);
      return;
    }
    setMessage("保存中…");
    unsynced.current = project;
    let active = true;
    const timer = window.setTimeout(async () => {
      unsynced.current = null;
      const result = await saveProjectFor(project, true);
      if (!active) return;
      if (!result.persisted) {
        track("project_save_failed", { cta_surface: "project_edit_ja" });
        setMessage(NOT_SAVED);
        return;
      }
      settle(result.project, result.synced);
      lastSaved.current = result.project;
      setProject(result.project);
      setMessage(result.synced ? SAVED_ACCOUNT : "同期できなかったため、このブラウザーにのみ保存しました。");
    }, 600);
    return () => { active = false; window.clearTimeout(timer); };
  }, [project, auth.signedIn]);

  // Leaving during that pause still syncs the last change.
  useEffect(() => () => {
    if (unsynced.current) void saveProjectFor(unsynced.current, true);
  }, []);

  if (!project) return <>
    <p role="status">{message || (project === null ? "この工作が見つかりません。保存したブラウザーまたはアカウントで開いてください。" : "読み込み中…")}</p>
    {project === null && <BuildElsewhere locale="ja" buttonClass={styles.primary} />}
  </>;
  const device = project.device_ids[0];
  const { plan, bench, jaBench, tasks } = projectSteps(project);
  const change = (patch: Partial<Project>) => setProject(current => current && { ...current, ...patch });
  const boardShop = device ? japaneseSellersFor(device)[0]?.url : undefined;
  return <div className={own.form} role="group" aria-label="製作の部品と手順">
    {plan ? <>
      <section className={own.panel}><h2>{jaBench?.title ?? plan.name}</h2>
        <BuildProgress project={project} steps={tasks} locale="ja"
          onPartsReady={parts => change({ checklist: { ...project.checklist, parts } })} />
        <Checkpoint plan={plan} steps={tasks} project={project} locale="ja" />
        <p className={own.links}>
          {!jaBench && device && JAPANESE_SETUP_GUIDES[device] && <Link href={JAPANESE_SETUP_GUIDES[device]}>日本語のセットアップ手順を読む →</Link>}
          <Link href={jaBench ? `/ja/reverse-engineering/${jaBench.slug}` : `/ja/build/${device}`}>組み立て手順と注意事項を見る →</Link>
          <SharePublic path={jaBench ? `/ja/reverse-engineering/${jaBench.slug}` : `/ja/build/${plan.device_id}`} label="公開ガイドだけを共有" />
        </p>
      </section>
      <BuildReminder project={project} stepIds={tasks.map(step => step.id)} locale="ja" />
      <section className={own.panel} id="parts"><h2>部品をそろえる</h2>
        <ul className={own.rows}>{plan.parts.map(p => {
          const href = p.kind === "board" ? boardShop ?? p.buy_url : p.buy_url;
          return <li key={p.id}>
            <span className={own.part}>{p.qty} × {partNameJa(p.name)}
              {href && <a href={href} target="_blank" data-shop-device={plan.device_id} rel="noreferrer" onClick={() => track("part_link_clicked", { device_id: plan.device_id, kind: p.kind, cta_surface: "project_page_ja" })}>販売店を見る ↗</a>}</span>
            <select aria-label={`${partNameJa(p.name)}の状態`} value={project.parts[p.id] ?? "need"} onChange={e => change({ parts: { ...project.parts, [p.id]: e.target.value as PartStatus } })}>{Object.entries(partStates).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select>
          </li>;
        })}</ul>
        {tasks[0]?.id === "parts" && <p className={own.links}><a href="#step-1">部品の確認に戻る ↑</a></p>}
        <div className={own.copy}><CopyButton text={jaBench ? jaBench.parts.map(p => `1 × ${p.name}${p.unitPrice === undefined ? "" : ` · US${formatUsd(p.unitPrice)}`}\n${p.source}`).join("\n\n") : shoppingListText(plan)} label="買い物リストをコピー" copiedLabel="コピーしました" onCopied={() => track("parts_list_copied", { locale: "ja" })} /></div>
      </section>
      <section className={own.panel}><h2>工程のチェックリスト</h2>
        {tasks[0]?.id === "parts" && <a href="#step-1">1. 部品の確認{project.checklist.parts ? " ✓" : ""} ↑</a>}
        <ul className={own.rows}>{tasks.map((step, i) => i === 0 && step.id === "parts" ? null :
          <li key={step.id} id={`step-${i + 1}`}>
            {step.id === "flash" && <>
              {plan.warnings.map(w => <p key={w}>{hardwareWarnings[w] ?? <span lang="en">{w}</span>}</p>)}
              {plan.flash && <a href={plan.flash.source} target="_blank" rel="noreferrer">機種別の注意事項と復旧方法を確認する（英語） ↗</a>}
            </>}
            <label className={own.step}>
              <input type="checkbox" data-build-task="" checked={!!project.checklist[step.id]}
                onChange={e => change({ checklist: { ...project.checklist, [step.id]: e.target.checked } })} />
              {i + 1}. {step.title}
            </label>
            {step.detail && <p className={own.detail}>{step.detail}</p>}
            {step.id === "sd-card" && JAPANESE_SETUP_GUIDES[device] && <Link href={JAPANESE_SETUP_GUIDES[device]}>書き込み手順を確認する →</Link>}
          </li>)}</ul>
      </section>
    </> :
      <section className={own.panel}><label className={own.field}><span>この工作に使うボード</span><select defaultValue="" onChange={e => {
        const chosen = buildPlanForDevice(e.target.value);
        if (chosen) { change(attachPlanToProject(project, chosen)); track("idea_board_chosen", { device_id: chosen.device_id }); }
      }}><option value="">選んでください</option>{platformBuildDeviceIds().map(id => <option value={id} key={id}>{deviceNameFor(id) ?? id}</option>)}</select></label></section>}
    <section className={own.panel}><h2>名前とメモ</h2>
      <label className={own.field}><span>工作名</span><input className={own.text} required maxLength={120} value={project.title} onChange={e => change({ title: e.target.value })} /></label>
      <label className={own.field}><span>進行状況</span><select id="build-status" value={project.status} onChange={e => change({ status: e.target.value as ProjectStatus })}>{Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label className={own.field}><span>作りたいもの</span><textarea maxLength={2000} value={project.idea} onChange={e => change({ idea: e.target.value })} /></label>
      <label className={own.field}><span>作業メモ</span><textarea value={project.notes} maxLength={5000} onChange={e => change({ notes: e.target.value })} /></label>
      {plan && <div className={own.copy}><CopyButton text={appendProjectNotesToBrief(bench ? { ...plan, agent_brief_md: japaneseBenchBrief(bench) } : plan, project)} label="作業メモを含む引き継ぎ資料をコピー" copiedLabel="コピーしました" /></div>}
    </section>
    <div className={own.save}><p role="status">{message}</p></div>
  </div>;
}
