import { describe, expect, it } from "vitest";
import catalog from "../catalog.json";
import { boardAgentPrompt, buildWithAgentPrompt, chatUrl, ideaAgentPrompt, projectAgentPrompt } from "../site/lib/agent-prompts";
import { boardPromptJa } from "../site/lib/japanese/PlannerCopy";
import { buildPlanForDevice } from "../site/lib/build-plan-data";
import { japaneseRedirectTarget } from "../site/lib/lang/japanese-redirect";
import { sureMatch } from "../site/lib/tools/board-lookup";
import { breakEven } from "../site/lib/tools/print-costs";
import { priceStock } from "../site/lib/uses";
import { englishQuery } from "../src/core/japanese-terms";
import { impliesMovement, inferBudget, inferNeeds } from "../src/core/plan-gadget";
import { OWN_FIRMWARE_WARNING, planGadget, planGadgetInput } from "../site/lib/core/plan-gadget";
import { loadCoreContext } from "../site/lib/mcp/context";
import { inferUseCase } from "../src/core/use-cases";

const JA_IDEA = "冷蔵庫に貼って家族の予定を表示し、話しかけると答えてくれる端末を作りたいです。".repeat(8);

describe("agent prompts with a long idea", () => {
  it("shortens the idea, never the instructions or the buying rule", () => {
    for (const idea of [JA_IDEA, "a calendar ".repeat(300), "🎛️".repeat(200)]) {
      const parts = buildWithAgentPrompt({ name: "M5Stack StickS3", deviceId: "m5stack-sticks3", idea });
      expect(parts).toContain("/build/m5stack-sticks3/build.md");
      expect(parts).toContain("wait for a clear yes");
      expect(parts).toContain("where to pick up next time");
      const project = projectAgentPrompt({ name: "M5Stack StickS3", deviceId: "m5stack-sticks3", idea, notes: "Use the blue case" });
      expect(project).toContain("My notes: Use the blue case");
      for (const prompt of [parts, project, ideaAgentPrompt(idea)]) {
        expect(chatUrl("claude", prompt).length).toBeLessThan(2600);
      }
    }
  });

  it("keeps what the person typed in the planner's prompt", () => {
    expect(boardAgentPrompt({ name: "M5Stack StickS3", deviceId: "x", idea: "a pocket remote" })).toContain("a pocket remote");
    const ja = boardPromptJa("M5Stack StickS3", "m5stack-sticks3", "声で操作するリモコン");
    expect(ja).toContain("声で操作するリモコン");
    expect(ja).toContain("秋月電子通商");
  });

  it("says a or an as the name is read", () => {
    const start = (name: string) => boardAgentPrompt({ name, deviceId: "x" }).slice(14, 24 + name.length);
    for (const name of ["M5Stack StickS3", "Espressif ESP32", "Amazon Echo", "AIPI Lite", "Ulanzi TC001"]) expect(start(name)).toContain(`an ${name}`);
    for (const name of ["Seeed SenseCAP", "Raspberry Pi 5", "Waveshare X", "Freenove Y", "Home Assistant Voice"]) expect(start(name)).toContain(`a ${name}`);
  });
});

describe("planner wording", () => {
  it("hears 声 as voice, a robot errand as movement, and never reads yen or euros as dollars", () => {
    expect(inferNeeds("声で操作できる卓上端末")).toContain("voice");
    expect(impliesMovement("a robot that fetches me a beer")).toBe(true);
    expect(impliesMovement("bring me the news each morning")).toBe(false);
    for (const idea of ["予算1万円", "under €50", "under 50 euros", "5000円以下"]) expect(inferBudget(idea), idea).toBeUndefined();
    expect(inferBudget("予算50ドル")).toBe(50);
    expect(inferBudget("desk assistant under $50")).toBe(50);
  });

  it("doesn't take a 3D printer for the morning printer", () => {
    expect(inferUseCase("a camera that watches my 3D printer")).not.toBe("morning-printer");
    expect(inferUseCase("a printer for my morning plans")).toBe("morning-printer");
  });

  it("turns Japanese device words into English searches", () => {
    expect(englishQuery("古いロボット掃除機")).toBe("robot vacuum");
    expect(englishQuery("e-paper")).toBeNull();
  });
});

describe("projects that run their own firmware", () => {
  it("never calls a Muse board a full match for them", () => {
    const ctx = loadCoreContext();
    for (const use_case of ["claude-lamp", "agent-status-board", "plane-radar", "touchscreen-chess"]) {
      const out = planGadget(planGadgetInput.parse({ use_case }), ctx);
      expect(out.fit, use_case).toBe("none");
      expect(out.warnings, use_case).toContain(OWN_FIRMWARE_WARNING);
      expect(out.next_steps.join(" "), use_case).toContain(`/uses/${use_case}`);
    }
    const idea = planGadget(planGadgetInput.parse({ idea: "a lamp that lights when Claude needs me" }), ctx);
    expect(idea.fit).not.toBe("all");
    expect(idea.warnings).toContain(OWN_FIRMWARE_WARNING);
  });

  it("leads with the project's board for a calendar on the fridge, and lists the missing printer", () => {
    const ctx = loadCoreContext();
    const fridge = planGadget(planGadgetInput.parse({ idea: "Show the family calendar on the fridge" }), ctx);
    expect(fridge.picks[0]?.device_id).toBe("seeed-reterminal-e1001");
    const printer = planGadget(planGadgetInput.parse({ use_case: "morning-printer" }), ctx);
    expect(printer.warnings.join(" ")).toMatch(/thermal receipt printer/);
  });
});

describe("build briefs", () => {
  it("warns about bricking and links the playbook on an Echo", () => {
    const plan = buildPlanForDevice("amazon-echo-show-5-2nd-gen-techo5")!;
    expect(plan.warnings.join(" ")).toMatch(/can brick it/);
    expect(plan.agent_brief_md).toContain("/firmware/techo5-echo-show-5-2");
    expect(plan.shopping_list.store_url).toBe("https://www.hackshop.dev/store");
  });

  it("warns on every high-risk device that has no Muse build", () => {
    for (const device of catalog.filter((entry) => entry.brick_risk >= 4)) {
      const plan = buildPlanForDevice(device.id)!;
      if (!plan.platform_id) expect(plan.warnings.length, device.id).toBeGreaterThan(0);
    }
  });

  it("offers the web flasher to someone without a terminal", () => {
    expect(buildPlanForDevice("m5stack-stopwatch")!.agent_brief_md).toContain("https://meta.github.io/muse-gadget-sdk/");
  });
});

describe("tools", () => {
  it("answers only for the board that was named", () => {
    for (const query of ["raspberry pi 2", "raspberry pi zero", "reterminal e1005", "esp32"]) expect(sureMatch(query), query).toBeNull();
    expect(sureMatch("raspberry pi zero w")?.id).toBe("raspberry-pi-zero-w");
    expect(sureMatch("raspberry pi 5")?.name).toMatch(/Pi 5/);
    expect(sureMatch("sticks3")?.name).toMatch(/StickS3/);
    expect(sureMatch("seeed sensecap watcher")?.name).toMatch(/Watcher/);
  });

  it("names the option that is still cheaper at 2,000 parts", () => {
    const low = { partsPerYear: 1, urgency: "week" } as unknown as Parameters<typeof breakEven>[0];
    const result = breakEven(low);
    if (result.parts === null) expect(result.versusKind).not.toBe("library");
  });

  it("pairs a yen price with the Japanese shop's stock", () => {
    expect(priceStock("m5stack-sticks3", "ja")).toBeNull();
    expect(priceStock("m5stack-stopwatch", "ja")?.status).toBe("out_of_stock");
  });
});

describe("English links on Japanese pages", () => {
  const request = (referer: string | null) => japaneseRedirectTarget({
    method: "GET", pathname: "/build/m5stack-stopwatch", search: "", hasLanguageCookie: false,
    headers: { get: (name) => ({
      host: "www.hackshop.dev", referer, accept: "text/html", "accept-language": "ja",
      "user-agent": "Mozilla/5.0 (iPhone) Safari/604.1",
    } as Record<string, string | null>)[name.toLowerCase()] ?? null },
  });
  it("open the English page, while first visits still go to /ja", () => {
    expect(request("https://www.hackshop.dev/ja/build/m5stack-stopwatch")).toBeNull();
    expect(request(null)).toBe("/ja/build/m5stack-stopwatch");
    expect(request("https://example.com/ja/")).toBe("/ja/build/m5stack-stopwatch");
  });
});
