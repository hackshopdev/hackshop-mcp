import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { KitDetail } from "../site/components/kits/KitDetail";
import { KitForm } from "../site/components/kits/KitForm";
import { KitsFeed } from "../site/components/kits/KitsFeed";
import type { AgentPlanView } from "../site/components/kits/AgentPlans";
import { KIT_AGENT_PROMPT, chatUrl } from "../site/lib/agent-prompts";
import { loadSeedKits, seedKitBySlug } from "../site/lib/kits/seeds";

const count = (html: string, pattern: RegExp) => (html.match(pattern) ?? []).length;
const NOW = new Date("2026-12-15T18:00:00Z");

const PLANS: AgentPlanView[] = [
  {
    tool: "plan_gadget", device_id: "m5stack-sticks3", board_name: "M5Stack StickS3", use_slug: null,
    size: "pocket", interaction: "voice", sensing: "none", budget: "under-50",
    last_at: "2026-12-15T09:00:00.000Z", plan_count: 1,
  },
  {
    tool: "plan_gadget", device_id: "seeed-reterminal-e1001", board_name: "Seeed reTerminal E1001", use_slug: "fridge-calendar",
    size: "wall", interaction: null, sensing: null, budget: null,
    last_at: "2026-12-12T09:00:00.000Z", plan_count: 3,
  },
];

describe("/kits feed", () => {
  const seeds = loadSeedKits();

  it("loads the committed seed kits from site/content/kits", () => {
    expect(seeds.map((s) => s.slug)).toContain("plant-thirst-light");
    expect(seeds.every((s) => s.source === "seed")).toBe(true);
  });

  it("renders one h1, the explainer, the agent prompt card and a card per kit", () => {
    const html = renderToStaticMarkup(createElement(KitsFeed, { kits: seeds, plans: [], source: "seed", now: NOW }));
    expect(count(html, /<h1[\s>]/g)).toBe(1);
    expect(html).toContain("A kit is one file, kit.md");
    expect(html).toContain('href="/kits/new"');
    expect(html).toContain('href="/kits/format.md"');
    expect(html).toContain(chatUrl("claude", KIT_AGENT_PROMPT).replace(/'/g, "&#x27;"));
    expect(html).toContain(chatUrl("chatgpt", KIT_AGENT_PROMPT).replace(/'/g, "&#x27;"));
    expect(html).toContain("https://claude.ai/new?q=");
    expect(html).toContain("https://chatgpt.com/?q=");
    for (const seed of seeds) {
      expect(html).toContain(`href="/kits/${seed.slug}"`);
      expect(html).toContain(seed.kit.header.title);
    }
    // Card facts: category, difficulty, status, cost, made_by.
    expect(html).toContain("Home");
    expect(html).toContain("Beginner");
    expect(html).toContain("Idea, not built yet");
    expect(html).toContain("$12–25");
    expect(html).toContain("by Hackshop");
    expect(html).toMatch(/starter kits only/);
  });

  it("hides the agent-plans section when there are no plans", () => {
    const html = renderToStaticMarkup(createElement(KitsFeed, { kits: seeds, plans: [], source: "live", now: NOW }));
    expect(html).not.toContain("Recently planned with agents");
    expect(html).not.toContain("data-agent-plans");
  });

  it("shows agent plans after the kits, linked to the board's build page, with relative days and counts", () => {
    const html = renderToStaticMarkup(createElement(KitsFeed, { kits: seeds, plans: PLANS, source: "live", now: NOW }));
    expect(html.indexOf("Recently planned with agents")).toBeGreaterThan(html.indexOf('id="kits-heading"'));
    expect(html).toContain("An agent planned a pocket-sized voice gadget, under $50 →");
    expect(html).toContain('href="/build/m5stack-sticks3"');
    expect(html).toContain(">M5Stack StickS3</a>");
    expect(html).toContain("An agent planned a family calendar for the fridge →");
    expect(html).toContain('href="/build/seeed-reterminal-e1001"');
    expect(html).toContain("today");
    expect(html).toContain("3 days ago · planned 3 times");
    expect(html).not.toMatch(/\d{1,2}:\d{2}/); // no exact times
  });
});

describe("/kits/[slug]", () => {
  const entry = seedKitBySlug("plant-thirst-light")!;
  const html = renderToStaticMarkup(createElement(KitDetail, { entry }));

  it("renders the header facts, what it does and the diagram", () => {
    expect(entry).not.toBeNull();
    expect(count(html, /<h1[\s>]/g)).toBe(1);
    expect(html).toContain("Plant thirst light");
    expect(html).toContain("$12–25");
    expect(html).toContain("1 evening");
    expect(html).toContain(">What it does</h2>");
    expect(html).toContain("data-kit-diagram");
    expect(html.indexOf(">What it does</h2>")).toBeLessThan(html.indexOf("data-kit-diagram"));
  });

  it("lists every part with qty, price, link and role, and a computed total", () => {
    for (const part of entry.kit.header.parts) expect(html).toContain(`data-kit-part="${part.id}"`);
    expect(html).toContain('href="https://www.seeedstudio.com/Seeed-XIAO-ESP32C3-p-5431.html"');
    expect(html).toMatch(/data-kit-total="">\$13</);
    expect(html).toContain("plus $8 for optional parts");
    expect(html).toContain("Optional");
  });

  it("renders the body sections in order with raw HTML disabled", () => {
    const order = ["How it works", "Steps", "Safety and privacy", "Wiring", "Tips"].map((h) => html.indexOf(`>${h}</h2>`));
    expect(order.every((p) => p > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain("<strong>Flash the board.</strong>");
    expect(html).toContain("<table>"); // the Wiring table renders as a table
  });

  it("offers Copy kit.md, the raw kit.md link and a build-with-my-agent prompt", () => {
    expect(html).toContain("Copy kit.md");
    expect(html).toContain('href="/kits/plant-thirst-light/kit.md"');
    expect(html).toContain("Build this with my agent");
    expect(html).toContain("Help me build this kit: read https://www.hackshop.dev/kits/plant-thirst-light/kit.md");
  });

  it("never renders HTML from a kit body", () => {
    const evil = {
      ...entry,
      kit: {
        ...entry.kit,
        sections: [...entry.kit.sections, { heading: "Tips", markdown: '<script>alert(1)</script> <img src=x onerror=alert(1)> [x](javascript:alert(1))' }],
      },
    };
    const out = renderToStaticMarkup(createElement(KitDetail, { entry: evil }));
    expect(out).not.toMatch(/<script>alert|<img src=x|href="javascript:/);
  });
});

describe("/kits/new", () => {
  it("renders the paste box", () => {
    const html = renderToStaticMarkup(createElement(KitForm));
    expect(html).toContain('id="kit-md"');
    expect(html).toContain("Paste your kit.md");
  });
});
