import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { SetupDetail } from "../site/components/community/SetupDetail";
import { SETUP_BUILDS, setupBuild } from "../site/lib/community/builds";
import { setupJsonLd } from "../site/lib/community/setup-schema";
import { usesForDevice } from "../site/lib/device-uses";

const locales = ["en", "ja"] as const;
const detail = (id: string, locale: "en" | "ja") =>
  renderToStaticMarkup(createElement(SetupDetail, { build: setupBuild(id)!, locale }));

describe("full setup guides", () => {
  it.each(locales)("shows parts and warnings before instructions in %s", (locale) => {
    for (const build of SETUP_BUILDS) {
      const html = detail(build.id, locale);
      const sections = [...html.matchAll(/<section [^>]*id="([^"]+)"/g)].map((match) => match[1]);
      expect(sections, build.id).toContain("parts");
      expect(sections, build.id).toContain("safety");
      expect(sections.indexOf("parts"), build.id).toBeLessThan(sections.indexOf("steps"));
      expect(sections.indexOf("safety"), build.id).toBeLessThan(sections.indexOf("steps"));
      expect(html.includes(`href="${locale === "ja" ? "/ja" : ""}/community/builds#setups"`), build.id).toBe(true);
    }
  });

  it("presents the same Japanese part names to people and structured-data readers", () => {
    for (const build of SETUP_BUILDS) {
      const graph = setupJsonLd(build, "ja")["@graph"] as { supply: { name: string }[] }[];
      const supplies = graph[0].supply;
      expect(supplies, build.id).toHaveLength(build.hardware.length);
      const html = detail(build.id, "ja");
      for (const { name } of supplies) {
        expect(name, build.id).toMatch(/[ぁ-んァ-ン一-龠]/);
        expect(html.includes(name), name).toBe(true);
      }
    }
  });

  it.each(locales)("links each sourced step to its own labelled checkbox in %s", (locale) => {
    for (const build of SETUP_BUILDS) {
      const html = detail(build.id, locale);
      const graph = setupJsonLd(build, locale)["@graph"] as { step: { url: string }[] }[];
      const steps = graph[0].step;
      expect(steps, build.id).toHaveLength(build.setup.steps.length);
      for (const [i, step] of steps.entries()) {
        const id = `step-${i + 1}`;
        expect(new URL(step.url).hash, build.id).toBe(`#${id}`);
        const row = html.split(`id="${id}"`)[1]?.split("</li>")[0] ?? "";
        expect(row.includes('type="checkbox"'), step.url).toBe(true);
        expect(row.includes(`for="check-${id}"`), step.url).toBe(true);
        expect(row.includes(`id="check-${id}"`), step.url).toBe(true);
        expect(row.includes(`href="#${id}"`), step.url).toBe(true);
        expect(row.includes(`href="${build.setup.steps[i].source_url.replaceAll("&", "&amp;")}"`), step.url).toBe(true);
      }
    }
  });

  it.each(locales)("offers matching board variants in both directions in %s", (locale) => {
    const base = locale === "ja" ? "/ja" : "";
    for (const [id, wanted, excluded] of [
      ["xiaozhi-esp32-voice-assistant", ["m5stack-cores3", "m5stack-stackchan", "waveshare-esp32-c5-touch-lcd-3-5"], ["espressif-esp32-s3-devkitc-1"]],
      ["esp-claw-chat-programmed-board", ["espressif-esp32-s3-devkitc-1", "m5stack-cores3", "m5stack-sticks3", "lilygo-t-display-s3"], []],
      ["agent-buddy-coding-agent-display", ["waveshare-esp32-s3-touch-amoled-1-75c"], ["waveshare-esp32-s3-touch-amoled-1-75"]],
      ["openai-live-esp32-voice", ["waveshare-esp32-s3-touch-amoled-1-75", "m5stack-stackchan"], ["m5stack-cores3", "waveshare-esp32-s3-touch-amoled-1-75c"]],
    ] as const) {
      const html = detail(id, locale);
      for (const device of [...excluded, ...wanted]) {
        const matches = (wanted as readonly string[]).includes(device);
        expect(usesForDevice(device, locale)?.pages.some((page) => page.href === `${base}/community/builds/${id}`) ?? false, device).toBe(matches);
        expect(html.includes(`href="${base}/devices/${device}"`), id + " " + device).toBe(matches);
      }
    }
  });

  it.each(locales)("requires a single firmware choice before suggesting a next step in %s", (locale) => {
    const html = detail("t-deck-max-inkdeck-meck", locale).split('id="steps"')[1]?.split("</section>")[0] ?? "";
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html.includes('value="inkdeck"')).toBe(true);
    expect(html.includes('value="meck"')).toBe(true);
    expect(html.includes('href="#safety"')).toBe(true);
  });

  it.each(locales)("explains the Omi recording setting before the first recording in %s", (locale) => {
    const steps = detail("omi-open-source-ai-pendant", locale).split('id="steps"')[1].split("</section>")[0];
    const privacy = steps.indexOf("Send raw audio to Omi");
    const test = steps.indexOf(locale === "ja" ? "30〜60秒" : "30 to 60 seconds");
    expect(privacy).toBeGreaterThan(0);
    expect(privacy).toBeLessThan(test);
    expect(steps.split('id="step-2"')[1].split("</li>")[0].includes("byok_and_custom_transcription")).toBe(true);
  });

  it("localizes tool and pairing descriptions while keeping board identifiers intact", () => {
    const html = detail("agent-buddy-coding-agent-display", "ja");
    expect(html.includes("Mac, Windows or Linux computer, no board")).toBe(false);
    expect(html.includes("ESP32-S3-Touch-AMOLED-1.75-B")).toBe(true);
    expect(html.includes("1.75-C")).toBe(true);
    const graph = setupJsonLd(setupBuild("agent-buddy-coding-agent-display")!, "ja")["@graph"] as { tool: { name: string }[] }[];
    for (const { name } of graph[0].tool) {
      expect(name).toMatch(/[ぁ-んァ-ン一-龠]/);
      expect(html.includes(name), name).toBe(true);
    }
  });

  it("excludes the plain Waveshare 1.75 price from the Agent Buddy B/C setup", () => {
    const id = "agent-buddy-coding-agent-display";
    expect(setupBuild(id)?.est_cost_usd).not.toEqual([30, 42]);
    for (const locale of locales) {
      expect(detail(id, locale).match(/\$30\b|30〜42ドル/)).toBeNull();
    }
  });

  it.each(locales)("preserves firmware and model restrictions outside the interactive UI in %s", (locale) => {
    function instructions(id: string) {
      const graph = setupJsonLd(setupBuild(id)!, locale)["@graph"] as { step: { text: string }[] }[];
      return graph[0].step.map((step) => step.text);
    }
    const firmware = instructions("t-deck-max-inkdeck-meck");
    for (const n of [1, 2, 3]) expect(firmware[n - 1]).toContain("Inkdeck");
    for (const n of [4, 5]) expect(firmware[n - 1]).toContain("Meck");
    expect(instructions("openai-live-esp32-voice")[0]).toContain("ESP32-S3-Touch-AMOLED-1.8 V2");
    expect(instructions("crowpanel-esphome-home-assistant-panel")[0]).toContain("CrowPanel Advanced 9");
  });

  it("never suggests a DevKitC-1 N8R8 price for XiaoZhi's N16R8", () => {
    for (const locale of locales) {
      const html = detail("xiaozhi-esp32-voice-assistant", locale);
      expect(html.includes("N16R8")).toBe(true);
      expect(html.match(/\$20\b|20ドル/)).toBeNull();
    }
  });
});
