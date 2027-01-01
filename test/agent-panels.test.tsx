import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generalPromptJa } from "@/lib/japanese/PlannerCopy";
import { visibleActions } from "@/lib/ui/nav-analytics";
import { AgentHandoff } from "@/components/AgentHandoff";
import { copyText } from "@/components/CopyButton";
import { TellMyAgent } from "@/components/TellMyAgent";
import { GENERAL_AGENT_PROMPT, ideaAgentPrompt, buildPlanToolHint, chatUrl, japanesePlanPrompt } from "@/lib/agent-prompts";
import { allBuildDeviceIds, buildPlanForDevice } from "@/lib/build-plan-data";

describe("Handing a public or saved plan to an agent", () => {
  it.each([
    ["seeed-sensecap-watcher", 4],
    ["apple-ipad-mini-4", 3],
    ["raspberry-pi-4b", 3],
  ] as const)("associates one focusable tab with the visible panel for %s", (id, count) => {
    const plan = buildPlanForDevice(id)!;
    const html = renderToStaticMarkup(createElement(AgentHandoff, { plan, brief: "example note" }));
    const tabs = html.match(/<button[^>]+role="tab"[^>]*>/g) ?? [];
    expect(tabs).toHaveLength(count);
    expect(tabs.filter(t => /tabindex="0"/i.test(t))).toHaveLength(1);
    expect(tabs[0]).toContain('aria-selected="true"');
    expect(tabs[0]).toContain('id="agent-tab-brief"');
    for (const tab of tabs) expect(tab).toContain('aria-controls="agent-handoff-panel"');
    expect(html).toMatch(/<div[^>]+role="tabpanel"[^>]+aria-labelledby="agent-tab-brief"/);
    expect(html).toContain('id="agent-handoff-panel"');
    expect(html).toMatch(/<pre[^>]*ph-no-capture[^>]*data-private/);
    expect(html).toContain("Copy brief with idea and notes");
    expect(html.indexOf("Copy brief with idea and notes")).toBeLessThan(html.indexOf("<pre"));
    expect(html.indexOf("Download public guide")).toBeLessThan(html.indexOf("<pre"));
    expect(html).toContain(plan.urls.build_md);
    expect(html).not.toMatch(/href="[^"]*example(%20| )note/);
  });

  it("counts visible agent controls without including a model, saved URL, project ID or prompt", () => {
    const tag = (option: string) => ({
      getAttribute: (key: string) => key === "data-agent-offer" ? option : "private string",
    });
    for (const [path, surface, locale] of [
      ["/ja/build/m5stack-sticks3", "build", "ja"], ["/projects/private-id", "saved", "en"],
    ]) {
      const send = vi.fn();
      const seen = visibleActions(send, path);
      seen(tag("private string"), 1);
      seen(tag("links"), 0.49);
      expect(send).not.toHaveBeenCalled();
      seen(tag("links"), 0.5);
      seen(tag("links"), 1);
      expect(send.mock.calls).toEqual([["agent_handoff_viewed", { surface, locale, control: "links" }]]);
    }
  });

  it("never embeds a saved idea in the external chat links when copying it is offered", () => {
    expect(chatUrl("claude", generalPromptJa).length).toBeLessThan(2000);
    const idea = "Private prototype " + "あ".repeat(1100);
    const brief = ideaAgentPrompt(idea, "clipboard");
    expect(brief.endsWith(idea)).toBe(true);
    const html = renderToStaticMarkup(createElement(TellMyAgent, {
      prompt: brief, chatPrompt: GENERAL_AGENT_PROMPT, variant: "hero",
      surface: "idea_project", showPrompt: false,
    }));
    expect(html).not.toMatch(/Private|prototype|%E3%81%82/);
    for (const host of ["claude", "chatgpt"] as const) {
      expect(html.replaceAll("&#x27;", "'")).toContain(`href="${chatUrl(host, GENERAL_AGENT_PROMPT)}"`);
    }
  });

  it("gives each device its own short Japanese request without assuming compatibility", () => {
    for (const id of allBuildDeviceIds()) {
      const plan = buildPlanForDevice(id)!;
      const prompt = japanesePlanPrompt(plan);
      expect(prompt).toContain(plan.urls.build_md);
      expect(prompt).toContain(`https://www.hackshop.dev/ja/build/${id}`);
      expect(prompt).toContain("日本語");
      expect(prompt).toContain("型番");
      expect(prompt).toContain("購入");
      expect(prompt).toContain("書き込み");
      if (plan.platform_id === null) {
        expect(prompt).toContain("未確認");
        expect(prompt).toContain("標準機能");
      }
      expect(buildPlanToolHint(id)).toBe(`get_build_plan({"device_id":"${id}"})`);
      for (const host of ["claude", "chatgpt"] as const) {
        const link = chatUrl(host, prompt);
        expect(link.length, id).toBeLessThan(2000);
        expect(new URL(link).searchParams.get("q")).toBe(prompt);
      }
    }
  });
});

describe("Copying without retaining a hidden private brief", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the clipboard without adding a text field when allowed", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    expect(await copyText("my brief")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("my brief");
  });

  it.each(["copied", "denied", "throws"])("removes the temporary field and restores focus if the legacy copy %s", async state => {
    const area = {
      setAttribute: vi.fn(), style: {}, value: "", className: "",
      select: vi.fn(), remove: vi.fn(),
    };
    const focus = vi.fn();
    const appendChild = vi.fn();
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error()) } });
    vi.stubGlobal("document", {
      activeElement: { focus }, createElement: () => area, body: { appendChild },
      execCommand: () => {
        if (state === "throws") throw new Error("blocked");
        return state === "copied";
      },
    });
    expect(await copyText("private note")).toBe(state === "copied");
    expect(appendChild).toHaveBeenCalledWith(area);
    expect(area.setAttribute).toHaveBeenCalledWith("data-private", "");
    expect(area.className).toContain("ph-no-capture");
    expect(area.select).toHaveBeenCalledOnce();
    expect(area.remove).toHaveBeenCalledOnce();
    expect(focus).toHaveBeenCalledOnce();
  });
});
