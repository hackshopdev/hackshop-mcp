import React from "../site/node_modules/react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { DeviceEditorial } from "../site/components/editorial/DeviceEditorial";
import { BuildStepLinks } from "../site/components/japanese/BuildStepLinks";
import { allBuildDeviceIds, buildPlanForDevice } from "../site/lib/build-plan-data";
import { buildChecklistEmail } from "../site/lib/email-templates";
import { deviceReference } from "../site/lib/device-reference";
import { modelReferenceLabel } from "../site/lib/build-guide";
import { DeviceSources } from "../site/components/directory/DeviceSources";
import { directoryEntries } from "../site/lib/core/directory";
import { directoryEntryMarkdown } from "../src/core/directory-markdown";
import catalog from "../catalog.json";

function editorial(id: string, locale: "en" | "ja") {
  return renderToStaticMarkup(<DeviceEditorial deviceId={id} locale={locale} />);
}

function research(id: string) {
  const plan = buildPlanForDevice(id)!;
  expect(plan.platform_id).toBeNull();
  const refs = plan.steps.find(s => s.id === "research")!;
  const sample = plan.steps.find(s => s.id === "try")!;
  const ja = renderToStaticMarkup(<BuildStepLinks plan={plan} step={refs} />);
  return { plan, refs, sample, ja, email: buildChecklistEmail(plan).text };
}

describe("model references and software compatibility", () => {
  it("keeps the website and the MCP catalog together", () => {
    expect(JSON.parse(readFileSync("site/catalog.json", "utf8"))).toEqual(catalog);
  });

  it("separates Black and Silver manuals, even in a saved HERO4 plan", () => {
    const id = "gopro-hero4";
    const { plan, refs, sample, ja, email } = research(id);
    expect(refs.body_ja).toContain("Open GoProの対象外");
    expect(sample.body_md).toContain("status screen");
    expect(sample.body_ja).toContain("ステータス画面");
    expect(refs.links).toHaveLength(4);
    expect(ja.indexOf("H4Silver_JAP")).toBeLessThan(ja.indexOf("H4Black_ENG"));
    expect(ja).toContain("日本語 PDF · gopro.com");
    for (const model of ["Black", "Silver"]) {
      for (const lang of ["ENG", "JAP"]) {
        const link = refs.links.find(r => r.url.endsWith("UM_H4" + model + "_" + lang + "_REVA_WEB.pdf"))!;
        expect(link.url).toContain("/hero4-" + model.toLowerCase() + "/");
        expect(modelReferenceLabel(link)).toContain("HERO4 " + model);
        expect(ja).toContain("HERO4 " + model + " 取扱説明書");
        for (const page of [ja, email, plan.agent_brief_md, editorial(id, lang === "JAP" ? "ja" : "en")]) expect(page).toContain(link.url);
        expect(editorial(id, lang === "JAP" ? "en" : "ja")).not.toContain(link.url);
      }
    }
  });

  it("routes the two mixed camera listings to a manual selector in the current language", () => {
    for (const id of ["gopro-hero4", "gopro-hero567"]) {
      const device = directoryEntries().find(d => d.id === id)!;
      for (const locale of ["ja", "en"] as const) {
        const html = renderToStaticMarkup(<DeviceSources {...device} locale={locale} />);
        expect(html).toContain((locale === "ja" ? "/ja" : ".dev") + "/build/" + id + "#step-research");
      }
      expect(directoryEntryMarkdown(device)).toContain("/build/" + id + "#step-research");
    }
  });

  it("marks archived sources for readers and agents and lists the recommended M5 libraries first", () => {
    const entries = directoryEntries();
    const historical = entries.filter(d => d.repos.some(repo => repo.archived_as_of));
    expect(historical.map(d => d.id)).toEqual(expect.arrayContaining(["m5stack-dial-k130", "m5stack-cores3", "dell-wyse-5070", "gopro-hero567"]));
    for (const device of historical) {
      expect(renderToStaticMarkup(<DeviceSources {...device} locale="ja" />)).toContain("更新終了");
      expect(renderToStaticMarkup(<DeviceSources {...device} locale="en" />)).toContain("Archived");
      expect(directoryEntryMarkdown(device)).toContain("archived");
      const archived = device.repos.findIndex(r => r.archived_as_of);
      expect(device.repos.slice(archived).every(r => r.archived_as_of)).toBe(true);
      if (device.brand === "M5Stack") {
        const current = device.repos.slice(0, archived).map(r => r.url);
        expect(current).toContain("https://github.com/m5stack/M5Unified");
        // The camera kit uses a separate voice base. M5Stack only lists
        // M5Unified for the controller in its PlatformIO configuration.
        if (device.features.includes("display")) expect(current).toContain("https://github.com/m5stack/M5GFX");
        if (device.id === "m5stack-atoms3r-cam-chatbot-v1b") {
          expect(current).toContain("https://github.com/m5stack/M5Atomic-EchoBase");
          expect(current).not.toContain("https://github.com/m5stack/M5GFX");
        }
      }
    }
  });

  it("offers a separate manual per HERO generation and identifies the unsupported SDK", () => {
    const id = "gopro-hero567";
    const { plan, refs, sample, ja, email } = research(id);
    expect(refs.links.map(link => link.url)).not.toContain("https://github.com/gopro/OpenGoPro");
    expect(plan.agent_brief_md).not.toContain("https://github.com/gopro/OpenGoPro");
    expect(plan.agent_brief_md).toMatch(/Open GoPro does not support/);
    expect(refs.body_ja).toMatch(/Open GoPro.*対象外/);
    expect(sample.body_md).toContain("rear screen");
    expect(sample.body_ja).toContain("プレビュー");
    expect(ja).toContain("更新終了");
    expect(ja.indexOf("HERO7Black_UM_JP")).toBeLessThan(ja.indexOf("HERO5Black_UM_ENG"));
    expect(ja).toContain("英語 PDF · gopro.com");
    for (const locale of ["en", "ja"] as const) {
      const block = editorial(id, locale);
      for (const n of [5, 6, 7]) {
        const part = `/hero${n}-black/manuals/HERO${n}Black_UM_${locale === "en" ? "ENG" : "JP"}_`;
        const link = refs.links.find(r => r.url.includes(part))!;
        expect(link.url).toMatch(/^https:\/\/gopro\.com\/.*\.pdf$/);
        for (const page of [block, ja, email, plan.agent_brief_md]) expect(page).toContain(link.url);
        expect(modelReferenceLabel(link)).toContain(`HERO${n} Black`);
        expect(ja).toContain(`HERO${n} Black 取扱説明書`);
      }
      expect(block).not.toContain(locale === "ja" ? "_UM_ENG_" : "_UM_JP_");
    }
  });

  it("shows the same local control path and reversible test to LIFX owners and agents", () => {
    const id = "lifx-a19-aiolifx";
    const { plan, refs, sample, ja, email } = research(id);
    const pages = [plan.agent_brief_md, editorial(id, "ja"), editorial(id, "en"), email, ja];
    for (const page of pages) {
      expect(page).toContain("https://www.home-assistant.io/integrations/lifx/");
      expect(page).toContain("https://github.com/Djelibeybi/lifx-async");
      expect(page).not.toContain("https://github.com/aiolifx/aiolifx");
    }
    expect(refs.body_ja).toContain("lifx-async");
    expect(sample.body_md).toMatch(/brightness.*restore/);
    expect(sample.body_ja).toContain("元に戻");
    expect(catalog.find(d => d.id === id)?.notes).not.toMatch(/aiolifx is the official/);
  });

  it("keeps the Muse entry and replaces the old StickC Plus2 library", () => {
    const ref = deviceReference("m5stack-stickc-plus2", "ja")!;
    const keys = ref.device.firmware_links;
    expect(keys[0]).toContain("/meta/muse-gadget-sdk/");
    for (const name of ["M5Unified", "M5GFX"]) expect(keys).toContain("https://github.com/m5stack/" + name);
    expect(keys).not.toContain("https://github.com/m5stack/M5StickCPlus2");
  });

  it("makes different destinations distinguishable on each device and research plan", () => {
    for (const id of allBuildDeviceIds()) {
      for (const locale of ["en", "ja"] as const) {
        const html = editorial(id, locale);
        const labels = [...html.split("<aside")[0].matchAll(/<a [^>]*>([^<]+)<\/a>/g)].map(m => m[1]);
        expect(new Set(labels).size, id + " " + locale).toBe(labels.length);
      }
      const step = buildPlanForDevice(id)!.steps.find(s => s.id === "research");
      if (step) expect(new Set(step.links.map(modelReferenceLabel)).size, id).toBe(step.links.length);
    }
  });
});
