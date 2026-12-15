import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { AgentConnect, GOAL_PROMPT, TEST_PROMPT } from "../site/components/AgentConnect";
import { TellMyAgent } from "../site/components/TellMyAgent";
import { GENERAL_AGENT_PROMPT, chatUrl, ideaAgentPrompt } from "../site/lib/agent-prompts";
import { generalPromptJa, testPromptJa } from "../site/lib/japanese/PlannerCopy";
import { USE_SLUGS } from "../site/lib/uses/data";

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");
const SITE = "https://www.hackshop.dev";

describe("agent prompts start from what the person wants", () => {
  it("the general prompt asks what the AI should do and where, then suggests a use case and board", () => {
    expect(GENERAL_AGENT_PROMPT).toMatch(/^Use the hackshop tools\. First ask me what I want my AI to do and where I'd use it/);
    expect(GENERAL_AGENT_PROMPT).toContain(`${SITE}/uses`);
    expect(GENERAL_AGENT_PROMPT).toContain(`${SITE}/agents.md`);
    expect(GENERAL_AGENT_PROMPT).toMatch(/don't buy anything without asking me/);
    expect(GENERAL_AGENT_PROMPT.indexOf("what I want my AI to do")).toBeLessThan(GENERAL_AGENT_PROMPT.indexOf("board"));
    expect(chatUrl("claude", ideaAgentPrompt("x".repeat(3000))).length).toBeLessThan(2100);
  });

  it("the Japanese prompt asks the same way and points at /ja/uses", () => {
    expect(generalPromptJa).toMatch(/^hackshopのツールを使ってください。まず、AIに何をしてほしいか、どこで使いたいかを聞いて/);
    expect(generalPromptJa).toContain(`${SITE}/ja/uses`);
    expect(generalPromptJa).toContain("Place this order for $<total> at <seller>?");
    expect(testPromptJa).toMatch(/^hackshopのツールを使ってください。まず、AIに何をしてほしいか/);
  });

  it("the landing page connector block uses goal-first test and start prompts", () => {
    expect(TEST_PROMPT).toBe(
      "Use the hackshop tools. First ask me what I want my AI to do and where I'd use it, then suggest a use case and the board for it.",
    );
    expect(GOAL_PROMPT).toMatch(/^Use the hackshop tools\. First ask me what I want my AI to do/);
    const html = renderToStaticMarkup(createElement(AgentConnect));
    expect(html).toContain("Start from what you want");
    expect(html).toContain("Copy start prompt");
    expect(html).toContain("What do you want your AI to do for you?");
    for (const slug of USE_SLUGS) expect(html, slug).toContain(`href="/uses/${slug}"`);
    expect(html).toContain("intake_gadget");
    expect(html).not.toContain("desk voice assistant under $50");
    expect(read("site", "components", "AgentConnect.tsx")).toMatch(/text=\{GOAL_PROMPT\}[\s\S]{0,200}track\("agent_prompt_copied"/);
  });

  it("the hero agent box describes the goal-first flow", () => {
    const html = renderToStaticMarkup(createElement(TellMyAgent, { prompt: GENERAL_AGENT_PROMPT, surface: "t", variant: "hero" }));
    expect(html).toMatch(/what you want your AI to do/);
  });

  it("the Japanese home page uses the goal-first prompts", () => {
    const page = read("site", "app", "ja", "page.tsx");
    expect(page).toContain("testPromptJa");
    expect(page).toContain("prompt={generalPromptJa}");
    expect(page).not.toContain("机に置ける音声アシスタントを計画して");
    expect(page).toMatch(/AIに何をしてほしいか/);
  });

  it("agents.md and llms.txt plan use-case first and point at /uses", () => {
    const agents = read("site", "public", "agents.md");
    const flow = agents.slice(agents.indexOf("## Flow"));
    expect(flow).toMatch(/1\. Goal: ask "What do you want your AI to do for you\?"/);
    expect(flow).toContain("`use_case`");
    expect(flow.indexOf("Goal")).toBeLessThan(flow.indexOf("where it will live"));
    expect(agents.match(/## Use cases/g)).toHaveLength(1);
    const llms = read("site", "public", "llms.txt");
    expect(llms).toMatch(/What do you want your AI to do for you\?/);
    expect(llms).toContain("`use_case`");
    expect(llms.match(/## Use cases/g)).toHaveLength(1);
  });
});
