import api from "../site/public/openapi.json";
import { executeCoreTool } from "../src/core/tools";
import { describe, expect, it } from "vitest";
import { englishQuery } from "../src/core/japanese-terms";
import { planGadget, planGadgetInput } from "../src/core/plan-gadget";
import { loadCoreContext } from "../site/lib/mcp/context";
import { japanesePlanFields } from "../site/lib/japanese/PlannerCopy";
import { planInputFromAnswers } from "../site/lib/ui/intake";

const context = loadCoreContext();

describe("Japanese project ideas from search", () => {
  it.each(["ラズパイでMuseを使いたい", "ラズベリーパイを使った端末"])("recognizes a Linux host in %s", idea => {
    const out = planGadget(planGadgetInput.parse({ idea }), context);
    expect(out.inferred_needs).toContain("linux");
    expect(out.picks.length).toBeGreaterThan(0);
  });

  it("preserves the model number when searching the English hardware library", () => {
    expect(englishQuery("ラズパイ 5")).toBe("raspberry pi 5");
  });

  it("keeps a wanted display without turning a refusal into a voice requirement", () => {
    const idea = "音声なしでもいいから冷蔵庫に表示したい";
    const result = planGadget(planGadgetInput.parse({ idea }), context);
    expect(result.inferred_needs).not.toContain("voice");
    expect(result.inferred_needs).toEqual(expect.arrayContaining(["big-screen", "screen"]));
    expect(result.picks[0]?.device_id).toBe("seeed-reterminal-e1001");
  });

  it("preserves wanted features in the same phrase as a refusal when a chip is selected", () => {
    const fields = japanesePlanFields("カメラなしで話しかけたい。50ドル以内", planInputFromAnswers({ size: "pocket" }));
    expect(fields.needs).toEqual(expect.arrayContaining(["battery", "voice"]));
    expect(fields.needs).not.toContain("camera");
    expect(fields.budget_usd).toBe(50);
  });

  it("preserves a negated phrase's other requirements, even with no punctuation", () => {
    const fields = japanesePlanFields("音声入力は不要で冷蔵庫に表示したい", {});
    expect(fields.size).toBe("wall");
    expect(fields.needs).toEqual(expect.arrayContaining(["screen", "big-screen"]));
    expect(fields.needs).not.toContain("voice");
  });

  it("does not request a negated touch screen", () => {
    const idea = "タッチ画面なしで話しかけたい";
    const fields = japanesePlanFields(idea, {});
    expect(planGadget(planGadgetInput.parse({ idea, ...fields }), context).inferred_needs).toEqual(["voice"]);
  });
});


describe("From a named model to a usable plan", () => {
  it.each([
    ["ラズパイ 4B でMuseを使いたい", "raspberry-pi-4b"],
    ["ラズベリーパイ５でMuseを設定", "raspberry-pi-5"],
    ["Raspberry Pi 5 with Muse", "raspberry-pi-5"],
    ["Use a Raspberry Pi Zero 2 W", "raspberry-pi-zero-2w"],
  ])("honors %s and returns a working read-only MCP handoff", (idea, id) => {
    const plan = planGadget(planGadgetInput.parse({ idea }), context);
    expect(plan.picks[0].device_id).toBe(id);
    expect(plan.picks[0].build_page_url_ja).toBe("https://www.hackshop.dev/ja/build/" + id);
    expect(plan.next_call).toEqual({ name: "get_build_plan", arguments: { device_id: id } });
    const result = executeCoreTool(plan.next_call!.name, plan.next_call!.arguments, context);
    expect(result).toMatchObject({ output: { device_id: id, warnings: expect.any(Array) } });
  });

  it("does not assume the named Pi is owned or discard a hard budget", () => {
    const plan = planGadget(planGadgetInput.parse({ idea: "Raspberry Pi 5 with Muse", budget_usd: 35 }), context);
    expect(plan.picks[0].device_id).toBe("raspberry-pi-zero-2w");
    expect(plan.next_call).toBeUndefined();
  });

  it.each([
    { idea: "Raspberry Pi robot car with obstacle avoidance" },
    { idea: "A nice thing" },
    { idea: "a voice assistant for my desk", budget_usd: 1 },
    { use_case: "plane-radar" },
  ])("does not hand an agent a build call for an incomplete match", input => {
    const plan = planGadget(planGadgetInput.parse(input), context);
    expect(plan.fit).not.toBe("all");
    expect(plan.next_call).toBeUndefined();
  });

  it("publishes the exact read-only operation in OpenAPI", () => {
    expect(api.components.schemas.PlanResponse.properties).toHaveProperty("next_call.properties.name.const", "get_build_plan");
  });
});

it.each([["電池なしで話しかけたい", "battery"], ["カメラは不要で声で操作", "camera"], ["マイクいらない。画面で確認", "voice"]])("respects %s", (idea, rejected) => {
  const result = planGadget(planGadgetInput.parse({ idea, ...japanesePlanFields(idea, {}) }), context);
  expect(result.inferred_needs).not.toContain(rejected);
});

describe("board names in Japanese and English search queries", () => {
  it.each([
    ["スタックチャンでMuseを使う", "m5stack-stackchan"],
    ["M5Stack Stack-Chan with Muse", "m5stack-stackchan"],
    ["M5Stack K151", "m5stack-stackchan"],
    ["Ｍ５Ｓｔａｃｋ　Ｋ１５１", "m5stack-stackchan"],
    ["スタックチャンで話しかけたい", "m5stack-stackchan"],
    ["JC3248W535でMuseを使いたい", "guition-jc3248w535"],
    ["Waveshare ESP32-S3-Touch-AMOLED-1.75C", "waveshare-esp32-s3-touch-amoled-1-75c"],
    ["Waveshare ESP32-S3-Touch-AMOLED-1.75", "waveshare-esp32-s3-touch-amoled-1-75"],
    ["Waveshare 1.75C", "waveshare-esp32-s3-touch-amoled-1-75c"],
    ["My StickS3 for my desk", "m5stack-sticks3"],
  ])("acknowledges %s without substituting another product", (idea, id) => {
    const plan = planGadget(planGadgetInput.parse({ idea }), context);
    expect(plan.picks[0]?.device_id).toBe(id);
    expect(plan).toMatchObject({ requested_board: { device_id: id, build_page_url_ja: "https://www.hackshop.dev/ja/build/" + id, selected: true } });
    if (plan.next_call) expect(plan.next_call.arguments.device_id).toBe(id);
  });
  it("keeps a stock or price conflict visible instead of handing off a substitute", () => {
    for (const [idea, id] of [["M5Stack StickS3", "m5stack-sticks3"],["Raspberry Pi 5 with Muse", "raspberry-pi-5"]]) {
      const out = planGadget(planGadgetInput.parse({ idea, budget_usd: 35 }), context);
      expect(out).toMatchObject({ requested_board: { device_id: id, selected: false } });
      expect(out.picks[0].device_id).not.toBe(id);
      expect(out.next_call).toBeUndefined();
      expect(out.next_steps[0]).toMatch(/confirm/i);
      expect(out.next_steps.join(" ")).not.toContain("Start a build at");
    }
  });
  it("never treats a comparison or an exclusion as one confirmed choice", () => {
    for (const idea of ["Raspberry Pi 5 vs Raspberry Pi 4 with Muse", "Avoid the Raspberry Pi 5 for Linux", "CoreS3 or M5Stack Stack-Chan to talk to", "スタックチャン以外で話しかけたい"]) {
      const plan = planGadget(planGadgetInput.parse({ idea }), context);
      expect(plan, idea).not.toHaveProperty("requested_board");
      expect(plan.next_call, idea).toBeUndefined();
    }
  });
  it("keeps preferences weaker than requirements and avoids launching a substitute", () => {
    const plan = planGadget(planGadgetInput.parse({ idea: "Guition JC3248W535", needs: ["linux"] }), context);
    expect(plan.picks[0].needs_met).toContain("linux");
    expect(plan.next_call).toBeUndefined();
  });
  it("does not manufacture a board identity from an approximate SKU or a generic need", () => {
    for (const idea of ["JC3248W5350", "portable ESP32 with touch", "desk buddy", "スタックチャン風の机の相棒"]) {
      const plan = planGadget(planGadgetInput.parse({ idea }), context);
      expect(plan).not.toHaveProperty("requested_board");
    }
  });
  it("offers no automatic handoff if the currency was not applied", () => {
    const plan = planGadget(planGadgetInput.parse({ idea: "ラズパイ 5 でMuseを使いたい。予算は3000円" }), context);
    expect(plan.next_call).toBeUndefined();
  });
});

it("shows an exact direct reference without treating a bare model name as a completed idea", () => {
  const plan = planGadget(planGadgetInput.parse({ idea: "JC3248W535" }), context);
  expect(plan.fit).toBe("unknown");
  expect(plan.next_call).toBeUndefined();
  expect(plan.next_steps[0]).toMatch(/ask/i);
  expect(api.components.schemas.PlanResponse.properties).toHaveProperty("requested_board.properties.selected.type", "boolean");
});

describe("A blocked recommendation gives the agent a question, not setup instructions", () => {
  it.each([
    [{ idea: "話しかけたい", budget_usd: 1 }, /budget/i],
    [{ idea: "voice assistant for my desk", budget_usd: 1 }, /budget/i],
    [{ idea: "ラズパイ 5 でMuseを使いたい。予算は3000円" }, /US dollar|USD/],
    [{ idea: "Raspberry Pi 5 with Muse", size: "pocket" }, /size|fit|dimensions/i],
  ] as const)("resolves %j before suggesting setup", (input, reason) => {
    const plan = planGadget(planGadgetInput.parse(input), context);
    expect(plan.picks).not.toHaveLength(0);
    expect(plan.next_call).toBeUndefined();
    expect(plan.next_steps[0]).toMatch(reason);
    expect(plan.next_steps.join(" ")).not.toMatch(/start a build at|install\.sh|SDK token|flash /i);
    expect(plan.agent_hints).toContain(plan.next_steps[0]);
  });
});
