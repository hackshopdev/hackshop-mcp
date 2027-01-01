import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { directoryEntries } from "../src/core/directory.js";
import { directoryDetail, directoryQuery, searchDirectory } from "../src/core/directory-query.js";
import { compareHardware, compareHardwareQuery } from "../src/core/directory-compare.js";
import { LESSON_DEVICE_IDS, lessonForDevice, lessonPath } from "../src/core/hardware-lessons.js";
import { directoryEntryMarkdown } from "../src/core/directory-markdown.js";
import { executeCoreTool } from "../src/core/tools.js";
import { readCoreResource } from "../src/core/resources.js";
import { createToolRunner } from "../src/server.js";
import { PURCHASE_POLICY } from "../src/build-plan/index.js";
import { loadCoreContext } from "../site/lib/mcp/context";
import { buildPlanForDevice } from "../site/lib/build-plan-data";
import { GET as planJson } from "../site/app/(en)/build/[deviceId]/plan.json/route";
import { GET as search } from "../site/app/api/directory/route";
import { GET as compare, OPTIONS } from "../site/app/api/directory/compare/route";
import { GET as allParts } from "../site/app/api/directory/parts/route";
import { POST as hosted } from "../site/app/mcp/route";
import { proxy } from "../site/proxy";
import { boardForLesson, publicLessonRoute } from "../site/lib/lessons/paths";

const capture = vi.hoisted(() => vi.fn());
vi.mock("../site/lib/serverAnalytics", async (original) => ({
  ...(await original<object>()), captureServerEvent: capture,
}));

const origin = "https://www.hackshop.dev";
const api = origin + "/api/directory";
const ctx = loadCoreContext();
const run = createToolRunner({ devices: ctx.catalog, platforms: ctx.platforms });
const all = directoryEntries();
const halo = "brilliant-labs-halo";
const references = ["m5stack-cardputer-v1-1", "m5stack-core2-v1-1", "brilliant-labs-frame"];
const plannedIds = [
  "raspberry-pi-zero-2w", "raspberry-pi-4b", "raspberry-pi-5", "m5stack-cardputer-adv", "m5stack-stackchan", "m5stack-stopwatch",
];
const lessonIds = [...plannedIds, halo];
const id4b = "raspberry-pi-4b";
const adv = "m5stack-cardputer-adv";
const v11 = "m5stack-cardputer-v1-1";
const compareRequest = (ids: string[]) => compare(new Request(api + "/compare?ids=" + ids.join(",")));

async function rpc(method: string, params: Record<string, unknown>) {
  const response = await hosted(new Request(origin + "/mcp?qa=1", {
    method: "POST",
    headers: { accept: "application/json, text/event-stream", "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }));
  expect(response.status).toBe(200);
  return (await response.json()).result;
}

afterEach(() => { capture.mockClear(); });

describe("Bilingual lesson parity across exact hardware records and plans", () => {
  it("filters the same seven exact models in both MCP transports and the search API", async () => {
    expect(LESSON_DEVICE_IDS).toEqual(lessonIds);
    const args = { has_lesson: true };
    const inventory = await search(new Request(api + "?has_lesson=true")).json();
    const result = await rpc("tools/call", { name: "search_hardware", arguments: args });
    expect(inventory).toEqual({ ...result.structuredContent, next_url: null });
    expect(result.structuredContent).toEqual((await run("search_hardware", args)).out);
    expect(inventory.matches.map((m: {id: string}) => m.id).sort()).toEqual([...lessonIds].sort());
    for (const item of inventory.matches) {
      expect(item).toMatchObject({ has_lesson: true, has_build: item.id !== halo });
      expect(item.urls.lesson).toBe(origin + lessonPath(item.id, "en"));
      expect(item.urls.lesson_ja).toBe(origin + lessonPath(item.id, "ja"));
      expect(item).not.toHaveProperty("lesson_evidence");
    }
    expect(searchDirectory(directoryQuery.parse({ has_lesson: false })).total).toBe(all.length - lessonIds.length);
    const practice = { has_lesson: true, has_build: false };
    const standalone = await search(new Request(api + "?has_lesson=true&has_build=false")).json();
    expect(standalone).toMatchObject({ total: 1, matches: [{ id: halo, support: "reference", has_build: false }] });
    expect(standalone).toEqual({ ...(await run("search_hardware", practice)).out, next_url: null });
    expect(standalone).toEqual({
      ...(await rpc("tools/call", { name: "search_hardware", arguments: practice })).structuredContent,
      next_url: null,
    });
    expect(searchDirectory(directoryQuery.parse({ ...practice, has_build: true })).total).toBe(plannedIds.length);
    expect(search(new Request(api + "?has_lesson=1")).status).toBe(400);
    expect(search(new Request(api + "?has_lesson=true&has_lesson=false")).status).toBe(400);
  });

  it.each(lessonIds)("keeps the exact board and external evidence for %s", async id => {
    const entry = all.find(e => e.id === id)!;
    const detail = directoryDetail(entry);
    const lesson = lessonForDevice(id)!;
    const evidence = detail.lesson_evidence!;
    const md = directoryEntryMarkdown(entry);
    expect(detail.lesson).toEqual(lesson);
    if (id !== halo) expect(detail.model_check?.marking).toBeTruthy();
    expect(lesson).toMatchObject({ device_id: id, kind: "simulation" });
    expect(lesson.steps.length).toBeGreaterThanOrEqual(3);
    expect(evidence.hackshop_hardware_test).toBe(false);
    expect(evidence.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const { publisher, url } of [evidence.demo, evidence.source, evidence.guide]) {
      expect(new URL(url).protocol).toBe("https:");
      expect(md).toContain(publisher);
      expect(md).toContain(url);
    }
    for (const copy of [...lesson.steps, lesson.label, lesson.note, evidence.title, evidence.observation, evidence.conditions, evidence.recovery]) {
      expect(copy.ja).toMatch(/[ぁ-んァ-ヶ一-龠]/);
      expect(copy.en.length).toBeGreaterThan(6);
      expect(md).toContain(copy.en);
      expect(md).toContain(copy.ja);
    }
    for (const locale of ["en", "ja"] as const) {
      const path = lessonPath(id, locale)!;
      expect(publicLessonRoute(path)).toBe(true);
      expect(boardForLesson(lesson.id, new URL(path, origin).searchParams.get("device"))).toBe(id);
      expect(md).toContain(origin + path);
    }
    const uri = "hackshop://directory/" + id;
    expect(JSON.parse((await rpc("resources/read", { uri })).contents[0].text)).toEqual(detail);
    expect(JSON.parse(readCoreResource(uri, ctx)!.text)).toEqual(detail);
    if (id === halo) {
      expect(detail).toMatchObject({
        support: "reference", has_build: false, has_lesson: true, first_example: null,
        urls: { build: null, plan: null }, lesson_evidence: { kind: "manufacturer_reference" },
      });
      const display = detail.diagram?.parts.find(part => part.id === "microdisplay");
      expect(lesson.guide_url).toBe(display?.drawing);
      expect(lesson.guide_url_ja).toBe(display?.drawing_ja);
      expect(lesson.steps[1]?.en).toContain("Print ready");
      expect(lesson.steps[1]?.ja).toContain("印刷完了");
      expect(md).toContain("Manufacturer documentation");
      expect(md).not.toContain("/build/" + id);
      expect(readCoreResource("hackshop://build/" + id, ctx)).toBeNull();
      expect(buildPlanForDevice(id)).toBeNull();
      const [row] = (await compareRequest([id]).json()).devices;
      expect(row).toMatchObject({
        support: "reference", lesson, lesson_evidence: evidence,
        comparison: { scope: "reference", estimated_total_usd: null },
        urls: { plan: null, build: null, build_ja: null },
      });
      return;
    }
    const response = await planJson(new Request(entry.urls.plan!), { params: Promise.resolve({ deviceId: id }) });
    const plan = await response.json();
    const expected = { device_id: id, lesson, lesson_evidence: evidence, comparison_url: detail.urls.comparison };
    expect(plan).toMatchObject(expected);
    expect(plan.agent_brief_md).toContain(lesson.page_url_ja);
    expect(plan.agent_brief_md).toContain(evidence.source.url);
    const params = { name: "get_build_plan", arguments: { device_id: id } };
    expect((await rpc("tools/call", params)).structuredContent).toMatchObject(expected);
    expect((await run(params.name, params.arguments)).out).toMatchObject(expected);
    expect(JSON.parse(readCoreResource("hackshop://build/" + id, ctx)!.text)).toMatchObject(expected);
  });

  it.each([halo, "Brilliant Labs Halo", "Halo", "Halo glasses", "ハロー"])(
    "routes %s to the simulation without suggesting a build plan", async q => {
      expect(searchDirectory(directoryQuery.parse({ q })).matches.map(d => d.id)).toEqual([halo]);
      const params = { name: "get_build_plan", arguments: { device_id: q } };
      const reply = await rpc("tools/call", params);
      expect(reply.isError).toBe(true);
      expect(reply.structuredContent).toEqual((await run(params.name, params.arguments)).out);
      expect(reply.structuredContent).toMatchObject({
        error_kind: "unknown_device",
        try_instead: "search_hardware " + JSON.stringify({ id: halo }),
      });
      const text = JSON.stringify(reply);
      expect(text).toContain(origin + "/lessons/halo");
      expect(text).toContain(origin + "/ja/lessons/halo");
      expect(text).not.toContain("/build/" + halo);
      expect(executeCoreTool("assess_hackability", { device_name: q }, ctx)).toMatchObject({
        output: { found: false, message: expect.stringContaining(halo) },
      });
    },
  );

  it.each(references)("keeps the unsupported model %s separate", id => {
    const entry = all.find(e => e.id === id)!;
    expect(lessonPath(id, "en")).toBeNull();
    expect(lessonForDevice(id)).toBeNull();
    expect(directoryDetail(entry)).toMatchObject({
      has_lesson: false, lesson: null, lesson_evidence: null, has_build: false,
      urls: { lesson: null, lesson_ja: null, plan: null },
    });
    expect(readCoreResource("hackshop://build/" + id, ctx)).toBeNull();
  });

  it.each([
    ["K132-ADV", adv], ["Ｋ１３２－ＡＤＶ", adv], ["M5Stack Cardputer ADV K132-ADV", adv],
    ["ストップウォッチ C152", "m5stack-stopwatch"], ["C152", "m5stack-stopwatch"],
    ["スタックチャン", "m5stack-stackchan"], ["K151", "m5stack-stackchan"],
  ])("takes the same exact model from %s into search, assessment and the build", (q, id) => {
    const found = executeCoreTool("search_hardware", { q, has_lesson: true }, ctx);
    expect(found).toMatchObject({ output: { total: 1, matches: [{ id }] } });
    expect(executeCoreTool("assess_hackability", { device_name: q }, ctx)).toMatchObject({ output: { found:true, device:{ id } } });
    expect(executeCoreTool("get_build_plan", { device_id: q }, ctx)).toMatchObject({ output: { device_id: id, lesson: { device_id: id } } });
  });
  it.each(["Cardputer", "M5Stack Cardputer", "カードピューター"])("asks for a revision before planning %s", q => {
    const found = searchDirectory(directoryQuery.parse({ q }));
    expect(found.matches.map(m => m.id).sort()).toEqual([adv, v11].sort());
    const plan = executeCoreTool("get_build_plan", { device_id: q }, ctx);
    expect(plan).toMatchObject({
      isError: true, error_kind: "ambiguous_device",
      try_instead: "compare_hardware " + JSON.stringify({ ids: [adv, v11] }),
    });
    expect(executeCoreTool("assess_hackability", { device_name: q }, ctx)).toMatchObject({
      output: { found: false, message: expect.stringContaining("K132-V11") },
    });
  });
  it.each(["K132-V11", "K132-ADV2", "K151-R", "C152A", "StopWatch C152-X", "Stack-Chan K151-R", "K132-ADV K132-V11"])(
    "never infers a supported firmware target for %s", device_id => {
      const bad = executeCoreTool("get_build_plan", { device_id }, ctx);
      expect(bad).toMatchObject({ isError: true, error_kind: "unknown_device" });
      if (device_id === "K132-V11") expect(bad).toMatchObject({ try_instead: expect.stringContaining(v11) });
    },
  );
});

describe("Read-only, model-specific hardware comparisons", () => {
  it.each([
    [[adv, v11]], [[id4b, "raspberry-pi-zero-2w", "raspberry-pi-5"]], [["m5stack-stopwatch", "m5stack-stackchan"]],
    [["brilliant-labs-halo"]], [["waveshare-esp32-s3-touch-amoled-1-75c", "waveshare-esp32-s3-touch-amoled-1-75"]],
  ])("returns the same ordered records in HTTP, stdio and hosted MCP for %j", async ids => {
    const result = await rpc("tools/call", { name:"compare_hardware", arguments:{ ids } });
    const page = await compareRequest(ids).json();
    expect(page).toEqual(result.structuredContent);
    expect(page).toEqual((await run("compare_hardware", { ids })).out);
    expect(page.purchase_policy).toBe(PURCHASE_POLICY);
    expect(page.devices.map((d: {id:string}) => d.id)).toEqual(ids);
    expect(page.page_url_ja).toBe(origin + "/ja/gadgets#" + (ids.length === 1 ? "view=" : "compare=") + ids.join(","));
    for (const item of page.devices) {
      expect(item.comparison.device_id).toBe(item.id);
      expect(item.comparison.items.every((part:{owned:boolean}) => !part.owned)).toBe(true);
      if (item.support === "reference") {
        expect(item.comparison).toMatchObject({scope:"reference", estimated_total_usd:null});
        expect(item.urls).toMatchObject({plan:null,build:null,build_ja:null});
      }
    }
  });

  it("never uses a full price for an incomplete, board-only or reference comparison", async () => {
    const { devices } = await allParts().json();
    expect(devices.map((d: {device_id:string}) => d.device_id)).toEqual(all.map(d => d.id));
    for (const device of devices) {
      const summary = compareHardware({ ids: [device.device_id] }, buildPlanForDevice);
      if ("isError" in summary && summary.isError) throw Error(summary.text);
      expect(summary.devices[0]?.comparison).toEqual(device);
      expect(device.items.every((part: { quantity: number }) => Number.isInteger(part.quantity) && part.quantity > 0)).toBe(true);
      if (device.unpriced_missing || device.scope !== "listed_parts") expect(device.estimated_total_usd).toBeNull();
      if (device.japan_unpriced_missing || device.scope !== "listed_parts") expect(device.japan_estimated_total_jpy).toBeNull();
      for (const part of device.items) {
        expect(part.owned).toBe(false);
        expect(compareHardwareQuery.safeParse({ ids: [device.device_id], owned:[part.ownership_key] }).success).toBe(true);
      }
    }
  });
  it("recalculates only the selected owned items, without persisting or logging them", async () => {
    const ids = [id4b, "raspberry-pi-5"];
    const page = await compareRequest(ids).json();
    const item = page.devices[0].comparison.items[1];
    const args = { ids, owned: [id4b, item.ownership_key] };
    const response = await rpc("tools/call", { name: "compare_hardware", arguments: args });
    const result = response.structuredContent;
    expect(result).toEqual((await run("compare_hardware", args)).out);
    expect(result.devices[0].comparison.items[0].owned).toBe(true);
    expect(result.devices[0].comparison.items[1].owned).toBe(true);
    expect(result.devices[1]).toEqual(page.devices[1]);
    expect(result.page_url).toBe(page.page_url);
    expect(await compareRequest(ids).json()).toEqual(page);
    expect(capture).toHaveBeenCalled();
    expect(JSON.stringify(capture.mock.calls)).not.toContain(item.ownership_key);
  });
  it.each([
    ["",400], ["ids=",400], ["ids=a,b,c,d",400], ["ids=,abc",400], ["ids="+adv+","+adv,400], ["ids="+adv+"&ids="+v11,400],
    ["ids="+adv+"&owned=private-value",400],["ids="+adv+",private-value",404], ["ids=private-value",404],
  ] as const)("rejects malformed or unknown selections without reflecting values (%s)", async (query, status) => {
    const response = compare(new Request(api + "/compare?" + query));
    expect(response.status).toBe(status);
    expect(await response.text()).not.toContain("private-value");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("preserves QA isolation, CORS and normal query validation", async () => {
    const res = compare(new Request(api + "/compare?ids=" + adv + "&pb_traffic_type=qa&pb_qa_run=lesson"));
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(OPTIONS().status).toBe(204);
    expect(await res.json()).toEqual(await compareRequest([adv]).json());
    const bad = await rpc("tools/call", { name:"compare_hardware", arguments:{ ids: [adv], owned:["private-value"] } });
    expect(bad.structuredContent).toMatchObject({ error_kind:"invalid_input", invalid_fields:["owned"] });
    expect(JSON.stringify(bad)).not.toContain("private-value");
    expect(JSON.stringify(capture.mock.calls)).not.toContain("private-value");
    expect((await run("compare_hardware", { ids:[adv, "private-value"] })).out).toMatchObject({error_kind:"unknown_device"});
  });
  it("counts the two public routes separately without recording requests from the site or private selections", () => {
    const read = (path: string, headers: Record<string, string>) => {
      const url = api + path;
      const req = Object.assign(new Request(url, { headers }), { nextUrl: new URL(url), cookies: new Map() });
      proxy(req, { waitUntil: vi.fn() });
    };
    for (const route of ["/compare", "/parts"]) {
      read(route, { "x-hackshop-surface": "directory-sheet" });
      for (const optOut of ["dnt", "sec-gpc", "x-hackshop-opt-out"]) read(route, { [optOut]: "1" });
    }
    expect(capture).not.toHaveBeenCalled();
    read("/parts", { "x-hackshop-qa": "1" });
    read("/compare?ids=private-value", { "x-hackshop-qa": "1" });
    read("/private-value.json", { "x-hackshop-qa": "1" });
    read("/private-value.md", { "x-hackshop-qa": "1" });
    expect(capture.mock.calls.map(([event]) => event.properties)).toMatchObject(
      ["parts", "compare", "{id}.json", "{id}.md"].map(route => ({
        path: "/api/directory/" + route, qa_traffic: true, is_internal: true, pb_traffic_type: "qa",
      })),
    );
    expect(JSON.stringify(capture.mock.calls)).not.toContain("private-value");
  });

  it("documents the public comparison and lesson records in both discovery paths", () => {
    const spec = JSON.parse(readFileSync("site/public/openapi.json", "utf8"));
    for (const route of ["/api/directory/compare", "/api/directory/parts"]) expect(spec.paths[route].get.responses["200"]).toBeDefined();
    for (const key of ["HardwareLesson", "LessonEvidence", "HardwareComparison", "ComparisonPart"]) expect(spec.components.schemas[key]).toBeDefined();
    expect(spec.components.schemas.HardwareLesson.properties.id.enum).toContain("halo");
    expect(spec.components.schemas.LessonEvidence.properties.kind.enum).toContain("manufacturer_reference");
    for (const file of ["llms.txt", "agents.md", ".well-known/mcp.json", ".well-known/mcp/server-card.json"]) {
      const text = readFileSync("site/public/" + file, "utf8");
      for (const term of ["compare_hardware", "/lessons", "/ja/lessons"]) expect(text).toContain(term);
    }
  });
});
