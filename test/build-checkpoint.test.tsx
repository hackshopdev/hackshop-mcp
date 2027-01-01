import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { allBuildDeviceIds, buildPlanForDevice } from "@/lib/build-plan-data";
import { benchProjects, planForBench } from "@/lib/bench-projects";
import { createProjectFromPlan } from "@/lib/projects/build";
import { buildCheckpoint, musePreflight, nextTaskPrompt } from "@/lib/projects/checkpoint";
import { Checkpoint } from "@/components/Checkpoint";
import { readFileSync } from "node:fs";

const pi = buildPlanForDevice("raspberry-pi-zero-2w")!;
const watch = buildPlanForDevice("seeed-sensecap-watcher")!;
const project = {
  ...createProjectFromPlan({ plan: pi, idea: "private idea" }),
  title: "private title", notes: "private notes",
  parts: { confidential: "have" as const }, checklist: { parts: true, obsolete: true },
};

describe("A saved build can travel from a phone to the bench", () => {
  it("preserves each catalog or bench guide and asks for a single action without an order", () => {
    const plans = [...allBuildDeviceIds().map(id => buildPlanForDevice(id)!), ...benchProjects.map(planForBench)];
    for (const plan of plans) {
      const fresh = createProjectFromPlan({ plan });
      for (const lang of ["en", "ja"] as const) {
        const text = buildCheckpoint(plan, plan.steps, fresh, lang);
        const page = new URL(plan.urls.build_page);
        expect(text).toContain(page.origin + (lang === "ja" ? "/ja" : "") + page.pathname);
        expect(text).toContain(plan.urls.build_md);
        expect(text.match(/^- \[ \] /gm)?.length ?? 0).toBe(plan.steps.length);
        const hint = nextTaskPrompt(plan, plan.steps, fresh, lang);
        expect(hint).toContain(lang === "ja" ? "購入手続きは行わず" : "Do not place orders");
        expect(encodeURIComponent(hint).length).toBeLessThan(2450);
      }
    }
  });
  it("uses current public steps and the public plan, never the private project or inventory", () => {
    const checkpoint = buildCheckpoint(pi, pi.steps, project, "en");
    expect(checkpoint).toContain(pi.urls.build_page);
    expect(checkpoint).toContain(pi.urls.build_md);
    expect(checkpoint).toContain("Next step 2");
    expect(checkpoint).toContain(pi.steps[1].title);
    expect(checkpoint).toContain("[x] 1.");
    expect(checkpoint).toContain("[ ] 2.");
    expect(checkpoint).not.toMatch(/confidential|private|obsolete|\/projects\/|ordered|in hand/i);
    expect(checkpoint).not.toContain(project.id);
    expect(checkpoint).toMatch(/ask.*before.*flash/i);
  });
  it("keeps the exact Japanese board, warns before writing, and includes no runnable commands", () => {
    const checkpoint = buildCheckpoint(pi, pi.steps, project, "ja");
    expect(checkpoint).toContain("/ja/build/raspberry-pi-zero-2w");
    expect(checkpoint).toContain("次の工程 2");
    expect(checkpoint).toContain("microSD");
    expect(checkpoint).toMatch(/バックアップ/);
    expect(checkpoint).not.toMatch(/curl |sudo |esptool |private/);
  });
  it("does not infer a working device or ask someone to repeat a completed step", () => {
    const checked = Object.fromEntries(pi.steps.map(s => [s.id, true]));
    const summary = buildCheckpoint(pi, pi.steps, { ...project, checklist: checked }, "en");
    expect(summary).not.toContain("Next step");
    expect(summary).toMatch(/verify/i);
    expect(summary).not.toMatch(/build works|hardware verified|device is working/i);
  });
  it("offers an accessible same-device text fallback and a local, notes-free file", () => {
    const html = renderToStaticMarkup(createElement(Checkpoint, { plan: pi, project, steps: pi.steps, locale: "ja" }));
    expect(html).toContain("作業メモ");
    expect(html).toContain("<textarea");
    expect(html).toContain("Markdown");
    expect(html).not.toContain("data:text");
    expect(readFileSync("site/components/Checkpoint.tsx", "utf8")).toContain('download = "hackshop-checklist.md"');
    expect(html).not.toMatch(/private|confidential|obsolete|%2Fprojects%2F/);
    expect(html).not.toContain(project.id);
    expect(html).not.toContain("chatgpt.com");
    expect(html).not.toContain("claude.ai");
  });
  it("leaves private text out of the quick chat and explicitly labels the full brief", () => {
    const file = readFileSync("site/components/ProjectDetailClient.tsx", "utf8");
    expect(file).toContain("nextTaskPrompt(plan, plan.steps, project");
    expect(file).not.toContain("projectAgentPrompt(");
    // Only the private editor needs the saved draft. Chat links, shopping
    // actions and shared pages must stay public even on a saved project.
    const editors = file.match(/<SavedIdeaPlanner\b[\s\S]*?\/>/g) ?? [];
    expect(editors).toHaveLength(1);
    expect(editors[0]).toContain("idea={project.idea}");
    expect(file.replace(editors[0], "")).not.toMatch(/idea=\{\s*project\.idea\s*\}/);
    expect(file).toContain("chatPrompt={GENERAL_AGENT_PROMPT}");
    const planner = readFileSync("site/components/GadgetPlanner.tsx", "utf8");
    expect(planner).toContain("chatPrompt={linkPrompt}");
    const links = planner.slice(planner.indexOf("const publicPrompt ="), planner.indexOf(": publicPrompt;") + 15);
    expect(links).toContain("boardAgentPrompt");
    expect(links).not.toMatch(/\bidea\b/);
    const full = readFileSync("site/components/AgentHandoff.tsx", "utf8");
    expect(full).toContain("Copy brief with idea and notes");
  });
  it("starts a Muse handoff with board, backup and recovery checks before any USB operation", () => {
    const text = musePreflight(watch);
    expect(text).toContain(watch.name);
    expect(text).toContain(watch.urls.build_md);
    expect(text).toMatch(/backup/i);
    expect(text).toMatch(/recovery/i);
    expect(text).toMatch(/explicit approval/i);
    expect(text).not.toMatch(/curl |--disable-sandbox|flash it\./);
    const file = readFileSync("site/components/AgentHandoff.tsx", "utf8");
    expect(file).toContain("musePreflight(plan)");
    expect(file).toContain("https://github.com/meta/muse-gadget-sdk/blob/main/esp32/README.md");
    expect(file).not.toMatch(/curl .*sh|muse --disable-sandbox|and flash it\./);
  });
});
