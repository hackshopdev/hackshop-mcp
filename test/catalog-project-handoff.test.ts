import { describe, expect, it } from "vitest";
import { allBuildDeviceIds, buildPlanForDevice, buildPlanForProject } from "../site/lib/build-plan-data";
import { boardAgentPrompt, buildWithAgentPrompt, chatUrl, projectAgentPrompt } from "../site/lib/agent-prompts";
import { PURCHASE_CONFIRM_PHRASE } from "../src/build-plan/index";

describe("unmodified hardware first", () => {
  const plans = allBuildDeviceIds().map(id => buildPlanForDevice(id)!);
  const research = plans.filter(plan => !plan.platform_id);
  it("uses reversible checks, existing references and no invented flash or pairing step", () => {
    expect(research.length).toBeGreaterThan(80);
    for (const plan of research) {
      expect(plan.steps.map(s => s.id)).toEqual(["parts", "research", "assemble", "try"]);
      expect(plan.steps.flatMap(s => s.commands)).toHaveLength(0);
      expect(plan.parts[0].note).toContain("Match the exact model");
      expect(plan.steps[1].links.length).toBeGreaterThan(0);
      for (const step of plan.steps) expect(step.body_ja, plan.device_id).toMatch(/[ぁ-んァ-ヶ]/);
      expect(plan.steps[3].why).toMatch(/observe/i);
      expect(plan.agent_brief_md).not.toMatch(/a physical agent body|first prompt proves|project prompt manually|board in its stand|before flashing or pairing|ESP-IDF v6|serial port before flashing/i);
      expect(plan.agent_brief_md).toContain(PURCHASE_CONFIRM_PHRASE);
      expect(plan.assembly.every(s => !s.robot.feasible)).toBe(true);
      expect(plan.assembly.at(-1)?.verify[0].expect).toMatch(/observed/);
    }
  });
  it.each([
    ["apple-ipad-mini-4", "sample", "見本"], ["raspberry-pi-ai-hat-plus", "host", "本体"],
    ["kobo-clara-hd", "viewing", "距離"], ["philips-hue-go", "brightness", "明るさ"],
    ["anbernic-rg35xx", "menu", "メニュー"], ["glinet-gl-mt3000-beryl-ax", "read-only", "読み取り"],
  ])("offers a concrete first test on %s on a saved project", (id, en, ja) => {
    const plan = buildPlanForProject(id, "build_page");
    const check = plan?.steps.find(step => step.id === "try");
    expect(check?.body_md).toContain(en);
    expect(check?.body_ja).toContain(ja);
  });

  it("makes the agent prompt agree with the actual default platform for every device", () => {
    for (const plan of plans) {
      const input = { deviceId: plan.device_id, name: plan.name };
      const prompt = buildWithAgentPrompt(input);
      expect(prompt).toContain(PURCHASE_CONFIRM_PHRASE);
      expect(prompt).toContain("wait for a clear yes");
      expect(chatUrl("claude", prompt).length).toBeLessThan(2100);
      for (const text of [prompt, boardAgentPrompt(input), projectAgentPrompt(input)]) {
        expect(text).toContain("/build/" + plan.device_id + "/build.md");
        if (!plan.platform_id) {
          expect(text, plan.device_id).not.toMatch(/gadget for Muse|flash(ing)? and pairing/);
          expect(text.toLowerCase()).toContain("model");
        } else if (plan.platform_id === "muse-linux") {
          expect(text, plan.device_id).not.toMatch(/flashing/);
          expect(text).toContain("Linux");
          expect(plan.agent_brief_md).not.toMatch(/ESP-IDF|serial port before flashing/);
        } else {
          expect(text).toMatch(/flashing and pairing/);
          expect(plan.steps.some(s => s.id === "flash")).toBe(true);
        }
      }
    }
  });
});
