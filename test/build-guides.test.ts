import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import { BUILD_GUIDE_FILES, loadBuildGuides } from "../src/build-guides/load.js";
import {
  BuildGuideCatalog,
  findBuildGuides,
  matchBuildGuides,
  type BuildGuideEntry,
} from "../src/core/build-guides.js";
import { proposeHardware } from "../src/tools/propose_hardware.js";
import { guides, copyFor } from "../site/lib/robot-guides";
import { guideHardware } from "../site/lib/robot-guides/related";
import { POST } from "../site/app/mcp/route";

const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")));
const runTool = createToolRunner({ devices, platforms });
const SITE = "https://www.hackshop.dev";
const COMMUNITY_COUNT = 44;
// Six robot guides, the Sticky Calendar and eight Conjure Anything printable kits.
const HACKSHOP_COUNT = 15;

async function rpc(method: string, params?: unknown) {
  const response = await POST(new Request(`${SITE}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }));
  expect(response.status).toBeLessThan(500);
  return response.json();
}

describe("build-guides.json", () => {
  const entries = loadBuildGuides();

  it("lists exactly the six published guides with their site titles and hardware", () => {
    expect(BUILD_GUIDE_FILES).toEqual(["build-guides.json", "community-builds.json"]);
    // The robot guides; the Sticky Calendar firmware guide is checked in sticky-calendar.test.ts.
    const hackshop = entries.filter((entry) => entry.kind === "hackshop_guide" && entry.url.startsWith("/guides/"));
    expect(hackshop.map((entry) => entry.id).sort()).toEqual(guides.map((guide) => guide.slug).sort());
    for (const entry of hackshop) {
      const guide = guides.find((candidate) => candidate.slug === entry.id)!;
      expect(entry.title).toBe(copyFor(guide, "en").title);
      expect(entry.subject).toBe(copyFor(guide, "en").subject);
      expect(entry.url).toBe(`/guides/${entry.id}`);
      // Every guide is a digital prototype; the data can't say otherwise.
      expect(guide.proof.maturity).toBe("digital-prototype");
      expect(entry.status).toBe("digital_prototype");
      expect(entry.device_ids).toEqual(guideHardware.find((hardware) => hardware.slug === entry.id)?.devices);
      for (const id of entry.device_ids) expect(devices.some((device) => device.id === id), id).toBe(true);
    }
  });

  it("requires project_url, license, evidence and safety_notes on community builds", () => {
    const community = {
      id: "example-mower",
      kind: "community_build",
      title: "Open-source robot mower",
      summary: "A GPS robot mower.",
      keywords: ["mower"],
    };
    expect(BuildGuideCatalog.safeParse([community]).success).toBe(false);
    const parsed = BuildGuideCatalog.parse([{
      ...community,
      project_url: "https://example.org/mower",
      license: "GPL-3.0",
      evidence: "Documented build with photos by its author.",
      safety_notes: ["Blades: disconnect the battery before maintenance."],
    }]);
    expect(parsed[0]).toMatchObject({ status: "community_project", keywords_ja: [], needs: [] });
    expect(BuildGuideCatalog.safeParse([entries[0], entries[0]]).success).toBe(false);
  });

  it("ranks Hackshop guides before community builds on an equal match", () => {
    const community: BuildGuideEntry = BuildGuideCatalog.parse([{
      id: "community-scanner",
      kind: "community_build",
      title: "Community 3D scanner",
      summary: "A turntable scanner.",
      keywords: ["3d scanner"],
      project_url: "https://example.org/scanner",
      license: "MIT",
      evidence: "Author build log.",
      safety_notes: [],
    }])[0]!;
    const scanner = entries.find((entry) => entry.id === "3d-scanner")!;
    const mixed = [community, { ...scanner, keywords: ["3d scanner"], keywords_ja: [], needs: [] }];
    const matches = matchBuildGuides("a 3d scanner", mixed, { siteUrl: SITE });
    expect(matches.map((match) => match.id)).toEqual(["3d-scanner", "community-scanner"]);
    expect(matches[1]).toMatchObject({
      kind: "community_build",
      url: "https://example.org/scanner",
      project_url: "https://example.org/scanner",
      prototype: false,
      tested_by_hackshop: false,
      license: "MIT",
    });
    expect(matches[1]!.note).toMatch(/not built or tested by Hackshop/);
    const listed = findBuildGuides({ query: "", limit: 10 }, { buildGuides: mixed, siteUrl: SITE });
    expect(listed.matches.map((match) => match.id)).toEqual(["3d-scanner", "community-scanner"]);
  });
});

describe("find_build_guides", () => {
  beforeAll(() => setLoadedPlatforms(platforms));

  it("lists every guide on the npm server, Hackshop guides first, with the prototype and community wording", async () => {
    const result = await runTool("find_build_guides", { limit: 50 });
    expect(result.isError).toBeUndefined();
    const out = result.out as ReturnType<typeof findBuildGuides>;
    expect(out.total).toBe(HACKSHOP_COUNT + COMMUNITY_COUNT);
    expect(out.note).toMatch(/Digital prototype/);
    expect(out.note).toMatch(/not built or tested by Hackshop/);
    expect(out.matches.slice(0, 6).map((match) => match.id).sort()).toEqual(guides.map((guide) => guide.slug).sort());
    for (const match of out.matches.slice(0, 6)) {
      expect(match.url).toBe(`${SITE}/guides/${match.id}`);
      expect(match).toMatchObject({ prototype: true, tested_by_hackshop: false, status: "digital_prototype" });
    }
    expect(out.matches[6]).toMatchObject({ id: "sticky-calendar", url: `${SITE}/displays/sticky-calendar`, prototype: true, tested_by_hackshop: false });
    expect(out.matches[6].note).toMatch(/not yet run on a physical Sticky/);
    for (const match of out.matches.slice(HACKSHOP_COUNT)) {
      expect(match).toMatchObject({ kind: "community_build", prototype: false, tested_by_hackshop: false, status: "community_project" });
      expect(match.note).toMatch(/not built or tested by Hackshop/);
      expect(match.url).toBe(match.project_url);
      expect(match.license).toBeTruthy();
      expect(match.safety_notes!.length).toBeGreaterThan(0);
    }
    const community = await runTool("find_build_guides", { kind: "community_build", limit: 50 });
    expect((community.out as ReturnType<typeof findBuildGuides>).total).toBe(COMMUNITY_COUNT);
  });

  it.each([
    ["desktop 3d scanner", "3d-scanner"],
    ["water my plants", "plant-caretaker"],
    ["robot arm", "twin-arm-table"],
    ["camera rover", "camera-rover"],
    ["水やり", "plant-caretaker"],
    ["pan tilt camera", "tracking-camera"],
  ])("finds %s", async (query, slug) => {
    const result = await runTool("find_build_guides", { query });
    expect((result.out as ReturnType<typeof findBuildGuides>).matches[0]?.id).toBe(slug);
  });

  it("returns nothing for an unrelated query and rejects bad input", async () => {
    expect((await runTool("find_build_guides", { query: "asdf qwerty" })).out).toMatchObject({ total: 0, matches: [] });
    const bad = await runTool("find_build_guides", { limit: 0 });
    expect(bad.isError).toBe(true);
    expect(bad.errorKind).toBe("invalid_input");
  });

  it("is listed and callable on the hosted MCP, with the guides resource", async () => {
    const tools = await rpc("tools/list");
    const tool = tools.result.tools.find((candidate: { name: string }) => candidate.name === "find_build_guides");
    expect(tool.description).toMatch(/digital prototypes/);
    expect(tool.annotations.readOnlyHint).toBe(true);

    const call = await rpc("tools/call", { name: "find_build_guides", arguments: { query: "3d scanner" } });
    expect(call.result.isError).toBeUndefined();
    expect(call.result.structuredContent.matches[0]).toMatchObject({
      id: "3d-scanner",
      url: `${SITE}/guides/3d-scanner`,
      prototype: true,
    });

    const resources = await rpc("resources/list");
    expect(resources.result.resources.map((resource: { uri: string }) => resource.uri)).toContain("hackshop://guides");
    const read = await rpc("resources/read", { uri: "hackshop://guides" });
    const body = JSON.parse(read.result.contents[0].text);
    const ids = body.matches.map((match: { id: string }) => match.id);
    expect(ids).toHaveLength(HACKSHOP_COUNT + COMMUNITY_COUNT);
    expect(ids.slice(0, 6)).toEqual(guides.map((guide) => guide.slug));

    const plan = await rpc("tools/call", { name: "plan_gadget", arguments: { idea: "desktop 3D scanner" } });
    expect(plan.result.structuredContent.fit).toBe("none");
    expect(plan.result.structuredContent.see_also.build_guides[0].id).toBe("3d-scanner");
  });
});

describe("propose_hardware without sampling or a key", () => {
  const server = { getClientCapabilities: () => ({}), createMessage: vi.fn() };

  beforeAll(() => setLoadedPlatforms(platforms));
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["robot lawnmower for my backyard", "none", ["movement", "outdoor"]],
    ["desktop 3D scanner", "none", ["3d-scanning"]],
    ["turn my old Android phone into a robot brain", "none", ["device-reuse"]],
  ])("%s: returns the deterministic plan instead of tag-only guesses", async (idea, fit, scope) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const out = await proposeHardware({ idea }, devices, server as never);
    expect(server.createMessage).not.toHaveBeenCalled();
    expect(out.degraded).toBe(true);
    expect(out.reasoning_unavailable).toBe(true);
    expect(out.try_instead).toBe("plan_gadget");
    expect(out.note).toMatch(/doesn't support sampling/);
    expect(out.note).toMatch(/ANTHROPIC_API_KEY/);
    expect(out.plan?.fit).toBe(fit);
    expect(out.plan?.out_of_scope).toEqual(scope);
    // No proposal ignores the idea: none of these needs a board can meet.
    expect(out.proposals).toEqual([]);
    expect(JSON.stringify(out)).not.toMatch(/matched against catalog tags only/);
  });

  it("turns matched planner picks into proposals", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const out = await proposeHardware({ idea: "desk voice assistant", budget_usd: 50 }, devices, server as never);
    expect(out.plan?.fit).toBe("all");
    expect(out.proposals.map((proposal) => proposal.id)).toEqual(out.plan?.picks.map((pick) => pick.device_id));
    expect(out.proposals[0]?.why_this_fits).toMatch(/push-to-talk/);
    expect(out.plan?.see_also.build_guides[0]?.id).toBe("voice-assistant");
  });
});
