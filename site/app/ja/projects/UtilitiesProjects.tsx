"use client";

import { formatUsd } from "@/lib/tools/sources";
import { benchProjects } from "@/lib/bench-projects";
import { japaneseBench, japaneseBenchBrief } from "@/lib/japanese/BenchJapanese";

import { partNameJa } from "@/app/(en)/tools/_components/UtilitiesParts";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Project, PartStatus, ProjectStatus } from "@/lib/projects/types";
import { CopyButton } from "@/components/CopyButton";
import { appendProjectNotesToBrief, attachPlanToProject, shoppingListText } from "@/lib/projects/build";
import { PROJECTS_CHANGED_EVENT } from "@/lib/projects/local";
import { listProjectsFor, removeProjectFor, getProjectFor, saveProjectFor, useSyncAuth } from "@/lib/ui/project-sync";
import { buildPlanForDevice, buildPlanForProject, platformBuildDeviceIds, deviceNameFor } from "@/lib/build-plan-data";
import { track } from "@/lib/analytics";
import styles from "@/components/japanese/japanese.module.css";

const statuses: Record<ProjectStatus, string> = { draft: "下書き", ordering: "部品を手配中", building: "製作中", done: "完成" };
const partStates: Record<PartStatus, string> = { need: "未入手", ordered: "注文済み", have: "手元にあり" };
const steps: Record<string, string> = { board: "ボードを確認", parts: "部品を用意", research: "資料を確認", assemble: "組み立て", token: "SDK トークンを準備", flash: "書き込み手順を確認", install: "インストール", pair: "ペアリング", try: "動作を確認", print: "ケースを造形" };

export function UtilitiesProjects() {
  const auth = useSyncAuth();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!auth.ready) return;
    let active = true;
    const refresh = () => listProjectsFor(auth.signedIn).then(list => { if (active) setProjects(list); }).catch(() => { if (active) setError(true); });
    void refresh();
    window.addEventListener(PROJECTS_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.removeEventListener(PROJECTS_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [auth.ready, auth.signedIn]);
  return <section className={styles.section}>
    {error && <p role="alert">保存内容を更新できませんでした。接続を確認してください。</p>}
    {!projects ? <p>読み込み中…</p> : !projects.length ? <p>保存した工作はまだありません。テンプレートから工作を選ぶと、ここで部品と進み具合を管理できます。</p> :
      projects.map(p => <article className={styles.card} key={p.id}><h2><Link href={`/ja/projects/${p.id}`}>{p.title}</Link></h2><p>{statuses[p.status]} · {p.synced ? "同期済み" : "ブラウザーに保存"}</p>
        <button type="button" data-agent-danger="true" onClick={async () => {
          if (!window.confirm(`「${p.title}」を削除しますか？`)) return;
          try { await removeProjectFor(p.id, auth.signedIn); setProjects(await listProjectsFor(auth.signedIn)); }
          catch { setError(true); }
        }}>削除</button></article>)}
  </section>;
}

export function UtilitiesProject({ id }: { id: string }) {
  const auth = useSyncAuth();
  const [project, setProject] = useState<Project | null>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!auth.ready) return;
    let active = true;
    getProjectFor(id, auth.signedIn).then(p => { if (active) setProject(p); }).catch(() => {
      if (active) setMessage("読み込めませんでした。接続を確認してください。");
    });
    return () => { active = false; };
  }, [id, auth.ready, auth.signedIn]);
  if (!project) return <p role="status">{message || (project === null ? "この工作が見つかりません。保存したブラウザーまたはアカウントで開いてください。" : "読み込み中…")}</p>;
  const device = project.device_ids[0];
  const bench = benchProjects.find(item => item.slug === project.source && item.device === device);
  const jaBench = bench ? japaneseBench(bench) : null;
  const plan = device ? buildPlanForProject(device, project.source) : null;
  const change = (patch: Partial<Project>) => { setProject({ ...project, ...patch }); setMessage("未保存の変更があります。"); };
  return <form className={styles.section} onSubmit={async e => {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = await saveProjectFor({ ...project, updated_at: new Date().toISOString() }, auth.signedIn);
      setProject(saved.project);
      setMessage(saved.synced ? "アカウントに保存しました。" : "このブラウザーに保存しました。");
    } catch { setMessage("保存できませんでした。もう一度お試しください。"); }
    finally { setBusy(false); }
  }}>
    <fieldset disabled={busy}><legend>工作の編集</legend>
    <p><label>工作名 <input required maxLength={120} value={project.title} onChange={e => change({ title: e.target.value })} /></label></p>
    <p><label>作りたいもの <textarea maxLength={2000} value={project.idea} onChange={e => change({ idea: e.target.value })} /></label></p>
    <label>進行状況 <select value={project.status} onChange={e => change({ status: e.target.value as ProjectStatus })}>{Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
    {plan ? <><h2>{jaBench?.title ?? plan.name}</h2><Link href={jaBench ? `/ja/reverse-engineering/${jaBench.slug}` : `/ja/build/${device}`}>組み立て手順と注意事項を見る</Link><div className={styles.actions}><CopyButton text={jaBench ? jaBench.parts.map(p => `1 × ${p.name}${p.unitPrice === undefined ? "" : ` · US${formatUsd(p.unitPrice)}`}\n${p.source}`).join("\n\n") : shoppingListText(plan)} label="買い物リストをコピー" copiedLabel="コピーしました" /><CopyButton text={appendProjectNotesToBrief(bench ? { ...plan, agent_brief_md: japaneseBenchBrief(bench) } : plan, project)} label="作業メモを含む引き継ぎ資料をコピー" copiedLabel="コピーしました" /></div><h3>部品の準備</h3>{plan.parts.map((p, index) =>
      <p key={p.id}><label>{p.qty} × {partNameJa(p.name)} <select value={project.parts[p.id] ?? "need"} onChange={e => change({ parts: { ...project.parts, [p.id]: e.target.value as PartStatus } })}>{Object.entries(partStates).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></label></p>)}
      <h3>工程のチェックリスト</h3>{plan.steps.map((step, i) => <p key={step.id} id={`step-${i + 1}`}><label><input type="checkbox" checked={!!project.checklist[step.id]} onChange={e => change({ checklist: { ...project.checklist, [step.id]: e.target.checked } })} /> {jaBench?.steps[i]?.title ?? steps[step.id] ?? step.title}</label></p>)}</> :
      <p><label>この工作に使うボード <select defaultValue="" onChange={e => {
        const chosen = buildPlanForDevice(e.target.value);
        if (chosen) { change(attachPlanToProject(project, chosen)); track("idea_board_chosen", { device_id: chosen.device_id }); }
      }}><option value="">選んでください</option>{platformBuildDeviceIds().map(id => <option value={id} key={id}>{deviceNameFor(id) ?? id}</option>)}</select></label></p>}
    <p><label>作業メモ <textarea value={project.notes} maxLength={5000} onChange={e => change({ notes: e.target.value })} /></label></p>
    <button className={styles.primary} type="submit">{busy ? "保存中…" : "変更を保存"}</button>
    </fieldset><p role="status">{message}</p>
  </form>;
}
