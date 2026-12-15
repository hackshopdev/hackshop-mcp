import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canonicalUrl, dedupeKeyFor, buildLibraryIndex, matchLibrary, groupByAliases, isDistinctiveUrlKey } from "../site/lib/library-queue/dedupe";
import { scoreCandidate, engagementPoints, recencyPoints } from "../site/lib/library-queue/score";
import { LibraryCandidate, ReviewAction, ScanPayload, type QueueItem } from "../site/lib/library-queue/schema";
import { ALLOWED_FROM, candidateContentHash, handoffUrl, prepareReview, ReviewError } from "../site/lib/library-queue/actions";
import { buildPublishArtifact } from "../site/lib/library-queue/publish";
import { buildCandidates, canonicalPostUrl, classifyKind, inferRole, type RawLead } from "../scripts/library-scan/leads";
import { verifyUrls } from "../scripts/library-scan/verify";
import { parseFeed, readFeed } from "../scripts/library-scan/feeds";
import { parseGrokOutput, grokItemToLead, runGrokQuery, assertNoGrokMcp, DISALLOWED_TOOLS } from "../scripts/library-scan/grok";
import { existsSync, readdirSync, readlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { seedLeads, SEED_SOURCE } from "../scripts/library-scan/seeds/owner-review-2026-12-15";
import type { UrlCheck } from "../scripts/library-scan/verify";

const NOW = new Date("2026-12-15T18:00:00Z");
const globals = globalThis as typeof globalThis & {
  __clerkAuthMock?: () => unknown;
  __supabaseCreateClientMock?: (...args: unknown[]) => unknown;
};

const candidate = (over: Partial<LibraryCandidate> = {}): LibraryCandidate => LibraryCandidate.parse({
  dedupe_key: "url:waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm",
  aliases: ["url:waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm", "x:2122638689176109307"],
  title: "Waveshare ESP32-P4 Knob Touch AMOLED 1.75", kind: "board", library_target: "catalog",
  summary: "ESP32-P4 desk controller with a rotary knob around an AMOLED touch display.",
  why_fits: "Knob plus display desk controller for agents.",
  urls: [{ url: "https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm", role: "product", http_status: 200, checked_at: "2026-12-15" }],
  source_post: { url: "https://x.com/waveshare00/status/2122638689176109307", author: "@waveshare00", posted_at: null,
    engagement: { likes: 137, reposts: null, replies: null, views: null, captured_at: "2026-12-15", basis: "owner-review" } },
  seen_in: [{ channel: "owner-review", query_id: "rank-4", note: null }], source: SEED_SOURCE, confidence: "medium",
  topics: ["board"], unknowns: [], score: 59, score_breakdown: { kind: 20 },
  ...over,
});
const item = (over: Partial<QueueItem> = {}): QueueItem => {
  const c = candidate();
  return {
    id: "6f1c1a52-7d0e-4c55-9f5e-0b6d0f6f2a11", dedupe_key: c.dedupe_key, aliases: c.aliases, kind: c.kind, library_target: c.library_target,
    title: c.title, candidate: c as unknown as Record<string, unknown>, content_hash: candidateContentHash(c), edits: {}, source: c.source,
    confidence: c.confidence, score: c.score, status: "pending", snoozed_until: null, note: "", version: 3, publish_artifact: null,
    decided_by: null, decided_at: null, first_seen_at: NOW.toISOString(), last_seen_at: NOW.toISOString(), seen_count: 1,
    created_at: NOW.toISOString(), updated_at: NOW.toISOString(), ...over,
  };
};
const ok = (url: string, final = url): [string, UrlCheck] => [url, { url, ok: true, status: 200, final_url: final }];
const fail = (url: string, status = 404): [string, UrlCheck] => [url, { url, ok: false, status, final_url: url }];
const emptyIndex = buildLibraryIndex({ records: [] });

describe("dedupe", () => {
  it("canonicalizes URLs across hosts, tracking params and X handles", () => {
    expect(canonicalUrl("https://www.Waveshare.com/esp32-p4.htm?utm_source=x#top")).toBe("waveshare.com/esp32-p4.htm");
    expect(canonicalUrl("https://twitter.com/cnxsoft/status/2112847868562436251?s=20")).toBe(canonicalUrl("https://x.com/i/status/2112847868562436251"));
    expect(canonicalUrl("https://github.com/Stack-Chan/stack-chan/tree/main/case")).toBe("github.com/stack-chan/stack-chan");
    expect(canonicalUrl("not a url")).toBeNull();
  });
  it("never uses a platform or vendor home page as an identity", () => {
    expect(isDistinctiveUrlKey("github.com")).toBe(false);
    expect(isDistinctiveUrlKey("shop.m5stack.com")).toBe(false);
    expect(isDistinctiveUrlKey("velxio.dev")).toBe(true);
    expect(isDistinctiveUrlKey("waveshare.com/thermal-camera.htm")).toBe(true);
  });
  it("prefers the product page for the key and keeps post ids as aliases", () => {
    const { key, aliases } = dedupeKeyFor({ title: "Waveshare Knob", post_url: "https://x.com/waveshare00/status/2122638689176109307",
      urls: [{ url: "https://www.cnx-software.com/2026/10/21/knob/", role: "article" }, { url: "https://www.waveshare.com/esp32-p4-knob.htm", role: "product" }] });
    expect(key).toBe("url:waveshare.com/esp32-p4-knob.htm");
    expect(aliases).toContain("x:2122638689176109307");
    expect(aliases).toContain("url:cnx-software.com/2026/10/21/knob");
  });
  it("merges leads that share any alias", () => {
    const groups = groupByAliases([{ aliases: ["url:a.dev/x", "x:1"] }, { aliases: ["x:1", "url:b.dev/y"] }, { aliases: ["url:c.dev/z"] }]);
    expect(groups.map((g) => g.length).sort()).toEqual([1, 2]);
  });
  it("skips leads already in the library by URL or model number but not by a shared word", () => {
    const index = buildLibraryIndex({ records: [
      { id: "m5stack-cores3", name: "M5Stack CoreS3", firmware_links: ["https://docs.m5stack.com/en/core/CoreS3"] },
      { id: "reachy-mini", title: "Reachy Mini", sources: [{ url: "https://huggingface.co/blog/reachy-mini" }] },
      { id: "pi5", name: "Raspberry Pi 5 desk hub" },
    ] });
    expect(matchLibrary({ title: "Anything", urls: [{ url: "https://huggingface.co/blog/reachy-mini?ref=x" }] }, index).matched).toBe(true);
    expect(matchLibrary({ title: "M5Stack CoreS3 SE refresh", urls: [] }, index).matched).toBe(true);
    expect(matchLibrary({ title: "Reachy Mini (new wheels)", urls: [] }, index).matched).toBe(true);
    expect(matchLibrary({ title: "Raspberry Pi 5 + AI HAT+ 2 voice assistant build", urls: [] }, index).matched).toBe(false);
    expect(matchLibrary({ title: "M5Stack CoreP4X dev kit", urls: [] }, index).matched).toBe(false);
  });
});

describe("scoring", () => {
  const base = { kind: "board" as const, title: "ESP32-P4 board", summary: "Agent-ready ESP32 display board", confidence: "medium" as "medium" | "low",
    urls: [{ role: "product" }] as Array<{ role: "product" | "article" }>, engagement: null, posted_at: null, independent_sources: 1 };
  it("is bounded, deterministic and explains itself", () => {
    const a = scoreCandidate(base, NOW); const b = scoreCandidate(base, NOW);
    expect(a).toEqual(b);
    expect(a.score).toBeGreaterThanOrEqual(0); expect(a.score).toBeLessThanOrEqual(100);
    expect(Object.values(a.breakdown).reduce((s, v) => s + v, 0)).toBe(a.score);
  });
  it("rewards engagement on a log scale and never invents it", () => {
    expect(engagementPoints(null)).toBe(0);
    expect(engagementPoints({ likes: null, reposts: null, replies: null, views: null, captured_at: "2026-12-15", basis: "owner-review" })).toBe(0);
    const small = engagementPoints({ likes: 10, reposts: 0, replies: null, views: null, captured_at: "2026-12-15", basis: "owner-review" });
    const big = engagementPoints({ likes: 5000, reposts: 500, replies: null, views: null, captured_at: "2026-12-15", basis: "owner-review" });
    expect(small).toBeLessThan(big); expect(big).toBeLessThanOrEqual(20);
  });
  it("prefers recent posts and ignores future dates", () => {
    expect(recencyPoints("2026-12-12", NOW)).toBeGreaterThan(recencyPoints("2026-10-01", NOW));
    expect(recencyPoints("2027-02-01", NOW)).toBe(0);
    expect(recencyPoints(null, NOW)).toBe(0);
  });
  it("penalizes low confidence and rewards a primary source", () => {
    expect(scoreCandidate({ ...base, confidence: "low" }, NOW).score).toBeLessThan(scoreCandidate(base, NOW).score);
    expect(scoreCandidate({ ...base, urls: [{ role: "article" }] }, NOW).score).toBeLessThan(scoreCandidate(base, NOW).score);
  });
});

describe("candidate schema", () => {
  it("accepts a verified candidate", () => { expect(candidate().kind).toBe("board"); });
  it("rejects unverified or private URLs, invented engagement bases and bad keys", () => {
    const bad = (over: object) => LibraryCandidate.safeParse({ ...candidate(), ...over }).success;
    expect(bad({ urls: [{ url: "https://e.dev/x", role: "product", http_status: 404, checked_at: "2026-12-15" }] })).toBe(false);
    expect(bad({ urls: [{ url: "http://e.dev/x", role: "product", http_status: 200, checked_at: "2026-12-15" }] })).toBe(false);
    expect(bad({ urls: [{ url: "https://192.168.1.4/x", role: "product", http_status: 200, checked_at: "2026-12-15" }] })).toBe(false);
    expect(bad({ urls: [{ url: "https://e.dev/x?token=abc", role: "product", http_status: 200, checked_at: "2026-12-15" }] })).toBe(false);
    expect(bad({ dedupe_key: "Waveshare Knob" })).toBe(false);
    expect(bad({ source_post: { ...candidate().source_post, url: "https://x.com/waveshare00" } })).toBe(false);
    expect(bad({ source_post: { ...candidate().source_post, engagement: { ...candidate().source_post!.engagement, basis: "estimate" } } })).toBe(false);
    expect(bad({ score: 101 })).toBe(false);
  });
  it("bounds a scan payload and rejects duplicate keys", () => {
    const scan = { schema_version: 1, scan_key: "library-scan-2026-12-15", mode: "weekly", started_at: NOW.toISOString(), finished_at: NOW.toISOString(), coverage: [], items: [candidate()] };
    expect(ScanPayload.safeParse(scan).success).toBe(true);
    expect(ScanPayload.safeParse({ ...scan, items: [candidate(), candidate()] }).success).toBe(false);
    expect(ScanPayload.safeParse({ ...scan, scan_key: "../x" }).success).toBe(false);
  });
});

describe("scanner pipeline", () => {
  const lead = (over: Partial<RawLead> = {}): RawLead => ({
    title: "Waveshare ESP32-P4 Knob Touch AMOLED 1.75", kind: "board", summary: "ESP32-P4 desk controller with knob and AMOLED display.",
    links: [{ url: "https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm", role: "product" }],
    post: { url: "https://x.com/waveshare00/status/2122638689176109307", author: "@waveshare00", posted_at: "2026-12-10",
      engagement: { likes: 137, reposts: 20, replies: null, views: null, captured_at: NOW.toISOString(), basis: "grok-x-tool" } },
    channel: "grok-x", query_id: "agent-boards", confidence: "medium", source: "weekly-scan", ...over,
  });
  it("drops URLs that do not resolve and leads with nothing verified", () => {
    const checks = new Map([fail("https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm", 403), fail("https://x.com/waveshare00/status/2122638689176109307")]);
    const result = buildCandidates([lead()], checks, emptyIndex, NOW);
    expect(result.candidates).toHaveLength(0);
    expect(result.dropped[0]?.reason).toMatch(/no URL resolved/);
    expect(result.unresolved_urls).toHaveLength(2);
  });
  it("merges the same lead seen in two channels and counts corroboration", () => {
    const urls = ["https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm", "https://x.com/waveshare00/status/2122638689176109307",
      "https://www.cnx-software.com/2026/12/11/knob/"];
    const checks = new Map(urls.map((u) => ok(u)));
    const feedLead = lead({ channel: "feed:cnx-software", post: null, links: [{ url: urls[2]!, role: "article" }, { url: urls[0]!, role: null }] });
    const result = buildCandidates([lead(), feedLead], checks, emptyIndex, NOW);
    expect(result.candidates).toHaveLength(1);
    const [c] = result.candidates;
    expect(c!.urls.map((u) => u.role)).toEqual(expect.arrayContaining(["product", "article"]));
    expect(c!.score_breakdown.corroboration).toBe(5);
    expect(c!.source_post?.engagement?.likes).toBe(137);
  });
  it("uses the final URL after redirects and keeps engagement exactly as reported", () => {
    const checks = new Map([ok("https://t.co/abc", "https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm"), ok("https://x.com/waveshare00/status/2122638689176109307")]);
    const result = buildCandidates([lead({ links: [{ url: "https://t.co/abc", role: null }] })], checks, emptyIndex, NOW);
    expect(result.candidates[0]!.urls[0]!.url).toBe("https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm");
    expect(result.candidates[0]!.source_post!.engagement!.views).toBeNull();
  });
  it("classifies kinds and URL roles", () => {
    expect(classifyKind("Open replacement PCB for the Echo Dot, local control")).toBe("reverse_engineering");
    expect(classifyKind("Open-source desktop robot arm")).toBe("robot");
    expect(inferRole("https://github.com/espressif/esp-gmf")).toBe("repo");
    expect(inferRole("https://www.crowdsupply.com/aaelectronics/localdot")).toBe("campaign");
    expect(inferRole("https://docs.m5stack.com/en/core/CoreP4X")).toBe("docs");
    expect(canonicalPostUrl("https://twitter.com/cnxsoft/status/1?s=20")).toBe("https://x.com/cnxsoft/status/1");
  });
  it("verifies with one retry on network failure only", async () => {
    const calls: string[] = [];
    const curl = async (url: string) => { calls.push(url); return url.includes("flaky") && calls.filter((c) => c === url).length === 1
      ? { status: null, final_url: null, error: "curl_failed" } : { status: url.includes("gone") ? 404 : 200, final_url: url }; };
    const checks = await verifyUrls(["https://a.dev/flaky", "https://a.dev/gone", "http://a.dev/plain"], { curl });
    expect(checks.get("https://a.dev/flaky")!.ok).toBe(true);
    expect(checks.get("https://a.dev/gone")!.ok).toBe(false);
    expect(checks.get("http://a.dev/plain")!.ok).toBe(false);
    expect(calls.filter((c) => c === "https://a.dev/gone")).toHaveLength(1);
  });
  it("reads RSS and Atom, filtering to the window and the hardware themes", async () => {
    const rss = `<rss><channel><item><title>New ESP32-P4 board with AMOLED</title><link>https://www.cnx-software.com/2026/12/14/p4/</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>An ESP32 board &amp; display</p>]]></description></item>
      <item><title>Old ESP32 news</title><link>https://www.cnx-software.com/2026/10/01/old/</link><pubDate>Thu, 01 Oct 2026 10:00:00 GMT</pubDate></item>
      <item><title>Smartphone deals this week</title><link>https://www.cnx-software.com/2026/12/14/deals/</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
    expect(parseFeed(rss)).toHaveLength(3);
    expect(parseFeed(`<feed><entry><title>T</title><link rel="alternate" href="https://e.dev/a"/><updated>2026-12-14T00:00:00Z</updated></entry></feed>`)[0]!.url).toBe("https://e.dev/a");
    const fetcher = async () => new Response(rss, { status: 200 });
    const result = await readFeed({ id: "cnx-software", label: "CNX Software", url: "https://www.cnx-software.com/feed/" }, new Date("2026-12-08"), fetcher);
    expect(result.leads.map((l) => l.title)).toEqual(["New ESP32-P4 board with AMOLED"]);
    expect(result.leads[0]!.summary).toBe("An ESP32 board & display");
  });
});

describe("grok output", () => {
  const envelope = (text: string, structured: unknown = null) => JSON.stringify({ text, structuredOutput: structured, total_cost_usd: 0.66, is_error: false });
  const good = { title: "M5Stack CoreP4X", kind: "board", summary: "ESP32-P4 dev kit with display", why_fits: "P4 tier", post_url: "https://x.com/M5Stack/status/2128764777421746433",
    author_handle: "M5Stack", posted_at: "2026-12-12", likes: 296, reposts: null, replies: null, views: null, links: [{ url: "https://docs.m5stack.com/en/core/CoreP4X", role: "docs" }], confidence: "high" };
  it("reads structured output, or the last JSON block when the model printed several", () => {
    expect(parseGrokOutput(envelope("", { items: [good] })).items).toHaveLength(1);
    const multi = `{"items":[]}\n\n${JSON.stringify({ items: [good, { title: 1 }] })}`;
    const parsed = parseGrokOutput(envelope(multi));
    expect(parsed.items).toHaveLength(1); expect(parsed.rejected).toBe(1); expect(parsed.cost_usd).toBe(0.66);
  });
  it("reports garbage as an error instead of guessing", () => {
    expect(parseGrokOutput("not json").error).not.toBeNull();
    expect(parseGrokOutput(envelope("no items here")).items).toHaveLength(0);
  });
  it("turns an item into a lead without filling unknown engagement", () => {
    const parsed = parseGrokOutput(envelope("", { items: [good] }));
    const lead = grokItemToLead(parsed.items[0]!, "agent-boards", NOW);
    expect(lead.post?.engagement?.likes).toBe(296);
    expect(lead.post?.engagement?.reposts).toBeNull();
    expect(lead.post?.engagement?.basis).toBe("grok-x-tool");
  });
  it("runs grok headless with local tools disabled in an empty directory", async () => {
    let seen: { args: string[]; cwd: string; home: string } | null = null;
    const runner = async (args: string[], dirs: { cwd: string; home: string }) => {
      seen = { args, ...dirs, linked: readlinkSync(join(dirs.home, ".grok")), entries: readdirSync(dirs.home) } as never;
      return { stdout: envelope("", { items: [good] }), code: 0 }; };
    const result = await runGrokQuery({ id: "agent-boards", topic: "boards", prompt: "find boards" } as never, { since: "2026-12-08", until: "2026-12-15" }, NOW, runner);
    expect(result.leads).toHaveLength(1);
    expect(seen!.args).toContain("--disallowed-tools");
    expect(seen!.args).toContain("--no-subagents");
    expect(seen!.cwd.startsWith(process.cwd())).toBe(false);
    expect(seen!.cwd).toMatch(/hackshop-grok-/);
    expect(seen!.home).not.toBe(homedir());
    expect((seen as unknown as { entries: string[] }).entries).toEqual([".grok"]);
    expect((seen as unknown as { linked: string }).linked).toBe(join(homedir(), ".grok"));
    expect(existsSync(seen!.cwd)).toBe(false);
  });
  it("refuses to search when the isolated Grok still sees MCP servers", async () => {
    await expect(assertNoGrokMcp(async () => ({ stdout: "  supabase: npx something (~/.cursor/mcp.json)", code: 0 }))).rejects.toThrow("grok_mcp_not_isolated");
    await expect(assertNoGrokMcp(async () => ({ stdout: "No MCP servers configured.", code: 0 }))).resolves.toBeUndefined();
    expect(DISALLOWED_TOOLS).toEqual(expect.arrayContaining(["run_terminal_command", "write", "use_tool"]));
  });
});

describe("owner-review seed", () => {
  it("carries every ranked item, the lower-confidence leads and the Lamp hackathon, all tagged with the review source", () => {
    const leads = seedLeads();
    expect(leads).toHaveLength(29);
    expect(leads.every((l) => l.source === SEED_SOURCE)).toBe(true);
    expect(leads.filter((l) => l.confidence === "low")).toHaveLength(3);
    expect(leads.some((l) => l.links.some((link) => link.url === "https://www.autonomous.ai/lamp-hackathon"))).toBe(true);
    for (const l of leads) {
      expect(l.post?.engagement?.reposts ?? null).toBeNull();
      if (l.post) expect(l.post.url).toMatch(/^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/\d+$/);
    }
  });
});

describe("admin actions", () => {
  it("rejects stale versions and invalid transitions", () => {
    expect(() => prepareReview(item(), { action: "approve", version: 2 }, NOW)).toThrow(ReviewError);
    expect(() => prepareReview(item({ status: "published" }), { action: "approve", version: 3 }, NOW)).toThrow("invalid_transition");
    expect(() => prepareReview(item({ status: "pending" }), { action: "mark_published", version: 3 }, NOW)).toThrow("invalid_transition");
    expect(ALLOWED_FROM.reopen).not.toContain("pending");
  });
  it("attaches a publish artifact on approval", () => {
    const prepared = prepareReview(item(), { action: "approve", version: 3 }, NOW) as { publish_artifact: ReturnType<typeof buildPublishArtifact> };
    expect(prepared.publish_artifact.target).toBe("catalog");
    expect(prepared.publish_artifact.files).toEqual(["catalog-candidates.json"]);
    expect(prepared.publish_artifact.issue_body).toContain("https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm");
    expect(prepared.publish_artifact.issue_body).toContain("137");
  });
  it("uses reviewer edits in the artifact but keeps the scanner evidence", () => {
    const edited = item({ edits: { title: "Waveshare Knob P4", library_target: "community-builds" } });
    const artifact = buildPublishArtifact(edited, NOW);
    expect(artifact.target).toBe("community-builds");
    expect(artifact.issue_title).toContain("Waveshare Knob P4");
    expect((edited.candidate as { title: string }).title).toBe("Waveshare ESP32-P4 Knob Touch AMOLED 1.75");
  });
  it("bounds snoozes and only hands RE leads to the discovery inbox", () => {
    expect(prepareReview(item(), { action: "snooze", version: 3, days: 7 }, NOW)).toMatchObject({ until: "2026-12-22" });
    expect(() => prepareReview(item(), { action: "snooze", version: 3, until: "2026-12-01" }, NOW)).toThrow("invalid_input");
    expect(() => prepareReview(item(), { action: "handoff", version: 3 }, NOW)).toThrow("handoff_unsupported");
    const re = item({ library_target: "re-examples", kind: "reverse_engineering" });
    expect(prepareReview(re, { action: "handoff", version: 3 }, NOW)).toMatchObject({ action: "handoff" });
    expect(handoffUrl(re)).toBe("https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm");
  });
  it("validates action payloads", () => {
    expect(ReviewAction.safeParse({ action: "snooze", version: 1 }).success).toBe(false);
    expect(ReviewAction.safeParse({ action: "snooze", version: 1, days: 7, until: "2027-01-01" }).success).toBe(false);
    expect(ReviewAction.safeParse({ action: "edit", version: 1, edits: {} }).success).toBe(false);
    expect(ReviewAction.safeParse({ action: "mark_published", version: 1, pr_url: "https://github.com/evil/repo/pull/1" }).success).toBe(false);
    expect(ReviewAction.safeParse({ action: "mark_published", version: 1, pr_url: "https://github.com/hackshopdev/hackshop-mcp/pull/42" }).success).toBe(true);
    expect(ReviewAction.safeParse({ action: "approve", version: 1, status: "published" }).success).toBe(false);
  });
  it("ignores check dates and engagement noise when hashing evidence", () => {
    const a = candidate();
    const b = candidate({ urls: [{ ...a.urls[0]!, checked_at: "2026-12-22" }], score: 10, seen_in: [{ channel: "grok-x", query_id: "agent-boards", note: null }] });
    expect(candidateContentHash(a)).toBe(candidateContentHash(b));
    expect(candidateContentHash(a)).not.toBe(candidateContentHash(candidate({ summary: "Different summary text entirely." })));
  });
});

describe("routes", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_fixture");
    vi.stubEnv("DISCOVERY_REVIEWER_IDS", "user_reviewer");
    vi.stubEnv("DISCOVERY_WORKER_TOKEN", "fixture-worker-token-with-32-characters");
    vi.stubEnv("LIBRARY_QUEUE_INGEST_TOKEN", "fixture-library-ingest-token-with-32-chars");
    vi.stubEnv("SUPABASE_SECRET_KEY", "fixture-server-secret");
    globals.__clerkAuthMock = () => ({ userId: "user_reviewer", getToken: async () => null });
  });
  afterEach(() => { vi.unstubAllEnvs(); delete globals.__clerkAuthMock; delete globals.__supabaseCreateClientMock; });
  const scan = () => ({ schema_version: 1, scan_key: "library-scan-2026-12-15", mode: "weekly", started_at: NOW.toISOString(), finished_at: NOW.toISOString(), coverage: [], items: [candidate()] });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => new Request(`https://www.hackshop.dev${path}`,
    { method: "POST", headers: { "content-type": "application/json", origin: "https://www.hackshop.dev", ...headers }, body: JSON.stringify(body) });

  it("ingest needs its own token and never accepts the discovery worker token", async () => {
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    globals.__supabaseCreateClientMock = () => ({ rpc: async (fn: string, args: Record<string, unknown>) => { calls.push({ fn, args }); return { data: { status: "stored", added: 1 }, error: null }; } });
    const { POST } = await import("../site/app/api/library-queue/ingest/route");
    expect((await POST(post("/api/library-queue/ingest", scan()))).status).toBe(401);
    expect((await POST(post("/api/library-queue/ingest", scan(), { authorization: "Bearer fixture-worker-token-with-32-characters" }))).status).toBe(401);
    const bad = await POST(post("/api/library-queue/ingest", { ...scan(), items: [{ ...candidate(), urls: [] }] }, { authorization: "Bearer fixture-library-ingest-token-with-32-chars" }));
    expect(bad.status).toBe(400);
    const res = await POST(post("/api/library-queue/ingest", scan(), { authorization: "Bearer fixture-library-ingest-token-with-32-chars" }));
    expect(res.status).toBe(202);
    expect(calls[0]!.fn).toBe("library_queue_ingest");
    const items = calls[0]!.args.p_items as Array<{ content_hash: string }>;
    expect(items[0]!.content_hash).toBe(candidateContentHash(candidate()));
  });
  it("ingest refuses to run when its token equals the discovery worker token", async () => {
    vi.stubEnv("LIBRARY_QUEUE_INGEST_TOKEN", "fixture-worker-token-with-32-characters");
    const { POST } = await import("../site/app/api/library-queue/ingest/route");
    expect((await POST(post("/api/library-queue/ingest", scan(), { authorization: "Bearer fixture-worker-token-with-32-characters" }))).status).toBe(503);
  });
  it("review requires an allowlisted reviewer and the same origin", async () => {
    const stored = item();
    const calls: string[] = [];
    globals.__supabaseCreateClientMock = () => ({ rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push(fn);
      if (fn === "library_queue_item") return { data: { item: stored }, error: null };
      return { data: { item: { ...stored, status: "approved", version: 4, publish_artifact: (args.p_input as { publish_artifact: unknown }).publish_artifact } }, error: null };
    } });
    const { POST } = await import("../site/app/api/admin/library-queue/[id]/route");
    const ctx = { params: Promise.resolve({ id: stored.id }) };
    expect((await POST(post(`/api/admin/library-queue/${stored.id}`, { action: "approve", version: 3 }, { origin: "https://evil.example" }), ctx)).status).toBe(403);
    globals.__clerkAuthMock = () => ({ userId: "user_stranger", getToken: async () => null });
    expect((await POST(post(`/api/admin/library-queue/${stored.id}`, { action: "approve", version: 3 }), ctx)).status).toBe(403);
    expect(calls).toHaveLength(0);
    globals.__clerkAuthMock = () => ({ userId: "user_reviewer", getToken: async () => null });
    const stale = await POST(post(`/api/admin/library-queue/${stored.id}`, { action: "approve", version: 2 }), ctx);
    expect(stale.status).toBe(409);
    const res = await POST(post(`/api/admin/library-queue/${stored.id}`, { action: "approve", version: 3 }), ctx);
    expect(res.status).toBe(200);
    const body = await res.json() as { item: QueueItem };
    expect(body.item.status).toBe("approved");
    expect(calls).toEqual(["library_queue_item", "library_queue_item", "library_queue_review"]);
  });
  it("export is reviewer-only", async () => {
    globals.__supabaseCreateClientMock = () => ({ rpc: async () => ({ data: { items: [] }, error: null }) });
    globals.__clerkAuthMock = () => ({ userId: null, getToken: async () => null });
    const { GET } = await import("../site/app/api/admin/library-queue/export/route");
    expect([401, 403]).toContain((await GET()).status);
  });
});
