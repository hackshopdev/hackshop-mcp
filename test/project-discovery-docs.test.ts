import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { benchProjects } from "../site/lib/bench-projects";
import { loadCoreContext } from "../site/lib/mcp/context";
import { executeCoreTool } from "../src/core/tools.js";

it("links both current project briefs from each agent entry point", () => {
  for (const filename of ["llms.txt", "agents.md"]) {
    const doc = readFileSync("site/public/" + filename, "utf8");
    for (const { slug } of benchProjects) expect(doc).toContain("/reverse-engineering/" + slug + "/brief");
  }
});

it("runs the exact project search example published in agents.md", () => {
  const doc = readFileSync("site/public/agents.md", "utf8");
  const examples = [...doc.matchAll(/```json\n([^\x60]+)\n```/g)].map(match => JSON.parse(match[1]));
  const call = examples.find(example => example.method === "tools/call" && example.params?.name === "find_reverse_engineering_examples");
  expect(call).toBeDefined();
  const result = executeCoreTool(call.params.name, call.params.arguments, loadCoreContext());
  expect(result).toHaveProperty("output");
  expect(JSON.stringify(result)).toContain("m5stack-stopwatch-bench-counter");
});

it("makes both proof-backed projects reachable from their homepage cards", async () => {
  const { BenchProjectLinks } = await import("../site/components/bench/BenchProjectLinks");
  const { renderToStaticMarkup } = await import("../site/node_modules/react-dom/server");
  for (const locale of ["en", "ja"] as const) {
    const html = renderToStaticMarkup(BenchProjectLinks({ locale }));
    for (const { slug } of benchProjects) {
      expect(html).toContain('href="' + (locale === "ja" ? "/ja" : "") + "/reverse-engineering/" + slug + '"');
    }
  }
});
