"use client";

import { BuildElsewhere } from "./BuildElsewhere";
import { modelReferenceLabel, pairingPath } from "@/lib/build-guide";
import { ProjectTitle } from "./ProjectTitle";
import { BuildProgress } from "./BuildProgress";
import { BuildOutcome } from "./BuildOutcome";
import { SavedBenchLink } from "./bench/SavedBenchLink";
import { BuildReminder } from "./BuildReminder";
import { Checkpoint } from "./Checkpoint";
import { SharePublic } from "@/components/SharePublic";
import Link from "next/link";
import { SignInButton, useUser } from "@/components/auth/ClientAuth";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { benchProjects, benchResourceUri } from "@/lib/bench-projects";
import { buildPlanForDevice, buildPlanForProject } from "@/lib/build-plan-data";
import { clerkEnabled } from "@/lib/auth-config";
import type { BuildPlan } from "@/lib/build-plan/types";
import type { Project, ProjectStatus } from "@/lib/projects/types";
import { GENERAL_AGENT_PROMPT, ideaAgentPrompt } from "@/lib/agent-prompts";
import { nextTaskPrompt } from "@/lib/projects/checkpoint";
import {
  appendProjectNotesToBrief,
  attachPlanToProject,
  savedIdeaBoard,
  projectMilestoneProperties,
  projectMilestones,
} from "@/lib/projects/build";
import { beginProjectSave } from "@/lib/projects/store";
import { track } from "@/lib/analytics";
import { projectStatusLabel } from "@/lib/ui/labels";
import { buildOpenProperties } from "@/lib/ui/project-summary";
import { openedFromReminder } from "@/lib/reminders/guide";
import { getProjectFor, useSyncAuth } from "@/lib/ui/project-sync";
import { AgentHandoff } from "./AgentHandoff";
import { CopyButton } from "./CopyButton";
import { SavedIdeaPlanner } from "./SavedIdeaPlanner";
import { GetPartsPanel } from "./GetPartsPanel";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TellMyAgent } from "./TellMyAgent";
import styles from "./build.module.css";

const statuses: ProjectStatus[] = ["draft", "ordering", "building", "done"];
const LOCAL_LABEL = "Saved in this browser";

export function ProjectDetailClient({ id }: { id: string }) {
  const auth = useSyncAuth();
  const openedId = useRef<string | null>(null);
  return <ProjectEditor key={`${id}:${auth.owner ?? ""}`} id={id} auth={auth} openedId={openedId} />;
}

function ProjectEditor({ id, auth, openedId }: {
  id: string; auth: ReturnType<typeof useSyncAuth>; openedId: { current: string | null };
}) {
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [saveLabel, setSaveLabel] = useState(LOCAL_LABEL);
  const lastSaved = useRef<Project | null>(null);
  const lastMeasured = useRef<Project | null>(null);
  const unsaved = useRef<ReturnType<typeof beginProjectSave> | null>(null);

  // Wait for the session so that a cached account copy cannot skip refresh.
  useEffect(() => {
    if (!auth.ready) return;
    let active = true;
    void getProjectFor(id, auth.signedIn, auth.owner).then(loaded => {
      if (!active) return;
      setProject(loaded);
      lastSaved.current = lastMeasured.current = loaded;
      if (loaded && openedId.current !== id) {
        openedId.current = id;
        if (loaded.device_ids.length) track("saved_build_opened", buildOpenProperties(loaded, "en"));
        if (openedFromReminder(loaded, "en")) track("build_reminder_opened", { locale: "en", found: true });
      }
      setSaveLabel(loaded?.synced ? "Saved to your account" : LOCAL_LABEL);
    });
    return () => {
      active = false;
    };
  }, [id, auth.ready, auth.signedIn, auth.owner, openedId]);

  const plan = useMemo(
    () => buildPlanForProject(project?.device_ids[0] ?? "", project?.source),
    [project?.device_ids, project?.source],
  );

  useEffect(() => {
    // A quick edit followed by undo must replace the first pending revision,
    // even when the undo restores every field of the last account copy.
    if (!project || project === lastSaved.current) return;
    setSaveLabel("Saving...");
    // The browser copy is written at once, so a reload or a click away never
    // loses a tick or a note. Only the synced copy waits for typing to pause.
    const pending = beginProjectSave(project, auth.owner);
    const { local } = pending;
    if (local.error === "invalid") {
      unsaved.current = null;
      setSaveLabel(project.title.length ? "Check your edits before saving." : "Enter a project title to save.");
      return;
    }
    const settle = (saved: Project, synced: boolean) => {
      if (lastMeasured.current) {
        const attached = savedIdeaBoard(lastMeasured.current, saved, plan);
        if (attached) track("idea_board_saved", { locale: "en", device_id: attached, synced });
        for (const event of projectMilestones(lastMeasured.current, saved, plan?.steps)) {
          track(event, projectMilestoneProperties(plan, "en", synced));
        }
      }
      lastMeasured.current = saved;
    };
    if (local.persisted) settle(local.project, false);
    if (!auth.signedIn) {
      unsaved.current = null;
      if (local.persisted) {
        lastSaved.current = project;
        setSaveLabel(LOCAL_LABEL);
      } else {
        track("project_save_failed", { cta_surface: "project_edit" });
        setSaveLabel("Not saved. Check browser storage before leaving.");
      }
      return;
    }
    unsaved.current = pending;
    let active = true;
    const timer = window.setTimeout(async () => {
      unsaved.current = null;
      const result = await pending.sync();
      const saved = result.project;
      if (!active) return;
      if (result.error === "superseded") {
        setSaveLabel("This build changed elsewhere. Reload before editing.");
        return;
      }
      if (!result.persisted) {
        track("project_save_failed", { cta_surface: "project_edit" });
        setSaveLabel("Not saved. Check browser storage before leaving.");
        return;
      }
      settle(saved, result.synced);
      lastSaved.current = saved;
      setProject(saved);
      setSaveLabel(result.synced ? "Saved · just now" : result.error ? "Sync failed, saved in this browser" : LOCAL_LABEL);
    }, 600);
    return () => { active = false; window.clearTimeout(timer); };
  }, [project, auth.signedIn, auth.owner, plan]);

  // Leaving the page inside that pause still syncs the last change.
  useEffect(() => () => {
    void unsaved.current?.sync();
  }, [auth.owner]);

  if (project === undefined) {
    return <ProjectShell><p className={styles.muted}>Loading build...</p></ProjectShell>;
  }

  if (project && project.device_ids.length === 0) {
    return (
      <IdeaProjectView
        project={project}
        saveLabel={saveLabel}
        onChange={(patch) =>
          setProject((current) => (current ? { ...current, ...patch } : current))
        }
        onUseBoard={(deviceId) => {
          const chosen = buildPlanForDevice(deviceId);
          if (!chosen) return;
          setProject((current) => (current ? attachPlanToProject(current, chosen) : current));
          window.scrollTo({ top: 0, behavior: "instant" });
        }}
      />
    );
  }

  if (!project || !plan) {
    return (
      <ProjectShell>
        <div className={styles.panel}>
          <h1>Build not found</h1>
          <p className={styles.muted}>This draft is not in this browser.</p>
          <BuildElsewhere locale="en" buttonClass={styles.secondaryButton} />
          <Link className={styles.primaryButton} href="/projects">
            Back to builds
          </Link>
        </div>
      </ProjectShell>
    );
  }

  const update = (patch: Partial<Project>) => {
    setProject((current) => (current ? { ...current, ...patch } : current));
  };
  const bench = benchProjects.find((item) => item.slug === project.source && item.device === plan.device_id);
  const benchPrompt = bench ? `Walk me through ${bench.title} using ${plan.urls.build_md}. Check the exact model and parts with me, then follow this project's acceptance check. Ask before purchasing or flashing.` : undefined;
  const useCase = plan.useCase;
  const brief = appendProjectNotesToBrief(plan, {
    idea: project.idea,
    notes: project.notes,
  });

  return (
    <ProjectShell>
      <header className={styles.projectsHero}>
        <h1 className={styles.eyebrow}>My build · {projectStatusLabel(project.status)}</h1>
        <ProjectTitle locale="en" value={project.title} onChange={title => update({ title })} />
        <p className={styles.muted} style={{ marginTop: 10 }}>
          {plan.name} · {saveLabel}
        </p>
        {useCase && <p>
          <Link href={useCase.path}>{project.title === useCase.title ? "Project guide" : useCase.title} →</Link>
          {" "}{useCase.goal}
        </p>}
        <BuildProgress project={project} steps={plan.steps} locale="en"
          firstBench={bench && plan.steps[0]?.id === "bench-1" ? {
            project: bench, onCheck: checked => update({ checklist: { ...project.checklist, "bench-1": checked } }),
          } : undefined}
          parts={plan.parts} onPartStatus={(id, status) => update({ parts: { ...project.parts, [id]: status } })}
          onPartsReady={parts => update({ checklist: { ...project.checklist, parts } })} />
        <Checkpoint plan={plan} steps={plan.steps} project={project} locale="en" />
        <div className={styles.actions} style={{ marginTop: 14 }}>
          <TellMyAgent
            prompt={nextTaskPrompt(plan, plan.steps, project, "en")}
            label="Ask about this step"
            surface="project_page"
          />
          <a className={styles.secondaryButton} href="#parts">
            Review parts
          </a>
          <Link className={styles.secondaryButton} href={plan.urls.build_page}>
            Build page
          </Link>
          <SharePublic path={useCase?.path ?? (bench ? `/reverse-engineering/${bench.slug}` : `/build/${plan.device_id}`)} label="Share public guide only" />
        </div>
      </header>

      <BuildReminder project={project} stepIds={plan.steps.map((step) => step.id)} locale="en" />
      <SignedOutBanner />

      <div className={styles.contentGrid}>
        <ProjectRail plan={plan} project={project} />
        <div className={styles.stepStack}>
          <GetPartsPanel
            guidePrompt={benchPrompt}
            idea={useCase?.brief}
            plan={plan}
            projectId={project.id}
            projectTitle={project.title}
            parts={project.parts}
            onPartStatus={(partId, status) =>
              update({ parts: { ...project.parts, [partId]: status } })
            }
          />

          {plan.steps.map((step, index) => index === 0 && (step.id === "parts" || (bench && step.id === "bench-1")) ? null : (
            <section className={styles.stepCard} id={`step-${index + 1}`} key={step.id}>
              <span id={`step-${step.id}`} className={styles.stepAnchor} aria-hidden="true" />
              <div className={styles.stepHeader}>
                <label className={styles.stepCheck}>
                  <input
                    data-build-task=""
                    aria-label={`Mark ${step.title} complete`}
                    type="checkbox"
                    checked={project.checklist[step.id] === true}
                    onChange={(event) =>
                      update({
                        checklist: {
                          ...project.checklist,
                          [step.id]: event.target.checked,
                        },
                      })
                    }
                  />
                </label>
                <div>
                  <h2>
                    {index + 1}. {step.title}
                  </h2>
                  <p className={styles.muted}>{step.why}</p>
                </div>
              </div>
              <div className={styles.markdown}>
                <ReactMarkdown>{step.body_md}</ReactMarkdown>
              </div>
              {step.commands.length > 0 ? (
                <div className={styles.codeBlock}>
                  <pre>
                    <code>{step.commands.join("\n")}</code>
                  </pre>
                  <CopyButton
                    className={styles.copyButton}
                    text={step.commands.join("\n")}
                    label="Copy commands"
                  />
                </div>
              ) : null}
              {bench ? (
                <SavedBenchLink project={bench} index={index} locale="en" className={styles.smallButton} />
              ) : step.links.length > 0 && step.id !== "parts" ? (
                <div className={styles.linkRow}>
                  {step.links.map((link) => (
                    <a
                      className={styles.smallButton}
                      href={pairingPath(link.url, "en") ?? link.url}
                      key={`${link.label}-${link.url}`}
                      target={pairingPath(link.url, "en") ? undefined : "_blank"}
                      rel="noreferrer"
                    >
                      {step.id === "research" ? modelReferenceLabel(link) : link.label}
                    </a>
                  ))}
                </div>
              ) : null}
            </section>
          ))}

          <BuildOutcome project={project} plan={plan} locale="en" onDone={() => update({ status: "done" })} />

          <section className={styles.panel} id="project-details">
            <h2>Idea and status</h2>
            <div className={styles.formGrid}>
              <label>
                <span className={styles.muted}>Idea</span>
                <textarea
                  data-private=""
                  className={styles.textarea}
                  value={project.idea}
                  maxLength={2000}
                  onChange={(event) => update({ idea: event.target.value })}
                />
              </label>
              <label>
                <span className={styles.muted}>Status</span>
                <select
                  data-project-select=""
                  id="build-status"
                  className={styles.select}
                  value={project.status}
                  onChange={(event) =>
                    update({ status: event.target.value as ProjectStatus })
                  }
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {projectStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className={styles.panel}>
            <h2>Notes</h2>
            <textarea
              aria-label="Notes"
              data-private=""
              className={styles.textarea}
              value={project.notes}
              maxLength={5000}
              onChange={(event) => update({ notes: event.target.value })}
            />
          </section>

          <AgentHandoff plan={plan} brief={brief} mcpResource={bench ? benchResourceUri(bench) : undefined} />
        </div>
      </div>
    </ProjectShell>
  );
}

function ProjectShell({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <SiteHeader cta={null} />
      <div className={styles.shell}>{children}</div>
      <SiteFooter />
    </main>
  );
}

function IdeaProjectView({
  project,
  saveLabel,
  onChange,
  onUseBoard,
}: {
  project: Project;
  saveLabel: string;
  onChange: (patch: Partial<Project>) => void;
  onUseBoard: (deviceId: string) => void;
}) {
  return (
    <ProjectShell>
      <header className={styles.projectsHero}>
        <p className={styles.eyebrow}>Saved idea · no board yet</p>
        <ProjectTitle locale="en" value={project.title} onChange={title => onChange({ title })} />
        <p className={styles.muted} style={{ marginTop: 10 }}>
          {saveLabel}
        </p>
        <div className={styles.actions} style={{ marginTop: 14 }}>
          <TellMyAgent prompt={ideaAgentPrompt(project.idea || project.title, "clipboard")}
            chatPrompt={GENERAL_AGENT_PROMPT} label="Copy prompt with my idea" surface="idea_project" />
        </div>
        <p className={styles.muted}>Only the copy includes your idea. Chat links open the general planner.</p>
      </header>

      <SignedOutBanner />

      <div className={styles.stepStack} style={{ marginTop: 24 }}>
        <section className={styles.panel}>
          <SavedIdeaPlanner key={project.id} projectId={project.id} locale="en" idea={project.idea}
            onEdit={idea => onChange({ idea })} onUseBoard={onUseBoard} />
        </section>

        <section className={styles.panel}>
          <label>
            <span className={styles.muted}>Status</span>
            <select
              data-project-select=""
              id="build-status"
              className={styles.select}
              value={project.status}
              onChange={event => onChange({ status: event.target.value as ProjectStatus })}
            >
              {statuses.map(status => (
                <option key={status} value={status}>{projectStatusLabel(status)}</option>
              ))}
            </select>
          </label>
        </section>

        <section className={styles.panel}>
          <h2>Notes</h2>
          <textarea
            aria-label="Notes"
            data-private=""
            className={styles.textarea}
            value={project.notes}
            maxLength={5000}
            onChange={(event) => onChange({ notes: event.target.value })}
          />
        </section>
      </div>
    </ProjectShell>
  );
}

function ProjectRail({ plan, project }: { plan: BuildPlan; project: Project }) {
  return (
    <aside className={styles.rail} aria-label="Project progress">
      <a href="#parts">
        Parts list <span>{partsDone(project)}</span>
      </a>
      {plan.steps.map((step, index) => (
        <a href={`#step-${index + 1}`} key={step.id}>
          {index + 1}. {step.title}
          <span>{project.checklist[step.id] ? "✓" : ""}</span>
        </a>
      ))}
      <a href="#project-details">Idea and status</a>
    </aside>
  );
}

function SignedOutBanner() {
  if (!clerkEnabled) return null;
  return <SignedOutBannerInner />;
}

function SignedOutBannerInner() {
  const { isSignedIn } = useUser();
  if (isSignedIn) return null;
  return (
    <div className={styles.panel} style={{ marginTop: 18 }}>
      <p style={{ margin: 0 }}>
        Saved in this browser.{" "}
        <SignInButton mode="modal">
          <button type="button" className={styles.secondaryButton}>
            Sign in
          </button>
        </SignInButton>{" "}
        to keep it on all your devices.
      </p>
    </div>
  );
}

function partsDone(project: Project): string {
  const values = Object.values(project.parts);
  const done = values.filter((value) => value !== "need").length;
  return `${done}/${values.length}`;
}
