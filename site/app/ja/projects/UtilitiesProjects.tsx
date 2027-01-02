"use client";

import { SavedIdeaPlanner } from "@/components/SavedIdeaPlanner";
import { BuildElsewhere } from "@/components/BuildElsewhere";
import { BuildReminder } from "@/components/BuildReminder";
import { BuildStepLinks, StepDetail } from "@/components/japanese/BuildStepLinks";
import { ProjectTitle } from "@/components/ProjectTitle";
import { BuildProgress, stepName } from "@/components/BuildProgress";
import { BuildOutcome } from "@/components/BuildOutcome";
import { Checkpoint } from "@/components/Checkpoint";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import { hardwareWarnings } from "@/lib/japanese/HardwareWarnings";
import { buildOpenProperties, summarizeProject } from "@/lib/ui/project-summary";
import { SharePublic } from "@/components/SharePublic";
import { formatUsd } from "@/lib/tools/sources";
import { benchProjects } from "@/lib/bench-projects";
import { SavedBenchLink } from "@/components/bench/SavedBenchLink";
import { japaneseBench, japaneseBenchBrief } from "@/lib/japanese/BenchJapanese";

import Link from "next/link";
import { JAPANESE_SETUP_GUIDES } from "@/lib/start-here";
import { useEffect, useRef, useState } from "react";
import type { Project, PartStatus, ProjectStatus } from "@/lib/projects/types";
import { TellMyAgent } from "@/components/TellMyAgent";
import { generalPromptJa } from "@/lib/japanese/PlannerCopy";
import { CopyButton } from "@/components/CopyButton";
import { appendProjectNotesToBrief, attachPlanToProject, savedIdeaBoard, projectMilestoneProperties, projectMilestones } from "@/lib/projects/build";
import { watchLocalProjects } from "@/lib/projects/local";
import { beginProjectSave } from "@/lib/projects/store";
import { openedFromReminder } from "@/lib/reminders/guide";
import { listProjectsFor, removeProjectFor, getProjectFor, useSyncAuth } from "@/lib/ui/project-sync";
import { buildPlanForDevice, buildPlanForProject } from "@/lib/build-plan-data";
import { track } from "@/lib/analytics";
import { JapaneseListTotal, JapanesePartOffers } from "@/components/japanese/JapanesePartOffers";
import { japaneseListText, japaneseShoppingList } from "@/lib/japanese/shopping-list";
import { PART_STATUS_LABELS_JA } from "@/lib/ui/labels";
import { reviewParts } from "@/lib/projects/parts-review";
import styles from "@/components/japanese/japanese.module.css";
import own from "./project.module.css";

const statuses: Record<ProjectStatus, string> = { draft: "下書き", ordering: "部品を手配中", building: "製作中", done: "完成" };

function projectSteps(project: Project) {
  const device = project.device_ids[0];
  const plan = device ? buildPlanForProject(device, project.source, "ja") : null;
  const bench = benchProjects.find(item => item.slug === project.source && item.device === device);
  const jaBench = bench ? japaneseBench(bench) : null;
  const task = plan?.useCase;
  const tasks = (plan?.steps ?? []).map((step, i) => {
    const id = step.id;
    if (id === task?.step.id || (task?.stand && id === "print")) {
      return { id, title: step.title, detail: step.body_md };
    }
    const title = jaBench?.steps[i]?.title ?? stepName(step, "ja");
    if (task?.stand && id === "assemble") return { id, title, detail: task.stand.placement };
    if (task && id === "try") return { id, title, detail: `Museに「${task.trial}」と頼み、画面に文字が表示されるか確かめます。` };
    return { id, title, title_ja: step.title_ja, detail: jaBench?.steps[i]?.text ?? step.body_ja ?? hardwareSteps[id]?.[1] };
  });
  return { plan, bench, jaBench, tasks };
}

export function ResumeProjectJa({ project }: { project: Project }) {
  const { tasks, plan } = projectSteps(project);
  if (!tasks.length) return null;
  const { stepsDone, stepsTotal, nextStep, continueHref, reviewStatus } = summarizeProject(project, tasks);
  return <div className={own.resume}>
    {plan?.useCase && project.title !== plan.useCase.title && <span>{plan.useCase.title}</span>}
    <span>{`完了した工程 ${stepsDone} / ${stepsTotal}`}</span>
    {(nextStep || reviewStatus) && <Link href={`/ja${continueHref}`} prefetch={false} scroll={false}
      onClick={() => track("build_next_step_clicked", { locale: "ja", cta_surface: "projects_list", destination: reviewStatus ? "status" : "step" })}>
      {nextStep ? `続きから始める · ${nextStep.number}. ${nextStep.title}` : "進行状況を確認する"} →
    </Link>}
  </div>;
}

export function UtilitiesProjects() {
  const auth = useSyncAuth();
  return <ProjectsList key={auth.owner} auth={auth} />;
}

function ProjectsList({ auth }: { auth: ReturnType<typeof useSyncAuth> }) {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!auth.ready) return;
    let active = true;
    const refresh = () => listProjectsFor(auth.signedIn, auth.owner).then(list => { if (active) setProjects(list); }).catch(() => { if (active) setError(true); });
    void refresh();
    const unsubscribe = watchLocalProjects(setProjects, auth.owner);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth.ready, auth.signedIn, auth.owner]);
  return <section className={styles.section}>
    {error && <p role="alert">保存内容を更新できませんでした。接続を確認してください。</p>}
    {!projects ? <p>読み込み中…</p> : !projects.length ? <p>保存した工作はまだありません。テンプレートから工作を選ぶと、ここで部品と進み具合を管理できます。</p> :
      projects.map(p => <article className={styles.card} key={p.id}><h2><Link href={`/ja/projects/${p.id}`}>{p.title}</Link></h2><p>{statuses[p.status]} · {p.synced ? "同期済み" : "ブラウザーに保存"}</p>
        <ResumeProjectJa project={p} />
        <button type="button" data-agent-danger="true" onClick={async () => {
          if (!window.confirm(`「${p.title}」を削除しますか？`)) return;
          try { await removeProjectFor(p.id, auth.signedIn, auth.owner); setProjects(await listProjectsFor(auth.signedIn, auth.owner)); }
          catch { setError(true); }
        }}>削除</button></article>)}
  </section>;
}

const SAVED_LOCAL = "このブラウザーに保存済み（自動保存）";
const SAVED_ACCOUNT = "アカウントに保存済み（自動保存）";
const NOT_SAVED = "保存できませんでした。ブラウザーの空き容量と設定を確認してください。";

export function UtilitiesProject({ id }: { id: string }) {
  const auth = useSyncAuth();
  const openedId = useRef<string | null>(null);
  return <ProjectEditor key={`${id}:${auth.owner ?? ""}`} id={id} auth={auth} openedId={openedId} />;
}

function ProjectEditor({ id, auth, openedId }: {
  id: string; auth: ReturnType<typeof useSyncAuth>; openedId: { current: string | null };
}) {
  const [project, setProject] = useState<Project | null>();
  const lastSaved = useRef<Project | null>(null);
  const lastMeasured = useRef<Project | null>(null);
  const [message, setMessage] = useState("");
  const unsynced = useRef<ReturnType<typeof beginProjectSave> | null>(null);
  useEffect(() => {
    if (!auth.ready) return;
    let active = true;
    getProjectFor(id, auth.signedIn, auth.owner).then(p => {
      if (!active) return;
      if (p && openedId.current !== id) {
        openedId.current = id;
        if (p.device_ids.length) track("saved_build_opened", buildOpenProperties(p, "ja"));
        if (openedFromReminder(p, "ja")) track("build_reminder_opened", { locale: "ja", found: true });
      }
      lastSaved.current = lastMeasured.current = p;
      setProject(p);
      if (p) setMessage(p.synced ? SAVED_ACCOUNT : SAVED_LOCAL);
    }).catch(() => {
      if (active) setMessage("読み込めませんでした。接続を確認してください。");
    });
    return () => { active = false; };
  }, [id, auth.ready, auth.signedIn, auth.owner, openedId]);

  // Saves like the English page (ProjectDetailClient): the browser copy at
  // once, the account copy when typing pauses.
  useEffect(() => {
    if (!project || project === lastSaved.current) return;
    const settle = (saved: Project, synced: boolean) => {
      if (lastMeasured.current) {
        const plan = buildPlanForProject(saved.device_ids[0] ?? "", saved.source, "ja");
        const attached = savedIdeaBoard(lastMeasured.current, saved, plan);
        if (attached) track("idea_board_saved", { locale: "ja", device_id: attached, synced });
        for (const event of projectMilestones(lastMeasured.current, saved, plan?.steps)) {
          track(event, projectMilestoneProperties(plan, "ja", synced));
        }
      }
      lastMeasured.current = saved;
    };
    const pending = beginProjectSave(project, auth.owner);
    const { local } = pending;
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
    unsynced.current = pending;
    let active = true;
    const timer = window.setTimeout(async () => {
      unsynced.current = null;
      const result = await pending.sync();
      if (!active) return;
      if (result.error === "superseded") {
        setMessage("別の画面でこの工作が変更されました。編集を続ける前に再読み込みしてください。");
        return;
      }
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
  }, [project, auth.signedIn, auth.owner]);

  // Leaving during that pause still syncs the last change.
  useEffect(() => () => {
    void unsynced.current?.sync();
  }, [auth.owner]);

  if (!project) return <>
    <p role="status">{message || (project === null ? "この工作が見つかりません。保存したブラウザーまたはアカウントで開いてください。" : "読み込み中…")}</p>
    {project === null && <BuildElsewhere locale="ja" buttonClass={styles.primary} />}
  </>;
  const device = project.device_ids[0];
  const { plan, bench, jaBench, tasks } = projectSteps(project);
  const change = (patch: Partial<Project>) => setProject(current => current && { ...current, ...patch });
  const list = plan && japaneseShoppingList(plan);
  const { missing, required, have, ordered } = reviewParts(list?.items ?? [], project.parts);
  const filter = !jaBench && missing.size ? missing : undefined;
  return <div className={own.form} role="group" aria-label="製作の部品と手順">
    {plan && list ? <>
      <section className={own.panel}><h2>{jaBench?.title ?? plan.useCase?.title ?? plan.name}</h2>
        {plan.useCase && <p>
          <Link href={plan.useCase.path}>{plan.name}の活用例を見る →</Link>{" "}{plan.useCase.goal}
        </p>}
        <BuildProgress project={project} steps={tasks} locale="ja" localizedTitles
          firstBench={jaBench && tasks[0]?.id === "bench-1" ? {
            project: jaBench, onCheck: checked => change({ checklist: { ...project.checklist, "bench-1": checked } }),
          } : undefined}
          parts={list.items} onPartStatus={(id, status) => change({ parts: { ...project.parts, [id]: status } })}
          onPartsReady={parts => change({ checklist: { ...project.checklist, parts } })} />
        <Checkpoint plan={plan} steps={tasks} project={project} locale="ja" />
        <p className={own.links}>
          {!jaBench && device && JAPANESE_SETUP_GUIDES[device] && <Link href={JAPANESE_SETUP_GUIDES[device]}>日本語のセットアップ手順を読む →</Link>}
          <Link href={jaBench ? `/ja/reverse-engineering/${jaBench.slug}` : `/ja/build/${device}`}>{tasks.some(s => s.id === "research") ? "型番の確認方法と注意事項を見る →" : "組み立て手順と注意事項を見る →"}</Link>
          <SharePublic path={plan.useCase?.path ?? (jaBench ? `/ja/reverse-engineering/${jaBench.slug}` : `/ja/build/${plan.device_id}`)} label="公開ガイドだけを共有" />
        </p>
      </section>
      <BuildReminder project={project} stepIds={tasks.map(step => step.id)} locale="ja" />
      <section className={own.panel} id="parts"><h2>部品をそろえる</h2>
        <p aria-live="polite">必須部品のうち手元にあるもの {have} / {required} 個{ordered > 0 && `・注文済み ${ordered} 個`}{missing.size > 0 && `・未入手 ${required - have - ordered} 個`}</p>
        <JapaneseListTotal list={list} />
        <ul className={own.rows}>{list.items.map(item =>
          <li key={item.id}>
            <div className={own.part}><strong>{item.qty} × {item.name}{item.required ? "" : "（任意）"}</strong>
              <JapanesePartOffers item={item} deviceId={plan.device_id} surface="project_page_ja" /></div>
            <select data-project-select="" aria-label={`${item.name}の状態`} value={project.parts[item.id] ?? "need"} onChange={e => change({ parts: { ...project.parts, [item.id]: e.target.value as PartStatus } })}>{Object.entries(PART_STATUS_LABELS_JA).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select>
          </li>)}</ul>
        {tasks[0]?.id === "parts" && <p className={own.links}><a href="#step-1">部品の確認に戻る ↑</a></p>}
        <div className={own.copy}><CopyButton
          text={jaBench ? jaBench.parts.map(p => `1 × ${p.name}${p.unitPrice === undefined ? "" : ` · US${formatUsd(p.unitPrice)}`}\n${p.source}`).join("\n\n") : japaneseListText(plan, filter)}
          label={filter ? "未入手の必須部品をコピー" : "部品表をすべてコピー"} copiedLabel="コピーしました"
          onCopied={() => track("parts_list_copied", { locale: "ja" })} /></div>
      </section>
      <section className={own.panel}><h2>工程のチェックリスト</h2>
        {jaBench && <a href="#step-1">1. {jaBench.steps[0].title}{project.checklist["bench-1"] ? " ✓" : ""} ↑</a>}
        {tasks[0]?.id === "parts" && <a href="#step-1">1. 部品の確認{project.checklist.parts ? " ✓" : ""} ↑</a>}
        <ul className={own.rows}>{tasks.map((step, i) => i === 0 && (step.id === "parts" || (jaBench && step.id === "bench-1")) ? null :
          <li key={step.id} id={`step-${i + 1}`}>
            {step.id === "flash" && <>
              {plan.warnings.map(w => <p key={w}>{hardwareWarnings[w] ?? <span lang="en">{w}</span>}</p>)}
              {plan.flash && !plan.steps[i].links.some(link => link.url === plan.flash?.source) &&
                <a href={plan.flash.source} target="_blank" rel="noreferrer">機種別の注意事項と復旧方法を確認する（英語） ↗</a>}
            </>}
            <label className={own.step}>
              <input type="checkbox" data-build-task="" checked={!!project.checklist[step.id]}
                onChange={e => change({ checklist: { ...project.checklist, [step.id]: e.target.checked } })} />
              {i + 1}. {step.title}
            </label>
            {step.detail && <StepDetail id={step.id} text={step.detail} className={own.detail} />}
            {jaBench && <SavedBenchLink project={jaBench} index={i} locale="ja" />}
            {!jaBench && step.id !== plan.useCase?.step.id && <BuildStepLinks step={plan.steps[i]} plan={plan} saved />}
            {plan.useCase?.step.id === step.id && plan.useCase.step.links.map(link =>
              <Link key={link.url} href={new URL(link.url).pathname}>{link.label} →</Link>)}
            {step.id === "sd-card" && JAPANESE_SETUP_GUIDES[device] && <Link href={JAPANESE_SETUP_GUIDES[device]}>書き込み手順を確認する →</Link>}
          </li>)}</ul>
        <BuildOutcome project={project} plan={plan} locale="ja" onDone={() => change({ status: "done" })} />
      </section>
    </> : project.device_ids.length === 0 ?
      <section className={own.panel}>
        <h2>保存したアイデアを形にする</h2>
        <p>コピーする依頼文にはアイデアが入ります。チャットのリンクからは、アイデアを送らずに相談を始められます。</p>
        <TellMyAgent locale="ja" surface="idea_project_ja" label="アイデアを含む依頼文をコピー"
          chatPrompt={generalPromptJa}
          prompt={`${generalPromptJa}\n作りたいものは次のとおりです。すでに書いてあることは聞かず、不明な点だけ確認してください。\n${project.idea || project.title}`} />
        <SavedIdeaPlanner key={project.id} projectId={project.id} locale="ja" idea={project.idea} onEdit={idea => change({ idea })}
          onUseBoard={id => {
            const chosen = buildPlanForDevice(id);
            if (!chosen) return;
            change(attachPlanToProject(project, chosen));
            window.scrollTo({ top: 0, behavior: "instant" });
          }} />
      </section> :
      <section className={own.panel}>
        <h2>この機種の手順を表示できません</h2>
        <p>工作名とメモはそのまま残ります。<Link href="/ja/muse">ボードの一覧を見る</Link></p>
      </section>}
    <section className={own.panel}><h2>名前とメモ</h2>
      <label className={own.field}><span>工作名</span><ProjectTitle locale="ja" value={project.title} onChange={title => change({ title })} /></label>
      <label className={own.field}><span>進行状況</span><select data-project-select="" id="build-status" value={project.status} onChange={e => change({ status: e.target.value as ProjectStatus })}>{Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      {project.device_ids.length > 0 && <label className={own.field}><span>作りたいもの</span><textarea data-private="" maxLength={2000} value={project.idea} onChange={e => change({ idea: e.target.value })} /></label>}
      <label className={own.field}><span>作業メモ</span><textarea data-private="" value={project.notes} maxLength={5000} onChange={e => change({ notes: e.target.value })} /></label>
      {plan && <div className={own.copy}><CopyButton text={appendProjectNotesToBrief(bench ? { ...plan, agent_brief_md: japaneseBenchBrief(bench) } : plan, project)} label="作業メモを含む引き継ぎ資料をコピー" copiedLabel="コピーしました" /></div>}
    </section>
    <div className={own.save}><p role="status">{message}</p></div>
  </div>;
}
