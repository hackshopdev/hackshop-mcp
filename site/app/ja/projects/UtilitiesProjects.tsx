"use client";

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
import { PROJECTS_CHANGED_EVENT } from "@/lib/projects/local";
import { listProjectsFor, removeProjectFor, getProjectFor, saveProjectFor, useSyncAuth } from "@/lib/ui/project-sync";
import { buildPlanForDevice, buildPlanForProject, platformBuildDeviceIds, deviceNameFor } from "@/lib/build-plan-data";
import { track } from "@/lib/analytics";
import { japaneseSellersFor } from "@/lib/japanese-sellers";
import styles from "@/components/japanese/japanese.module.css";
import own from "./project.module.css";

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
  const lastSaved = useRef<Project | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!auth.ready) return;
    let active = true;
    getProjectFor(id, auth.signedIn).then(p => {
      if (!active) return;
      if (p?.device_ids.length && lastSaved.current?.id !== p.id) track("saved_build_opened", { locale: "ja", synced: p.synced });
      lastSaved.current = p;
      setProject(p);
    }).catch(() => {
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
  const boardShop = device ? japaneseSellersFor(device)[0]?.url : undefined;
  return <form onSubmit={async e => {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = await saveProjectFor({ ...project, updated_at: new Date().toISOString() }, auth.signedIn);
      if (!saved.persisted) throw new Error("storage_unavailable");
      if (lastSaved.current) {
        for (const event of projectMilestones(lastSaved.current, saved.project)) track(event, { locale: "ja", synced: saved.synced });
      }
      lastSaved.current = saved.project;
      setProject(saved.project);
      setMessage(saved.synced ? "アカウントに保存しました。" : saved.error ? "同期できなかったため、このブラウザーにのみ保存しました。" : "このブラウザーに保存しました。");
    } catch {
      track("project_save_failed", { cta_surface: "project_edit_ja" });
      setMessage("保存できませんでした。ブラウザーの空き容量と設定を確認してください。");
    }
    finally { setBusy(false); }
  }}>
    <fieldset disabled={busy} className={own.form} aria-label="製作の部品と手順">
    {plan ? <>
      <section className={own.panel}><h2>{jaBench?.title ?? plan.name}</h2>
        <p className={own.links}>
          {!jaBench && device && JAPANESE_SETUP_GUIDES[device] && <Link href={JAPANESE_SETUP_GUIDES[device]}>日本語のセットアップ手順を読む →</Link>}
          <Link href={jaBench ? `/ja/reverse-engineering/${jaBench.slug}` : `/ja/build/${device}`}>組み立て手順と注意事項を見る →</Link>
          <SharePublic path={jaBench ? `/ja/reverse-engineering/${jaBench.slug}` : `/ja/build/${plan.device_id}`} label="公開ガイドだけを共有" />
        </p>
      </section>
      <section className={own.panel}><h2>部品をそろえる</h2>
        <ul className={own.rows}>{plan.parts.map(p => {
          const href = p.kind === "board" ? boardShop ?? p.buy_url : p.buy_url;
          return <li key={p.id}>
            <span className={own.part}>{p.qty} × {partNameJa(p.name)}
              {href && <a href={href} target="_blank" data-shop-device={plan.device_id} rel="noreferrer" onClick={() => track("part_link_clicked", { device_id: plan.device_id, kind: p.kind, cta_surface: "project_page_ja" })}>販売店を見る ↗</a>}</span>
            <select aria-label={`${partNameJa(p.name)}の状態`} value={project.parts[p.id] ?? "need"} onChange={e => change({ parts: { ...project.parts, [p.id]: e.target.value as PartStatus } })}>{Object.entries(partStates).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select>
          </li>;
        })}</ul>
        <div className={own.copy}><CopyButton text={jaBench ? jaBench.parts.map(p => `1 × ${p.name}${p.unitPrice === undefined ? "" : ` · US${formatUsd(p.unitPrice)}`}\n${p.source}`).join("\n\n") : shoppingListText(plan)} label="買い物リストをコピー" copiedLabel="コピーしました" /></div>
      </section>
      <section className={own.panel}><h2>工程のチェックリスト</h2>
        <ul className={own.rows}>{plan.steps.map((step, i) => <li key={step.id} id={`step-${i + 1}`}><label className={own.step}><input type="checkbox" checked={!!project.checklist[step.id]} onChange={e => change({ checklist: { ...project.checklist, [step.id]: e.target.checked } })} /> {i + 1}. {jaBench?.steps[i]?.title ?? steps[step.id] ?? step.title}</label></li>)}</ul>
      </section>
    </> :
      <section className={own.panel}><label className={own.field}><span>この工作に使うボード</span><select defaultValue="" onChange={e => {
        const chosen = buildPlanForDevice(e.target.value);
        if (chosen) { change(attachPlanToProject(project, chosen)); track("idea_board_chosen", { device_id: chosen.device_id }); }
      }}><option value="">選んでください</option>{platformBuildDeviceIds().map(id => <option value={id} key={id}>{deviceNameFor(id) ?? id}</option>)}</select></label></section>}
    <section className={own.panel}><h2>名前とメモ</h2>
      <label className={own.field}><span>工作名</span><input className={own.text} required maxLength={120} value={project.title} onChange={e => change({ title: e.target.value })} /></label>
      <label className={own.field}><span>進行状況</span><select value={project.status} onChange={e => change({ status: e.target.value as ProjectStatus })}>{Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label className={own.field}><span>作りたいもの</span><textarea maxLength={2000} value={project.idea} onChange={e => change({ idea: e.target.value })} /></label>
      <label className={own.field}><span>作業メモ</span><textarea value={project.notes} maxLength={5000} onChange={e => change({ notes: e.target.value })} /></label>
      {plan && <div className={own.copy}><CopyButton text={appendProjectNotesToBrief(bench ? { ...plan, agent_brief_md: japaneseBenchBrief(bench) } : plan, project)} label="作業メモを含む引き継ぎ資料をコピー" copiedLabel="コピーしました" /></div>}
    </section>
    <div className={own.save}><button className={styles.primary} type="submit">{busy ? "保存中…" : "変更を保存"}</button><p role="status">{message}</p></div>
    </fieldset>
  </form>;
}
