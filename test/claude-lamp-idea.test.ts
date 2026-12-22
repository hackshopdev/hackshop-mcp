import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { loadCatalog } from "../src/catalog/load.js";
import { allInStock } from "./helpers/stock.js";
import { UNKNOWN_IDEA_WARNING } from "../src/core/plan-gadget.js";
import { inferUseCase } from "../src/core/use-cases.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { planGadget, planGadgetInput } from "../src/tools/plan_gadget.js";
import { GET as planGet } from "../site/app/api/plan/route";
import { planGadget as sitePlan, planGadgetInput as siteInput } from "../site/lib/core/plan-gadget";
import { loadCoreContext } from "../site/lib/mcp/context";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

const { UseCaseLink } = await import("../site/components/GadgetPlanner");

// QA: the home planner answered "a desk light that glows when my Claude needs
// me" with "didn't name a need the planner recognises" and generic boards,
// though /uses/claude-lamp is exactly that gadget.

const root = process.cwd();
const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(readFileSync(join(root, "platforms.json"), "utf8")));
const SITE = "https://www.hackshop.dev";
const FEATURED = "m5stack-stickc-plus2";

const LAMP_IDEAS = [
  "a desk light that glows when my Claude needs me",
  "light that tells me when Claude needs me",
  "notification light for Claude",
  "lamp that turns on when Claude is waiting",
  "Claudeが待っているときに光るライト",
];

const NOT_LAMP = [
  "plant watering reminder",
  "kitchen timer",
  "a reading lamp",
  "a lamp that changes colour with the weather",
  "a tiny AI charm with an LED for my keychain",
  "a Stack-chan style desk buddy",
];

function run(input: unknown) {
  // Needs, size and price only; test/plan-stock.test.ts covers sold-out boards.
  return planGadget(planGadgetInput.parse(input), allInStock(devices));
}

beforeAll(() => setLoadedPlatforms(platforms));

describe("Claude desk signal ideas", () => {
  it("recognises the Claude desk signal in plain words", () => {
    for (const idea of LAMP_IDEAS) expect(inferUseCase(idea), idea).toBe("claude-lamp");
  });

  it("doesn't pull lamps, timers or charms without Claude into the Claude signal", () => {
    for (const idea of NOT_LAMP) expect(inferUseCase(idea), idea).not.toBe("claude-lamp");
  });

  it("plans those ideas around the use case and its featured board, not general-purpose boards", () => {
    for (const idea of LAMP_IDEAS) {
      const out = run({ idea });
      expect(out.use_case, idea).toMatchObject({ slug: "claude-lamp", matched_from: "idea" });
      expect(out.fit, idea).not.toBe("unknown");
      expect(out.warnings, idea).not.toContain(UNKNOWN_IDEA_WARNING);
      expect(out.picks[0]?.device_id, idea).toBe(FEATURED);
    }
  });

  it("leaves unrelated ideas as they were", () => {
    expect(run({ idea: "plant watering reminder" }).use_case).toBeNull();
    expect(run({ idea: "kitchen timer" }).picks.map((pick) => pick.device_id)).not.toContain(undefined);
    expect(run({ idea: "kitchen timer" }).use_case?.slug).not.toBe("claude-lamp");
  });

  it("the site planner API keeps the featured board, sold out, for the QA phrase", async () => {
    const idea = encodeURIComponent("a desk light that glows when my Claude needs me");
    const response = await planGet(new Request(`${SITE}/api/plan?idea=${idea}`, {
      headers: { "X-Forwarded-For": "198.51.100.61" },
    }));
    const data = await response.json();
    expect(data.use_case.slug).toBe("claude-lamp");
    expect(data.fit).not.toBe("unknown");
    expect(data.picks[0].stock).toBeNull();
    expect(data.picks.at(-1)).toMatchObject({ device_id: FEATURED, stock: { status: "end_of_life" } });
  });
});

describe("home planner: the use case behind the plan", () => {
  it("links the /uses page the idea matched, in English and Japanese", () => {
    const out = sitePlan(siteInput.parse({ idea: "a desk light that glows when my Claude needs me" }), loadCoreContext());
    const en = renderToStaticMarkup(createElement(UseCaseLink, { useCase: out.use_case!, ja: false, source: "test" }));
    expect(en).toContain('href="/uses/claude-lamp"');
    expect(en).toContain("A desk signal that lights up when Claude needs you");
    const ja = renderToStaticMarkup(createElement(UseCaseLink, { useCase: out.use_case!, ja: true, source: "test" }));
    expect(ja).toContain('href="/ja/uses/claude-lamp"');
    expect(ja).toContain("Claudeに呼ばれたら光って知らせる卓上サイン");
  });

  it("is wired into the planner results and typed in the client API", () => {
    expect(readFileSync(join(root, "site", "components", "GadgetPlanner.tsx"), "utf8")).toMatch(/<UseCaseLink useCase=\{result\.use_case\}/);
    expect(readFileSync(join(root, "site", "lib", "plan-api.ts"), "utf8")).toMatch(/use_case\?: PlanUseCase \| null/);
  });
});
