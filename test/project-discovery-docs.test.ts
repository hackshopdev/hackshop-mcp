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

it("gets the C152 board checks and counter sketch with the published two-call recipe", async () => {
  const { readCoreResource } = await import("../src/core/resources.js");
  const doc = readFileSync("site/public/agents.md", "utf8");
  const requests = [...doc.matchAll(/```json\n([^`]+)\n```/g)].map(match => JSON.parse(match[1]));
  const board = requests.find(call => call.params?.name === "get_build_plan");
  const brief = requests.find(call => call.params?.uri === "hackshop://bench/counter/brief");
  expect(board?.params.arguments).toEqual({ device_id: "m5stack-stopwatch" });
  expect(brief?.method).toBe("resources/read");
  const ctx = loadCoreContext();
  const plan = executeCoreTool(board.params.name, board.params.arguments, ctx);
  expect(plan).toHaveProperty("output.device_id", "m5stack-stopwatch");
  const project = readCoreResource(brief.params.uri, ctx);
  expect(project?.text).toContain("/bench/counter/BenchCounter.ino");
  expect(project?.text).toContain("0 → 1 → 2 → 1");
});
