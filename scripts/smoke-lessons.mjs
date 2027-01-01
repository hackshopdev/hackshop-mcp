// From the repository root, run node scripts/smoke-lessons.mjs after npm run
// build. Pass --source to exercise the same stdio entry via tsx before a build.
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const source = process.argv.includes("--source");
const server = source ? "src/server.ts" : "dist/server.js";
const transport = new StdioClientTransport({
  command: process.execPath,
  args: source ? ["--import", "tsx", server] : [server],
  env: { DO_NOT_TRACK: "1", HACKSHOP_TELEMETRY: "0", HACKSHOP_PROBE_SAMPLING: "0" },
});
const client = new Client({ name: "hackshop-lessons-smoke", version: "1.0" });
const halo = "brilliant-labs-halo";
const adv = "m5stack-cardputer-adv";
const v11 = "m5stack-cardputer-v1-1";
const pi = "raspberry-pi-4b";

async function call(name, args) {
  const result = await client.callTool({ name, arguments: args });
  assert.ok(!result.isError, name + " returned a tool error");
  assert.ok(result.structuredContent, name + " did not return structured content");
  return result.structuredContent;
}

try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  for (const name of ["search_hardware", "compare_hardware", "get_build_plan"]) {
    assert.ok(tools.some(tool => tool.name === name), name + " is missing from tools/list");
  }
  const { matches } = await call("search_hardware", { has_lesson: true });
  const planned = [adv, pi, "raspberry-pi-5", "raspberry-pi-zero-2w", "m5stack-stackchan", "m5stack-stopwatch"];
  const practice = await call("search_hardware", { has_lesson: true, has_build: false });
  assert.ok(practice.matches.some(row => row.id === halo && row.support === "reference"));
  for (const id of [...planned, halo]) {
    const item = matches.find(match => match.id === id);
    assert.ok(item?.urls.lesson && item.urls.lesson_ja, id + " needs both lesson links");
    const uri = "hackshop://directory/" + id;
    const { contents } = await client.readResource({ uri });
    const { lesson, lesson_evidence: evidence } = JSON.parse(contents[0].text);
    assert.equal(lesson.device_id, id);
    assert.equal(lesson.kind, "simulation");
    assert.equal(evidence.hackshop_hardware_test, false);
    assert.equal(lesson.page_url, item.urls.lesson);
    assert.equal(lesson.page_url_ja, item.urls.lesson_ja);
    assert.ok(lesson.steps.length >= 3 && lesson.steps.every(step => step.en && step.ja));
    if (id === halo) {
      assert.equal(item.has_build, false);
      assert.equal(evidence.kind, "manufacturer_reference");
      assert.ok(lesson.guide_url.endsWith("/models/brilliant-labs-halo#drawing=microdisplay"));
      const denied = await client.callTool({ name: "get_build_plan", arguments: { device_id: id } });
      assert.equal(denied.isError, true);
      assert.equal(denied.structuredContent.error_kind, "unknown_device");
      assert.equal(denied.structuredContent.try_instead, "search_hardware " + JSON.stringify({ id }));
      const { devices } = await call("compare_hardware", { ids: [id] });
      assert.deepEqual(devices[0].lesson, lesson);
      assert.equal(devices[0].urls.plan, null);
      assert.equal(devices[0].comparison.estimated_total_usd, null);
      continue;
    }
    assert.equal(item.has_build, true);
    const plan = await call("get_build_plan", { device_id: id });
    assert.deepEqual(plan.lesson, lesson);
    assert.deepEqual(plan.lesson_evidence, evidence);
  }
  const { devices } = await call("compare_hardware", { ids: [adv, v11, pi], owned: [pi] });
  assert.deepEqual(devices.map(device => device.id), [adv, v11, pi]);
  assert.equal(devices[1].support, "reference");
  assert.equal(devices[1].lesson, null);
  assert.equal(devices[1].comparison.estimated_total_usd, null);
  assert.equal(devices[2].comparison.items[0].owned, true);
  const bad = await client.callTool({ name: "get_build_plan", arguments: { device_id: "K151-R" } });
  assert.equal(bad.isError, true);
  assert.equal(bad.structuredContent.error_kind, "unknown_device");
  console.log(server, "OK ·", tools.length, "tools ·", planned.length, "bilingual plans and resources · reference-only Halo simulation · comparison and revision guards");
} finally {
  await client.close();
}
