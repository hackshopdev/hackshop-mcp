"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { listProjectsFor, useSyncAuth, type SyncAuth } from "@/lib/ui/project-sync";
import { currentProjectOwner } from "@/lib/projects/local";
import { observeHomeProjects } from "@/lib/projects/home-projects";
import type { Project } from "@/lib/projects/types";
import { nextBuild, type PublicSteps } from "@/lib/projects/next-build";
import type { Locale } from "@/lib/ui/nav";
import styles from "./ResumeBuild.module.css";

let guides: Promise<PublicSteps[]> | undefined;
function publicSteps() {
  return guides ??= fetch("/api/build-steps", { credentials: "omit", referrerPolicy: "no-referrer" })
    .then(async response => {
      if (!response.ok) throw new Error("Checklist unavailable");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Missing checklist");
      return data as PublicSteps[];
    }).catch(() => {
      guides = undefined;
      return [];
    });
}

export function ResumeBuild({ locale }: { locale: Locale }) {
  const auth = useSyncAuth();
  return auth.ready ? <ReturnLink key={auth.owner ?? "browser"} auth={auth} locale={locale} /> : null;
}

function ReturnLink({ locale, auth }: { locale: Locale; auth: SyncAuth }) {
  const router = useRouter();
  const [card, setCard] = useState<ReturnType<typeof nextBuild>>(null);
  const { owner } = auth;
  const ja = locale === "ja";
  useEffect(() => {
    let alive = true;
    let revision = 0;
    const update = async (projects: Project[]) => {
      const call = ++revision;
      const candidates = projects.filter(p => p.device_ids.length === 1 && p.status !== "done");
      const steps = candidates.length ? await publicSteps() : [];
      if (!alive || call !== revision || owner !== currentProjectOwner()) return;
      setCard(nextBuild(candidates, steps, locale));
    };
    const unwatch = observeHomeProjects(owner, id => listProjectsFor(true, id), projects => {
      if (owner !== currentProjectOwner()) {
        ++revision;
        setCard(null);
      } else void update(projects);
    });
    return () => {
      alive = false;
      unwatch();
    };
  }, [locale, owner]);

  if (!card) return null;
  return <aside className={styles.resume + " ph-no-capture"} data-home-resume data-private=""
    aria-label={ja ? "保存した工作" : "Your saved build"}>
    <button type="button" onClick={() => {
      if (owner !== currentProjectOwner()) return;
      track("build_next_step_clicked", { locale, cta_surface: "home", destination: "step" });
      router.push(card.href, { scroll: false });
    }}>
      <span className={styles.task}>
        <span className={styles.name}>{card.name}</span>
        <span className={styles.title}>{ja ? "工程" + card.step : "Step " + card.step} · {card.task}</span>
      </span>
      <span className={styles.progress}>
        <progress value={card.checked} max={card.total} aria-label={ja ? "確認した工程" : "Checked steps"}/>
        {ja ? card.total + "工程中" + card.checked + "完了" : card.checked + " of " + card.total + " checked"}
      </span>
      <span className={styles.action}>{ja ? "続きを開く" : "Continue build"} <span aria-hidden="true">→</span></span>
    </button>
  </aside>;
}
