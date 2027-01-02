import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import JapaneseBuild, { generateMetadata } from "../site/app/ja/build/[deviceId]/page";
import { PairingHelp } from "@/components/muse/PairingHelp";
import { BuildStepLinks } from "@/components/japanese/BuildStepLinks";
import { allBuildDeviceIds, buildPlanForDevice } from "@/lib/build-plan-data";
import { getFirmwarePlaybookBySlug } from "@/lib/firmware-pages";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, prefetch: () => {} }),
  usePathname: () => "/ja/build/raspberry-pi-5",
  useSearchParams: () => new URLSearchParams(),
}));

const props = (deviceId: string) => ({ params: Promise.resolve({ deviceId }) });
const render = async (deviceId: string) => renderToStaticMarkup(await JapaneseBuild(props(deviceId)));
const step = (html: string, id: string) => html.split('id="step-' + id + '"')[1]?.split("</li>")[0] ?? "";
const hrefs = (html: string) => [...html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)].map(match => match[1].replaceAll("&amp;", "&"));
const text = (html: string) => html.replace(/<[^>]+>/g, "");

describe("Japanese device plan references", () => {
  it("keeps the interactive installer, the permission check and optional re-pairing with all Japanese Linux plans", async () => {
    const hosts = allBuildDeviceIds().filter(id => buildPlanForDevice(id)!.platform_id === "muse-linux");
    expect(hosts).toHaveLength(7);
    for (const id of hosts) {
      const plan = buildPlanForDevice(id)!;
      const html = await render(id);
      const install = step(html, "install");
      expect(install, id).toMatch(/専用.*非表示.*curl -fsSL.*less install\.sh.*bash install\.sh --run-as USER/s);
      expect(step(html, "pair")).toMatch(/Allow community devices.*10分.*sudo musegadget pair/s);
      expect(step(html, "try")).toContain("device.health");
      expect(install).not.toMatch(/--sdk-token|--yes|mgst_|<button/);
      for (const task of plan.steps.filter(s => s.commands.length > 0)) {
        const saved = renderToStaticMarkup(createElement(BuildStepLinks, { plan, step: task, saved: true }));
        for (const command of task.commands) expect(text(saved)).toContain(command);
      }
    }
    for (const id of ["m5stack-sticks3","apple-ipad-mini-4"]) {
      const html = await render(id);
      expect(html).not.toMatch(/bash install\.sh|musegadget pair|--sdk-token/);
    }
  });

  it("uses the numbered print step on a saved checklist", () => {
    const plan = buildPlanForDevice("m5stack-sticks3")!;
    const assemble = plan.steps.find(s => s.id === "assemble")!;
    const html = renderToStaticMarkup(createElement(BuildStepLinks, { plan, step: assemble, saved: true }));
    expect(hrefs(html)).toContain("#step-" + (plan.steps.findIndex(s=>s.id==="print")+1));
    expect(html).not.toContain("#step-print");
  });
  it("starts with suitability and stock functions on a research-only device, before shopping or modifying", async () => {
    const deviceId = "apple-ipad-mini-4";
    const html = await render(deviceId);
    const lead = text(html.split("製作記録を作成する")[0]);
    expect(lead).toContain("Muse への対応は未確認");
    expect(lead).toMatch(/購入や改造の前に.*型番.*標準機能/);
    expect(lead).toContain("ファームウェアの書き換えは不要");
    expect(html).toContain('href="#step-research"');
    expect(step(html, "research")).toContain("support.apple.com");
    expect(step(html, "research")).toContain("サポート情報");
    expect(step(html, "research")).not.toContain("data-shop-device");
    expect(html.indexOf('id="step-research"')).toBeLessThan(html.indexOf('id="parts"'));
    expect(step(html, "try")).toContain("製作記録");
    expect(html).toContain('data-public-share="build"');
    expect((await generateMetadata(props(deviceId))).description).toContain("標準機能");
  });

  it("links to the device's Japanese compatibility record and retains the source warning when no reviewed translation exists", async () => {
    const id = "atom-cam-2-thingino";
    const plan = buildPlanForDevice(id)!;
    const html = await render(id);
    const research = step(html, "research");
    expect(research).toContain('href="/ja/firmware/thingino-atom-cam-2"');
    expect(research).toContain("対応条件");
    expect(research).toContain("復旧方法の資料");
    expect(research).toContain("themactep/thingino-firmware");
    expect(research).not.toContain("Firmware reference");
    expect(research).not.toContain("Firmware playbook");
    expect(plan.warnings.length).toBeGreaterThan(0);
    expect(html).toContain('lang="en">' + plan.warnings[0]);
    expect(html.indexOf(plan.warnings[0])).toBeLessThan(html.indexOf('id="parts"'));
  });

  it("keeps the SD erase warning, SDK references and paired account links with the matching step", async () => {
    const html = await render("raspberry-pi-5");
    expect(html).not.toContain("Muse への対応は未確認");
    expect(step(html, "sd-card")).toMatch(/消去.*バックアップ.*Raspberry Pi 公式の手順（英語）/);
    expect(step(html, "token")).toContain("https://gadgets.muse.ai/settings/sdk-tokens");
    expect(step(html, "token")).toContain("SDK の利用条件（英語）");
    expect(step(html, "install")).toContain("Linux SDK");
    expect(step(html, "pair")).toContain("https://gadgets.muse.ai/");
    expect(hrefs(html).filter(url => url === "https://gadgets.muse.ai/sdk-terms")).toHaveLength(1);
  });

  it("puts the four local CAD files together, with readable labels and a route back from assembly", async () => {
    const id = "m5stack-sticks3";
    const html = await render(id);
    const print = step(html, "print");
    for (const ext of ["stl", "step", "svg", "fab.json"]) {
      const path = "/cad/" + id + "/desk-stand." + ext;
      expect(hrefs(print)).toContain(path);
      expect(hrefs(html).filter(href => href.endsWith(path))).toHaveLength(1);
      expect(existsSync("site/public" + path)).toBe(true);
    }
    expect(print).toMatch(/卓上スタンド.*STL.*STEP.*SVG.*fab\.json/);
    expect(print.match(/ダウンロード/g)).toHaveLength(2);
    expect(print.match(/ download=""/g)).toHaveLength(2);
    expect(step(html, "assemble")).toContain('href="#step-print"');
    expect(step(html, "parts")).toContain('href="#parts"');
    expect(hrefs(html).filter(url => url === buildPlanForDevice(id)!.flash!.source)).toHaveLength(1);
  });

  it("labels safety notes, browser tools, and external assembly references without triggering downloads", async () => {
    const html = await render("seeed-respeaker-lite-xiao-esp32s3");
    const assembly = step(html, "assemble");
    expect(assembly).toMatch(/組立図.*PDF/);
    expect(assembly).toContain("reSpeaker");
    expect(assembly).toContain("seeedstudio.com");
    const webId = allBuildDeviceIds().find(id => buildPlanForDevice(id)!.steps.some(s =>
      s.links.some(link => link.label.includes("web flasher"))))!;
    const flash = step(await render(webId), "flash");
    expect(flash).toContain("ブラウザー");
    expect(flash).toContain("バックアップ");
    expect(flash.indexOf("ESP32 SDK")).toBeLessThan(flash.indexOf("ブラウザー"));
    expect(flash).not.toMatch(/ download|<button|<iframe|<script|<form/);
  });

  it("keeps only distinct public citations with an accessible destination and new-tab notice", () => {
    const plan = buildPlanForDevice("apple-ipad-mini-4")!;
    const research = plan.steps.find(s => s.id === "research")!;
    const links = [...research.links, ...research.links,
      { label: "Unknown", url: "not a URL" },
      { label: "Unknown", url: "javascript:void(0)" },
      { label: "Unknown", url: "https://person:pass@example.com/" }];
    const html = renderToStaticMarkup(createElement(BuildStepLinks, { plan, step: { ...research, links } }));
    expect(hrefs(html)).toEqual(research.links.map(link => link.url));
    expect(html).toMatch(/aria-label="[^"]*サポート情報[^"]*support.apple.com[^"]*新しいタブ/);
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("keeps every public plan's steps, unique references, local targets and source identifiers aligned", async () => {
    const gaps: string[] = [];
    const pairing = renderToStaticMarkup(createElement(PairingHelp, { locale: "ja" }));
    for (const id of allBuildDeviceIds()) {
      const plan = buildPlanForDevice(id)!;
      const html = await render(id);
      const anchors = hrefs(html);
      const steps = [...html.matchAll(/id="step-([^"]+)"/g)].map(m => m[1]);
      expect(steps, id).toEqual(plan.steps.map(s => s.id));
      expect(html.includes("Muse への対応は未確認"), id).toBe(plan.platform_id === null);
      for (const item of plan.steps) {
        if (plan.platform_id === null) {
          expect(item.body_ja, id).toBeTruthy();
          expect(text(step(html, item.id)), id).toContain(item.body_ja);
        }
        if (item.id === "parts") continue; // Already regionalized by the Japanese parts list.
        for (const link of item.links) {
          const url = new URL(link.url);
          expect(url.protocol, id).toBe("https:");
          const local = url.origin === "https://www.hackshop.dev";
          const guide = local && url.pathname.startsWith("/firmware/");
          if (local && url.pathname === "/muse") {
            expect(item.id, id).toBe("pair");
            expect(url.hash).toMatch(/^#pairing-(screen|esp32|linux)$/);
            expect(pairing, id).toContain(`id="${url.hash.slice(1)}"`);
            const target = "/ja/muse" + url.hash;
            expect(hrefs(step(html, item.id)), id).toContain(target);
            if (anchors.filter(a => a === target).length !== 1) gaps.push(id + " " + target);
            continue;
          }
          if (guide) expect(getFirmwarePlaybookBySlug(url.pathname.split("/").pop()!)?.device_id).toBe(id);
          else if (local) expect(existsSync("site/public" + url.pathname), url.pathname).toBe(true);
          const href = guide ? "/ja" + url.pathname : local ? url.pathname : link.url;
          if (anchors.filter(a => a === href).length !== 1) gaps.push(id + " " + href);
        }
        for (const href of hrefs(step(html, item.id))) {
          if (href.startsWith("#")) expect(html, id).toContain('id="' + href.slice(1) + '"');
        }
      }
    }
    expect([...new Set(gaps)]).toEqual([]);
  });
});

it("uses the same model-check titles on the published page, saved checklist and agent handoff", async () => {
  const id = "apple-ipad-mini-4";
  const plan = buildPlanForDevice(id)!;
  const title = "元に戻せるテストを準備する";
  const { createProjectFromPlan } = await import("@/lib/projects/build");
  const { buildCheckpoint } = await import("@/lib/projects/checkpoint");
  const { ResumeProjectJa } = await import("../site/app/ja/projects/UtilitiesProjects");
  const project = { ...createProjectFromPlan({ plan }), checklist: {parts:true, research:true} };
  expect(step(await render(id), "assemble")).toContain(title);
  expect(buildCheckpoint(plan, plan.steps, project, "ja")).toContain(title);
  expect(renderToStaticMarkup(createElement(ResumeProjectJa, {project}))).toContain(title);
});
