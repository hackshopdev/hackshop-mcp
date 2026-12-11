import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { StopwatchProjects } from "../site/components/stopwatch/StopwatchProjects";

vi.mock("@/components/StartBuildButton", () => ({
  StartBuildButton: ({ source, label }: { source: string; label: string }) =>
    createElement("button", { "data-build-source": source }, label),
}));

it("renders three independently linkable projects, their sources and hardware evidence before hydration", () => {
  const html = renderToStaticMarkup(createElement(StopwatchProjects));
  const sources = [
    ["counter", "/bench/counter/BenchCounter.ino", "コンパイル確認済み"],
    ["trackpad", "https://github.com/hawkymisc/m5watch-trackpad/blob/main/README.ja.md", "CST820"],
    ["globe", "https://github.com/tsukurugakari/Cyber-Watch/blob/main/INSTALL.md", "CST9217"],
  ];
  for (const [id, source, evidence] of sources) {
    const card = html.match(new RegExp(`<article id="project-${id}".*?</article>`))?.[0];
    expect(card).toBeDefined();
    expect(card).toContain(`href="${source}"`);
    expect(card).toContain(evidence);
    if (id === "counter") expect(card).toContain('data-build-source="m5stack-stopwatch-bench-counter"');
    expect(card).toContain("PCで続けるリンクをコピー");
    const image = `/renders/m5stack-stopwatch/projects/${id}.webp`;
    expect(card).toContain(`src="${image}"`);
    expect(readFileSync("site/public" + image).subarray(8, 12).toString()).toBe("WEBP");
  }
});
