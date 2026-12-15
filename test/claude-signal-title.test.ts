import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { USE_CASES as CORE_USE_CASES, inferUseCase } from "../src/core/use-cases";
import { USE_NAMES } from "../site/lib/body/senses";
import { USE_CASES } from "../site/lib/uses";

// /uses/claude-lamp features the M5StickC Plus2: a screen stick whose display
// lights up and whose buttons approve or deny. It is not a lamp. Only the
// Autonomous Lamp alternative is a real lamp. The slug stays for old links.
const signal = USE_CASES.find((u) => u.slug === "claude-lamp")!;

describe("the Claude desk signal use case is titled honestly", () => {
  it("does not call the StickC Plus2 a lamp or a light", () => {
    expect(signal.featured).toBe("m5stack-stickc-plus2");
    expect(signal.title.en).toBe("A desk signal that lights up when Claude needs you.");
    expect(signal.title.ja).toBe("Claudeに呼ばれたら光って知らせる卓上サイン。");
    for (const text of [signal.title.en, signal.metaTitle.en, signal.description.en, signal.word.en, ...signal.caveats!.en]) {
      expect(text).not.toMatch(/\blamp\b|desk light|this light|a light that/i);
    }
    for (const text of [signal.title.ja, signal.metaTitle.ja, signal.description.ja, signal.word.ja, ...signal.caveats!.ja]) {
      expect(text).not.toMatch(/ランプ|明かり|ライト/);
    }
    // The real lamp is still offered as the alternative.
    expect(signal.build.some((l) => l.href === "https://www.autonomous.ai/lamp" && /Lamp/.test(l.label.en))).toBe(true);
  });

  it("uses the same label in the planner core and the senses page", () => {
    const core = CORE_USE_CASES.find((u) => u.slug === "claude-lamp")!;
    expect(core.label).toBe("A desk signal that lights up when Claude needs you");
    expect(core.label_ja).toBe("Claudeに呼ばれたら光って知らせる卓上サイン");
    expect(USE_NAMES["claude-lamp"]).toEqual({ en: "Claude desk signal", ja: "Claude 卓上サイン" });
    expect(inferUseCase("a desk signal that lights up when Claude needs me")).toBe("claude-lamp");
    expect(inferUseCase("Claudeに呼ばれたら光って知らせる卓上サイン")).toBe("claude-lamp");
  });

  it("no agent-facing text still calls it a lamp", () => {
    const files = [
      "src/core/tools.ts", "src/core/resources.ts", "src/server.ts", "site/lib/mcp/server.ts",
      "site/components/AgentConnect.tsx", "site/public/agents.md", "site/public/llms.txt",
    ];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/lamp that lights up when Claude/i);
      expect(text, file).not.toMatch(/\[Claude lamp\]/);
    }
  });
});
