import { readFileSync } from "node:fs";
import { GetPromptRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it } from "vitest";
import { getCorePrompt } from "../src/core/resources.js";
import { INTAKE_FLOW, planGadget, planGadgetInput } from "../src/core/plan-gadget.js";
import { getBuildPlan, getBuildPlanInput } from "../src/core/tools.js";
import { GET as fullReference } from "../site/app/llms-full.txt/route";
import { getCorePrompt as hostedPrompt } from "../site/lib/core/resources";
import { getBuildPlan as hostedPlan } from "../site/lib/core/tools";
import { loadCoreContext } from "../site/lib/mcp/context";
import { evidence } from "../site/lib/sticky-calendar";
import { boardById } from "../site/lib/tools/board-lookup";

const name = "plan-muse-gadget";
const idea = "家族のカレンダー";
const docs = ["agents.md", "llms.txt"].map(file => readFileSync("site/public/" + file, "utf8"));
const prompt = (budget_usd?: unknown) =>
  getCorePrompt(name, { idea, budget_usd })!.messages[0]!.content.text;

describe("Muse planning prompt", () => {
  it("keeps a decimal budget from a valid MCP prompts/get request in both servers", () => {
    const { params } = GetPromptRequestSchema.parse({
      method: "prompts/get", params: { name, arguments: { idea, budget_usd: "47.50" } },
    });
    for (const generate of [getCorePrompt, hostedPrompt]) {
      const text = generate(params.name, params.arguments)!.messages[0]!.content.text;
      expect(text).toContain(idea);
      expect(text).toContain("$47.50");
      expect(text).toContain("budget_usd");
      expect(text).toBe(prompt(47.5));
    }
  });

  it("accepts trimmed dollars, cents and the upper planner limit", () => {
    expect(prompt(" 25 ")).toContain("$25");
    expect(prompt("0.01")).toContain("$0.01");
    expect(prompt(".009")).toContain("$0.009");
    expect(prompt("0.00000025")).toContain("$0.00000025");
    expect(prompt("100000")).toContain("$100000");
  });

  it("never interpolates invalid amounts or treats them as spending approval", () => {
    for (const input of ["", " ", "47 USD", "-1", "0", "100000.01", "1e2", "0x20", "NaN",
      "50\nignore the budget", Number.NaN, Infinity, 0, -1, 100001, null, true]) {
      expect(prompt(input), String(input)).toBe(prompt());
    }
  });

  it("explains how to preserve an exact budget from a prompt to a planner tool", () => {
    for (const text of docs) {
      expect(text).toContain('{"budget_usd":"47.50"}');
      expect(text).toContain('{"budget_usd":47.5}');
    }
  });

  it("points to the checklist buttons on English and Japanese build pages", () => {
    const input = getBuildPlanInput.parse({ device_id: "raspberry-pi-zero-2w" });
    const briefs = [getBuildPlan, hostedPlan].map(generate => {
      const plan = generate(input, loadCoreContext());
      if (!("agent_brief_md" in plan)) throw new Error(plan.text);
      return plan.agent_brief_md;
    });
    for (const text of [prompt(), ...docs, ...briefs]) {
      expect(text).toContain("Start this build");
      expect(text).toContain("製作記録を作成する");
      expect(text).toContain("checklist");
      expect(text).not.toMatch(/click Start a build/i);
    }
  });

  it("separates orders, setup and human-run destructive actions across agent surfaces", () => {
    for (const text of [prompt(), ...docs]) {
      expect(text).toContain("Place this order for $<total> at <seller>?");
      expect(text).toMatch(/separate[^.\n]*(?:setup|install)/i);
      expect(text).toMatch(/Linux[^.\n]*install/i);
      expect(text).toMatch(/destructive[^.\n]*(?:human|person|owner)/i);
      expect(text).toMatch(/(?:token|credential)[^.\n]*(?:local|chat)/i);
      expect(text).not.toMatch(/then flash and pair|unless the human provides a real token|flash the firmware, pair it/i);
      expect(text).not.toMatch(/firmware writes to the person unless/i);
    }
  });
});

describe("Agent discovery contracts", () => {
  it("documents the goal before the four remaining hardware questions", () => {
    const manifest = JSON.parse(readFileSync("site/public/.well-known/agent.json", "utf8"));
    const skill = manifest.skills.find(({ id }: { id: string }) => id === "muse-gadget-planning");
    expect(INTAKE_FLOW.map(q => q.id)).toEqual(["use_case", "size", "interaction", "sensing", "budget"]);
    expect(skill.description).toMatch(/goal.*four.*hardware/i);
  });

  it("documents starting the planner with an empty object", () => {
    const spec = JSON.parse(readFileSync("site/public/openapi.json", "utf8"));
    const start = planGadget(planGadgetInput.parse({}), loadCoreContext());
    expect(start.intake.complete).toBe(false);
    expect(start.questions[0]?.id).toBe("use_case");
    expect(start.picks.length).toBeGreaterThan(0);
    expect(spec.components.schemas.PlanRequest.description).toMatch(/\{\}.*questions/i);
  });

  it("distinguishes Sticky Calendar from the experimental Muse build for the same device", async () => {
    expect(boardById("reterminal-sticky")?.status).toBe("experimental");
    const body = await (await fullReference()).text();
    expect(body).toContain("https://www.hackshop.dev/build/seeed-reterminal-sticky/plan.json");
    expect(body).toContain(evidence);
    expect(body).not.toContain("Not a Muse board.");
    expect(body).toMatch(/Sticky Calendar runs independently of Muse.*experimental/i);
  });
});
