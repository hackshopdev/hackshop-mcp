import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as directory from "../src/core/directory.js";
import {
  directoryDetail, directoryInputSchema, directoryQuery, searchDirectory,
} from "../src/core/directory-query.js";
import { featureKey, featureLabel } from "../site/lib/directory-labels";
import { directoryReference } from "../src/core/directory-reference.js";
import { readCoreResource } from "../src/core/resources.js";
import { executeCoreTool } from "../src/core/tools.js";
import { createToolRunner } from "../src/server.js";
import { GET as search, OPTIONS } from "../site/app/api/directory/route";
import { GET as product } from "../site/app/api/directory/[id]/route";
import { GET as dataset } from "../site/app/directory.json/route";
import { GET as markdown } from "../site/app/directory.md/route";
import { POST as hosted } from "../site/app/mcp/route";
import { GET as plan } from "../site/app/api/plan/route";
import * as siteDirectory from "../site/lib/core/directory";
import { loadCoreContext } from "../site/lib/mcp/context";

const capture = vi.hoisted(() => vi.fn());
vi.mock("../site/lib/serverAnalytics", async (original) => ({
  ...(await original<object>()), captureServerEvent: capture,
}));

const ctx = loadCoreContext();
const entries = directory.directoryEntries();
const base = "https://www.hackshop.dev/api/directory";
const device = entries.find((entry) => entry.id === "m5stack-sticks3")!;
const reference: directory.DirectoryEntry = {
  ...device,
  id: "m5stack-sticks3-x", name: "M5Stack StickS3 X", chip: "ESP32-S3",
  form: "clip", features: ["camera", "mic", "bt"], repos: [],
  priceKind: "unknown", priceUsd: null, priceMaxUsd: null, support: "reference",
  hasExploded: false, hasModel: false,
  urls: {
    profile: "https://www.hackshop.dev/devices/m5stack-sticks3-x",
    profileJa: "https://www.hackshop.dev/ja/devices/m5stack-sticks3-x",
    gallery: null, model: null, rotation: null, exploded: null, drawing: null, build: null, plan: null,
  },
};

function detail(id: string, query = "") {
  return product(new Request(base + "/" + id + query), { params: Promise.resolve({ id }) });
}

async function rpc(method: string, params: Record<string, unknown>) {
  const response = await hosted(new Request("https://www.hackshop.dev/mcp?qa=1", {
    method: "POST",
    headers: { accept: "application/json, text/event-stream", "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }));
  expect(response.status).toBe(200);
  return response.json();
}

afterEach(() => {
  vi.restoreAllMocks();
  capture.mockClear();
});

describe("public directory API", () => {
  it("exports the same bilingual records, image URLs and applicable model credits as the standalone server", async () => {
    const response = dataset();
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const data = await response.json();
    expect(data.total).toBe(entries.length);
    expect(data.devices).toEqual(entries.map(directoryDetail));
    expect(data.devices.find((item: {id:string}) => item.id === "home-assistant-voice-pe").model_credit.text.en).toContain("CC BY");
    expect(await markdown().text()).toContain("/directory.json");
    for (const item of data.devices) {
      expect(new URL(item.urls.image).origin).toEqual("https://www.hackshop.dev");
      expect(readFileSync("site/public" + new URL(item.urls.image).pathname).length).toBeGreaterThan(100);
    }
  });
  it("pages through every entry exactly once and keeps links on Hackshop", async () => {
    expect(OPTIONS().headers.get("access-control-allow-methods")).toBe("GET, HEAD, OPTIONS");
    expect((await search(new Request(base)).json()).limit).toBe(20);
    const seen: string[] = [];
    let url: string | null = "https://example.invalid/api/directory?qa=1&limit=23";
    for (let page = 0; url && page <= Math.ceil(entries.length / 23); page++) {
      const response = search(new Request(url));
      expect(response.status).toBe(200);
      expect(response.headers.get("access-control-allow-origin")).toBe("*");
      const result = await response.json();
      expect(result).toMatchObject({ total: entries.length, offset: seen.length, currency: "USD" });
      seen.push(...result.matches.map((match: { id: string }) => match.id));
      url = result.next_url;
      if (url) {
        expect(url.startsWith(base + "?")).toBe(true);
        expect(response.headers.get("link")).toContain("<" + url + '>; rel="next"');
        expect(new URL(url).searchParams.get("offset")).toBe(String(result.next_offset));
      } else expect(result.next_offset).toBeNull();
    }
    expect(url).toBeNull();
    expect(seen.sort()).toEqual(entries.map((item) => item.id).sort());
    expect(new Set(seen).size).toBe(entries.length);
  });

  it("checks every product, localized Markdown, model availability and reference boundaries", async () => {
    const guide = await markdown().text();
    expect(guide).toContain(entries.length + " devices");
    for (const item of entries) {
      expect(guide).toContain("\n" + item.id + " | ");
      const json = await (await detail(item.id + ".json")).json();
      expect(json).toEqual(directoryDetail(item));
      expect(Boolean(json.urls.plan)).toBe(item.support === "build");
      expect(Boolean(json.urls.model)).toBe(item.hasModel);
      expect(Boolean(json.urls.exploded)).toBe(item.hasExploded);
      expect(json.urls.json).toBe(base + "/" + item.id + ".json");
      expect(json.urls.markdown).toBe(base + "/" + item.id + ".md");
      const md = await detail(item.id + ".md");
      expect(md.headers.get("content-type")).toContain("text/markdown");
      const text = await md.text();
      for (const { note } of item.repos) {
        if (!note) continue;
        expect(note.en.length).toBeGreaterThan(0);
        expect(note.ja).toMatch(/[ぁ-んァ-ヶ一-龠]/);
        expect(text).toContain(note.en);
        expect(text).toContain(note.ja);
      }
      for (const value of [item.name, item.summary.ja, item.firstStep.en, item.urls.profileJa, ...item.repos.map(({ url }) => url)]) {
        expect(text).toContain(value);
      }
    }
    expect(await (await detail(device.id, "?qa=1")).json()).toEqual(directoryDetail(device));
  });

  it("offers only playable rotations, including the counter with its separate GLB path", async () => {
    const dataset = entries.map(directoryDetail);
    const clips = dataset.filter(d => d.has_rotation);
    expect(clips.map(d => d.id)).toEqual(entries.filter(d => d.support === "build").map(d => d.id));
    for (const d of clips) {
      const path = "/renders/" + d.id + "/turntable.mp4";
      expect(d.urls.rotation).toBe("https://www.hackshop.dev" + path);
      expect(readFileSync("site/public" + path).toString("ascii", 4, 8)).toBe("ftyp");
    }
    const clip = "https://www.hackshop.dev/renders/m5stack-stopwatch/turntable.mp4";
    expect(await (await detail("m5stack-stopwatch.md")).text()).toContain(clip);
    expect(await (await detail("brilliant-labs-halo.md")).text()).not.toContain("turntable.mp4");
    expect(dataset.find(d => d.id === "brilliant-labs-halo")?.urls.rotation).toBeNull();
    expect(await markdown().text()).toContain("has_rotation");
  });

  it("filters featured rotations consistently in the public API and both MCP tools", async () => {
    const run = createToolRunner({ devices: ctx.catalog, platforms: ctx.platforms });
    for (const flag of [true, false]) {
      const args = { has_rotation: flag, limit: 4 };
      const page = await search(new Request(base + "?has_rotation=" + flag + "&limit=4")).json();
      const result = (await rpc("tools/call", { name:"search_hardware", arguments:args })).result;
      expect(page.total).toBe(entries.filter(d => (d.support === "build") === flag).length);
      expect(page.matches).toHaveLength(4);
      for (const record of page.matches) expect(record.has_rotation).toBe(flag);
      expect(result.structuredContent).toEqual((await run("search_hardware",args)).out);
      expect(result.structuredContent.matches).toEqual(page.matches);
    }
    expect(search(new Request(base + "?has_rotation=some")).status).toBe(400);
  });

  it("combines Japanese keywords, brand, features, support, price and both model types", async () => {
    const q = new URLSearchParams({
      q: "マイク StickS3", brand: "m5STACK", feature: "microphone,speaker",
      has_build: "true", has_repository: "true", has_model: "true", has_exploded: "true",
      price_min: String(device.priceUsd), price_max: String(device.priceUsd), currency: "USD",
    });
    const page = await search(new Request(base + "?" + q)).json();
    expect(page.matches.map((item: { id: string }) => item.id)).toContain(device.id);
    expect((await search(new Request(base + "?q=絶対に存在しない機材123")).json()).matches).toEqual([]);
  });

  it("normalizes chip and feature aliases, handles unknown prices last and preserves real zeroes", () => {
    const free: directory.DirectoryEntry = { ...device, id: "free", priceUsd: 0, priceMaxUsd: 0 };
    const run = (filters: object) => searchDirectory(directoryQuery.parse(filters), [reference, device, free]);
    expect(run({ chip: "ESP32S3", form: "clip", feature: "camera,bluetooth", has_repo: false }).matches).toEqual([
      expect.objectContaining({ id: reference.id, has_build: false, price_usd: null }),
    ]);
    expect(run({ feature: "camera,bluetooth,speaker" }).total).toBe(0);
    expect(run({ price_max: 0 }).matches.map((m) => m.id)).toEqual(["free"]);
    expect(run({ price_min: 0 }).total).toBe(2);
    for (const sort of ["price_asc", "price_desc"]) {
      expect(run({ sort }).matches.at(-1)?.id).toBe(reference.id);
    }
    expect(run({ offset: 999 })).toMatchObject({ matches: [], next_offset: null, total: 3 });
  });

  it.each([
    "limit=0", "limit=101", "limit=1.5", "offset=-1", "price_max=", "price_min=1e2",
    "price_min=100&price_max=2", "sort=private-value", "currency=private-value",
    "q=one&query=two", "q=one&q=two", "feature=mic,,camera", "has_build=0",
    "has_repo=true&has_repository=true", "has_repo=false&has_repo=true", "unknown=private-value",
    "__proto__=private-value", "constructor=private-value", "q=" + "a".repeat(201),
  ])("rejects invalid filters without silently widening results (%s)", async (query) => {
    const response = search(new Request(base + "?" + query));
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toContain("private-value");
  });

  it("does not echo unknown profile IDs or return a nearby model", async () => {
    const response = await detail("private-value.json");
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("private-value");
    expect((await detail(device.id, "?chip=x")).status).toBe(400);
  });
});

describe("API, local and hosted MCP directory contract", () => {
  it("keeps OpenAPI parameters synchronized with the MCP tool", () => {
    const spec = JSON.parse(readFileSync("site/public/openapi.json", "utf8"));
    const params = spec.paths["/api/directory"].get.parameters;
    expect(params.map(({ name }: { name: string }) => name)).toEqual(Object.keys(directoryInputSchema.properties));
    for (const { name, description, schema } of params) {
      expect({ ...schema, ...(description ? { description } : {}) }).toEqual(
        directoryInputSchema.properties[name as keyof typeof directoryInputSchema.properties],
      );
    }
  });

  it("preserves the same corrective suggestion in hosted and standalone tool errors", async () => {
    const run = createToolRunner({ devices: ctx.catalog, platforms: ctx.platforms });
    const params = { name: "get_build_plan", arguments: { device_id: "omi-pendant" } };
    const local = await run(params.name, params.arguments);
    const hostedError = (await rpc("tools/call", params)).result;
    expect(local.isError).toBe(true);
    expect(hostedError.isError).toBe(true);
    expect(local.out).toMatchObject({ error_kind: "unknown_device", try_instead: expect.stringContaining("search_hardware") });
    expect(hostedError.structuredContent).toEqual(local.out);
  });

  it("returns identical data via HTTP, stdio and hosted search and resources", async () => {
    const run = createToolRunner({ devices: ctx.catalog, platforms: ctx.platforms });
    const params = { name: "search_hardware", arguments: { id: device.id } };
    const local = await run(params.name, params.arguments);
    const result = (await rpc("tools/call", params)).result;
    expect(result.structuredContent).toEqual(local.out);
    expect(result.structuredContent.matches).toEqual([directoryDetail(device)]);
    const api = await search(new Request(base + "?id=" + device.id)).json();
    expect(api).toEqual({ ...result.structuredContent, next_url: null });
    const uri = result.structuredContent.matches[0].urls.resource;
    const hostedRecord = (await rpc("resources/read", { uri })).result.contents[0];
    expect(hostedRecord).toEqual(readCoreResource(uri, ctx));
    expect(JSON.parse(hostedRecord.text)).toEqual(directoryDetail(device));
    const guide = readCoreResource("hackshop://directory", ctx);
    expect(guide?.text).toEqual(await markdown().text());
    const missing = await rpc("resources/read", { uri: "hackshop://directory/no-such-id" });
    expect(missing.error).toMatchObject({ code: -32002 });
    expect(missing.error.message).toContain("search_hardware");
  });

  it("keeps raw query text out of MCP telemetry and enforces strict arguments", async () => {
    const secret = "private proposal about a robot xyz";
    const out = await rpc("tools/call", { name: "search_hardware", arguments: { q: secret } });
    expect(out.result.structuredContent.total).toBe(0);
    expect(capture).toHaveBeenCalled();
    expect(JSON.stringify(capture.mock.calls)).not.toContain(secret);
    const wrong = executeCoreTool("search_hardware", { has_repo: "false" }, ctx);
    expect(wrong).toMatchObject({ isError: true, error_kind: "invalid_input", invalid_fields: ["has_repo"] });
  });

  it("matches parenthesized and Japanese names without erasing revision digits", () => {
    const fixture = { ...reference, id: "example-jp-v43", name: "電装計 4.3 (改)" };
    vi.spyOn(directory, "directoryEntries").mockReturnValue([...entries, fixture]);
    expect(directoryReference("私の電装計 ４.３（改）で音声操作したい", true)?.id).toBe(fixture.id);
    expect(directoryReference("Try 電装計 4.3 (改).", true)?.id).toBe(fixture.id);
    for (const other of ["43", "4.31", "4.3+", "4 3"]) {
      expect(directoryReference("電装計 " + other + " (改)で音声操作したい", true)).toBeUndefined();
    }
  });

  it("keeps each published reference out of build and firmware handoffs", () => {
    const references = entries.filter((entry) => entry.support === "reference");
    expect(references.length).toBeGreaterThan(0);
    for (const item of references) {
      expect(directoryReference("a voice assistant using " + item.id, true)?.id, item.id).toBe(item.id);
      expect(directoryReference(item.name + "で音声操作したい", true)?.id, item.name).toBe(item.id);
      expect(executeCoreTool("get_build_plan", { device_id: item.id }, ctx)).toMatchObject({
        isError: true, error_kind: "unknown_device", text: expect.stringContaining(item.id),
      });
      expect(readCoreResource("hackshop://build/" + item.id, ctx)).toBeNull();
      expect(item.urls.plan).toBeNull();
    }
  });

  it("uses the same feature aliases and Japanese labels as the website", () => {
    const tags = new Set(entries.flatMap((entry) => entry.features));
    for (const tag of tags) {
      const key = featureKey(tag);
      const expected = entries.filter((entry) => entry.features.some((value) => featureKey(value) === key)).length;
      for (const term of new Set([tag, featureLabel(tag, "en"), featureLabel(tag, "ja")])) {
        const result = searchDirectory(directoryQuery.parse({ feature: term, limit: 1 }));
        expect(result.total, term).toBe(expected);
      }
    }
  });

  it("distinguishes touch sensors from screen input and recognizes Japanese form names", () => {
    const touch = searchDirectory(directoryQuery.parse({ feature: "touchscreen", limit: 100 }));
    expect(touch.total).toBeGreaterThan(0);
    expect(touch.matches.every((match) => match.features.includes("touchscreen"))).toBe(true);
    const glasses = searchDirectory(directoryQuery.parse({ q: "スマートグラス", form: "glasses" }));
    expect(glasses.total).toBe(entries.filter((item) => item.form === "glasses").length);
    expect(glasses.total).toBeGreaterThan(0);
  });

  it("blocks a nearby build and unrelated instructions for a precise reference model", async () => {
    vi.spyOn(directory, "directoryEntries").mockReturnValue([...entries, reference]);
    vi.spyOn(siteDirectory, "directoryEntries").mockReturnValue([...entries, reference]);
    for (const value of [reference.id, reference.name]) {
      const blocked = executeCoreTool("get_build_plan", { device_id: value }, ctx);
      expect(blocked).toMatchObject({ isError: true, error_kind: "unknown_device", try_instead: expect.stringContaining("search_hardware") });
      const assessed = executeCoreTool("assess_hackability", { device_name: value }, ctx);
      expect(assessed).toMatchObject({ output: { found: false, message: expect.stringContaining(reference.id) } });
      const query = new URLSearchParams({ idea: "desk voice assistant for " + value, qa: "1" });
      const result = await (await plan(new Request("https://www.hackshop.dev/api/plan?" + query))).json();
      expect(result.fit).toBe("none");
      expect(result.warnings[0]).toContain(reference.id);
      expect(result.requested_board).toBeUndefined();
      expect(result.next_call).toBeUndefined();
      expect(result.picks.length).toBeGreaterThan(0);
      expect(result.next_steps[0]).toContain(reference.urls.profile);
    }
    const alternative = executeCoreTool("plan_gadget", { idea: "Voice alternatives to " + reference.id }, ctx);
    expect(JSON.stringify(alternative)).not.toContain("is a reference entry");
  });
});
