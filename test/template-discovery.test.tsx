import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import English from "../site/app/(en)/templates/page";
import Japanese from "../site/app/ja/templates/page";
import { TEMPLATES, TEMPLATE_CATEGORIES } from "../site/lib/templates";
import { deviceNameFor, buildPlanForProject } from "../site/lib/build-plan-data";
import { loadCoreContext } from "../site/lib/mcp/context";
import { planGadget, planGadgetInput } from "../site/lib/core/plan-gadget";
import { intakeFromSearchParams, planInputFromAnswers } from "../site/lib/ui/intake";
import { japanesePlanFields } from "../site/lib/japanese/PlannerCopy";

const route = vi.hoisted(() => ({ pathname: "/templates" }));
vi.mock("../site/node_modules/next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => route.pathname,
}));

describe.each(["", "/ja"])("%s/templates discovery", prefix => {
  route.pathname = prefix + "/templates";
  const html = renderToStaticMarkup(createElement(prefix ? Japanese : English));
  const cards = html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];
  const card = (slug: string) => cards.find(item => item.includes(`id="${slug}"`)) ?? "";

  it("offers direct links to each category, with the same address for every project in each language", () => {
    expect(cards).toHaveLength(TEMPLATES.length);
    for (const category of Object.keys(TEMPLATE_CATEGORIES)) {
      expect(html.includes(`href="#${category}"`), category).toBe(true);
      expect(html.split(`id="${category}"`), category).toHaveLength(2);
    }
    for (const { slug, category } of TEMPLATES) {
      expect(Boolean(card(slug)), slug).toBe(true);
      expect(html.indexOf(`id="${slug}"`)).toBeGreaterThan(html.indexOf(`id="${category}"`));
    }
  });

  it("opens appropriate planner or English scout, and restricts save to available build plans", () => {
    for (const { slug, category, device_id } of TEMPLATES) {
      const text = card(slug);
      if (device_id) {
        expect(Boolean(buildPlanForProject(device_id, "template")), slug).toBe(true);
        expect(text).toContain(`href="${prefix}/build/${device_id}"`);
        expect(text).toContain("<button");
      }
      if (category === "agents") {
        expect(text).toContain(`href="${prefix || "/"}?idea=`);
        expect(text).toContain('#start"');
      } else {
        expect(text).toContain('href="/?scout=');
        expect(text).toContain('#scout"');
        if (prefix) expect(text).toContain("英語");
      }
    }
  });

  it("links pictured products to catalog hardware, avoiding incompatible model substitutes", () => {
    expect(card("epaper-family-calendar")).toContain(`href="${prefix}/devices/waveshare-7-5-epaper-hat"`);
    expect(card("boox-recipe-display")).toContain(`href="${prefix}/devices/boox-poke-3"`);
    expect(card("ipad-smart-home-panel")).not.toContain("/ipad-2");
    expect(card("roomba-as-robot")).not.toContain("/irobot-roomba-980-dorita");
    expect(card("pi-print-server")).not.toContain("/raspberry-pi-zero-2w");
    expect(card("pi-zero-wildlife-cam")).not.toContain("/raspberry-pi-zero-2w");
    for (const item of cards) {
      if (!item.includes("<img")) continue;
      const id = item.match(/href="(?:\/ja)?\/(?:build|devices)\/([a-z0-9-]+)"/)?.[1];
      expect(id && deviceNameFor(id)).toBeTruthy();
    }
  });

  it("distinguishes hardware, comparison and scout links without putting a prompt in tracking fields", () => {
    for (const { slug, device_id } of TEMPLATES) {
      const item = card(slug);
      expect(item).toContain(`data-template-id="${slug}"`);
      expect(item).toContain(`data-template-action="${device_id ? "compare" : "scout"}"`);
      if (item.includes("<img")) expect(item).toContain('data-template-action="hardware"');
      expect(item.includes('data-plan-preview="template"')).toBe(Boolean(device_id));
      for (const field of item.matchAll(/data-template-[a-z]+="([^"]+)"/g)) {
        expect(field[1]).toMatch(/^[a-z0-9-]+$/);
      }
    }
  });

  it("leads to the corresponding software use cases in the current language", () => {
    expect(card("epaper-family-calendar")).toContain(`href="${prefix}/use-cases/calendar-displays"`);
    expect(card("pi-print-server")).toContain(`href="${prefix}/use-cases/print-your-calendar#sample"`);
    expect(card("muse-pocket-remote")).toContain(`href="${prefix}/use-cases/muse-assistant"`);
  });

  it.each([
    ["muse-desk-orb", ["round", "screen", "voice"]],
    ["muse-respeaker-voice-node", ["voice"]],
    ["muse-pocket-remote", ["voice", "screen", "battery"]],
    ["muse-epaper-status-board", ["e-ink", "big-screen"]],
    ["muse-air-quality-reporter", ["air-sensors"]],
    ["muse-printer-watcher", ["camera", "voice"]],
    ["muse-linux-mini-pc", ["linux"]],
  ] as const)("passes the actual %s hardware requirements through the planner", (slug, requirements) => {
    const href = card(slug).match(/href="([^"]*\?idea=[^"]+)"/)?.[1];
    if (!href) throw new Error("Missing planner handoff for " + slug);
    const url = new URL(href.replaceAll("&amp;", "&"), "https://www.hackshop.dev");
    const { idea, answers } = intakeFromSearchParams(url.searchParams);
    const selected = planInputFromAnswers(answers);
    const fields = prefix ? japanesePlanFields(idea, selected) : selected;
    const result = planGadget(planGadgetInput.parse({ idea, ...fields }), loadCoreContext());
    expect(result.inferred_needs).toEqual(expect.arrayContaining([...requirements]));
    expect(result.picks.length).toBeGreaterThan(0);
  });
});
