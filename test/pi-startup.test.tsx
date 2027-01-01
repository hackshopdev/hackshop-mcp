import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { BuildProgress } from "@/components/BuildProgress";
import { StartHere } from "@/components/StartHere";
import { createProjectFromPlan } from "@/lib/projects/build";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { buildCheckpoint } from "@/lib/projects/checkpoint";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import platforms from "../platforms.json";

vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));

const pis = ["raspberry-pi-5","raspberry-pi-4b","raspberry-pi-zero-2w"];
const path = "/resources/muse-on-a-raspberry-pi";
const linux = platforms.find(p => p.id === "muse-linux")!;
const detail = (id: string) => buildPlanForDevice(id)!;
const page = (locale: "en" | "ja", device: string, done: Record<string,boolean> = {}) => {
  const plan = detail(device);
  const project = { ...createProjectFromPlan({ plan, idea: "private brief" }), checklist: done };
  return renderToStaticMarkup(createElement(BuildProgress, {
    project, steps: plan.steps, locale, parts: plan.parts,
    onPartsReady: () => {throw Error("no automatic changes");},
  }));
};

describe("The first Raspberry Pi session", () => {
  it.each(pis)("keeps an existing OS and explains data loss before fresh imaging for %s", id => {
    const plan = detail(id);
    const boot = plan.steps.find(s => s.id === "sd-card")!;
    expect(boot.title).toMatch(/check.*OS/i);
    expect(boot.body_md).toMatch(/already.*do not.*(?:erase|rewrite)/is);
    expect(boot.body_md.indexOf("erases")).toBeGreaterThan(0);
    expect(boot.body_md.indexOf("erases")).toBeLessThan(boot.body_md.indexOf("Raspberry Pi Imager"));
    expect(boot.body_ja).toMatch(/起動.*書き直す必要はありません.*消去.*バックアップ.*Raspberry Pi Imager/s);
    expect(boot.commands).toEqual([]);
    expect(plan.steps.map(s=>s.id)).toEqual(["parts","sd-card","assemble","token","install","pair","try"]);
    expect(plan.assembly.find(s=>s.action==="insert")?.instruction).toMatch(/already.*leave|leave.*existing/i);
    expect(plan.assembly.find(s=>s.action==="insert")?.instruction).toMatch(/powered off/i);
    expect(plan.agent_brief_md).toMatch(/do not (?:erase|rewrite)/i);
    expect(plan.parts.find(p=>p.name.includes("microSD"))?.note).toMatch(/existing/i);
    const project = createProjectFromPlan({plan});
    expect(buildCheckpoint(plan,plan.steps,{...project,checklist:{parts:true}},"ja")).toContain("OSの確認");
    expect(hardwareSteps["sd-card"][1]).toContain("書き直す必要はありません");
  });

  it("keeps the Linux token out of command history and examples for existing users", () => {
    expect(linux.boards).toHaveLength(7);
    for (const b of linux.boards) {
      const plan = detail(b.device_id);
      const install = plan.steps.find(s => s.id === "install")!;
      const cmd = install.commands.join("\n");
      expect(cmd).toContain("less install.sh");
      expect(cmd).toContain("bash install.sh --run-as USER");
      expect(install.body_md).toMatch(/dedicated.*(?:account|user).*hidden/i);
      expect(install.body_ja).toMatch(/専用.*非表示/);
      expect([cmd,plan.agent_brief_md,b.build,...linux.setup_steps].join("\n")).not.toMatch(/--sdk-token|--yes|--no-pair/);
      expect(plan.steps.find(s=>s.id==="token")?.body_ja).toContain("トークン");
      if(!pis.includes(b.device_id)) expect(plan.steps.some(s=>s.id==="sd-card")).toBe(false);
    }
  });

  it("never suggests a Zero W with a Zero 2 W ID", () => {
    for (const file of ["src/tools/propose_hardware.ts","site/lib/propose.ts"]) {
      const content=readFileSync(file,"utf8");
      expect(content).not.toContain("Pi Zero W (raspberry-pi-zero-2w)");
      expect(content).toContain("Zero 2 W");
    }
  });

  it.each(["en","ja"] as const)("provides a no-input first check before or after saving in %s", locale => {
    const article = renderToStaticMarkup(createElement(StartHere,{locale,path,placement:"top"}));
    const end = renderToStaticMarkup(createElement(StartHere,{locale,path,placement:"end"}));
    const saved = page(locale,pis[0]);
    expect(article).toContain('href="#setup"');
    expect(saved).toContain('href="#step-2"');
    for (const text of [article,saved]) {
      expect(text).toContain('data-pi-start');
      expect(text).toContain('python3 --version');
      expect(text).toContain('Bullseye');
      expect(text).toContain("3.9");
      expect(text).toContain(locale === "ja" ? "バックアップ" : "back up");
      expect(text).not.toContain("private brief");
      expect(text).not.toMatch(/<input[^>]*type="(?:text|file)"|<textarea|sudo |--sdk-token/);
    }
    expect(end).not.toContain("data-pi-start");
    expect(page(locale, pis[1], {parts:true,"sd-card":true})).not.toContain("data-pi-start");
    for(const id of ["dell-wyse-5070","m5stack-stopwatch","apple-ipad-mini-4"]) expect(page(locale,id)).not.toContain("data-pi-start");
  });
});

it("keeps the Pi conversion cards specific to the article and avoids duplicate prices", async () => {
  const { boardConversionNote, selectMuseBoardIdsForPost } = await import("@/lib/editorial-conversion");
  const ids = selectMuseBoardIdsForPost({slug: "muse-on-a-raspberry-pi", tags:[]});
  expect([...ids].sort()).toEqual([...pis].sort());
  for(const id of ids) {
    const note = boardConversionNote(id, "missing");
    expect(note).not.toBe("missing");
    expect(note).not.toContain("$");
  }
});
it("dates the edited guide, localized viewers and checker without changing original film publication dates",async ()=>{
  const sitemap=(await import("@/app/sitemap")).default();
  const urls=new Map(sitemap.map(entry=>[new URL(entry.url).pathname,entry]));
  for (const base of ["","/ja"]) {
    for (const route of [path,"/tools/does-my-board-run-muse","/community/builds/t-deck-max-inkdeck-meck"]) {
      expect(urls.get(base+route)?.lastModified,base+route).toEqual(new Date("2026-12-31"));
    }
    const guide=urls.get(base+"/guides/3d-scanner");
    expect(guide?.lastModified).toEqual(new Date("2027-01-01"));
    expect(guide?.videos?.[0]?.publication_date).toBe("2026-12-12T00:00:00-06:00");
  }
});
