import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { DeviceDetail } from "@/components/device-feedback/DevicePages";
import { BuildExperience } from "@/components/BuildExperience";
import JapaneseBuild from "../site/app/ja/build/[deviceId]/page";
import { allBuildDeviceIds, buildPlanForProject } from "@/lib/build-plan-data";
import { createProjectFromPlan } from "@/lib/projects/build";
import { matchingBuild } from "@/lib/ui/project-summary";
import { visibleActions } from "@/lib/ui/nav-analytics";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/devices",
  useSearchParams: () => new URLSearchParams(),
}));

describe.each(["en","ja"] as const)("first hardware action in %s", locale => {
  const pre = locale === "ja" ? "/ja" : "";
  const build = locale === "ja" ? "ja_build" : "build_page";
  it("offers a saved checklist before the device image and keeps the public plan one click away", () => {
    for (const id of allBuildDeviceIds()) {
      const html = renderToStaticMarkup(createElement(DeviceDetail, { id, locale }));
      const plan = buildPlanForProject(id, "device_page", locale)!;
      const lead = html.split("<h1")[1].split("</header>")[0];
      expect(lead.includes('data-checklist-offer="device_page"'), id).toBe(true);
      expect(lead.includes('data-checklist-device="' + id + '"'), id).toBe(true);
      expect(lead.includes('href="' + pre + '/build/' + id + '"'), id).toBe(true);
      expect(lead.includes(locale === "ja" ? "ログイン不要" : "No account needed"), id).toBe(true);
      expect(lead.includes('data-plan-preview="device"'), id).toBe(true);
      expect(lead.includes('data-checklist-kind="' + (plan.platform_id ? "setup" : "research") + '"'), id).toBe(true);
      if (lead.includes("<img")) expect(lead.indexOf("data-checklist-offer")).toBeLessThan(lead.indexOf("<img"));
      if (/^waveshare-esp32-s3-touch-amoled-1-75c?$/.test(id)) {
        expect(lead.indexOf("data-model-check")).toBeGreaterThan(0);
        expect(lead.indexOf("data-model-check")).toBeLessThan(lead.indexOf("data-checklist-offer"));
      }
    }
  }, 12000);

  it("offers to resume the same plain checklist from the other language or another hardware page", () => {
    const device = "m5stack-sticks3";
    const plan = buildPlanForProject(device, "device_page", locale)!;
    const draft = createProjectFromPlan({ plan, source: "device_page" });
    for (const source of ["build_page", "ja_build", "board_page", "board_page_ja", "model_page", "muse_table", "muse_card"]) {
      const alternate = buildPlanForProject(device, source, locale)!;
      expect(alternate.steps.map(s => s.id)).toEqual(plan.steps.map(s => s.id));
      expect(matchingBuild([draft], {plan:alternate, source})?.step, source).toBe(1);
      expect(matchingBuild([{...draft,source}], {plan,source:"device_page"})?.step, source).toBe(1);
    }
    for (const source of ["start_top:guide", "use_page:desk-buddy", "device_page_extra", "my-device_page", "planner"]) {
      expect(matchingBuild([draft], {plan,source})).toBeNull();
    }
    expect(matchingBuild([{...draft,idea:"custom"}], {plan,source:build,idea:"custom"})).toBeNull();
    expect(matchingBuild([{...draft,status:"done"}], {plan,source:build})).toBeNull();
    expect(matchingBuild([{...draft,synced:true}], {plan,source:build})).toBeNull();
    expect(matchingBuild([{...draft,device_ids:["unrelated"]}], {plan,source:build})).toBeNull();
  });

  it("explains what saving does and offers a separate brief without promising auto-setup", async () => {
    for (const id of ["raspberry-pi-5","apple-ipad-mini-4","m5stack-sticks3"]) {
      const plan = buildPlanForProject(id,build,locale)!;
      const page = renderToStaticMarkup(locale === "ja"
        ? await JapaneseBuild({params:Promise.resolve({deviceId:id})})
        : createElement(BuildExperience,{plan}));
      expect(page.includes('data-checklist-offer="'+build+'"')).toBe(true);
      expect(page.includes('data-checklist-device="'+id+'"')).toBe(true);
      expect(page.includes(locale === "ja" ? "ログイン不要" : "No account needed")).toBe(true);
      if (locale === "en") {
        expect(page.includes('href="#agent-handoff"')).toBe(true);
        expect(page.includes('id="agent-handoff"')).toBe(true);
        expect(page.split("data-effort-line")[1].split("</header>")[0]).not.toContain("Let your agent do it");
      }
    }
  });

  it("counts an offer once per page with only public metadata from an exact model and route", () => {
    const id = "m5stack-sticks3";
    const el = (source: string, device = id) => ({ getAttribute: (key: string) => {
      if (key === "data-checklist-offer") return source;
      if (key === "data-checklist-device") return device;
      return null;
    }});
    const send = vi.fn();
    for (const [path,source] of [[pre+"/devices/"+id,"device_page"],[pre+"/build/"+id,build]]) {
      const view = visibleActions(send,path);
      view(el(source),0.49);
      view(el("bogus"),1);
      view(el(source,"wrong"),1);
      view(el(source,"secret/path"),1);
      view(el(source === "device_page" ? build : "device_page"),1);
      expect(send).not.toHaveBeenCalled();
      view(el(source),0.5);
      view(el(source),1);
      expect(send.mock.calls).toEqual([["checklist_offer_viewed",{locale,device_id:id,cta_surface:source}]]);
      send.mockClear();
    }
    for (const path of ["/projects/private","/devices/private?token=x","/build/"+id+"/notes"]) {
      visibleActions(send,path)(el("device_page"),1);
    }
    expect(send).not.toHaveBeenCalled();
  });
});
