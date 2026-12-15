import { beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { hashDiscoveryRecord } from "../site/lib/discoveries/hash";

// Runs only against the isolated discovery test database (CI service on 127.0.0.1:55437).
const db = process.env.DISCOVERY_TEST_DATABASE_URL;
const suite = db ? describe : describe.skip;
const literal = (value: unknown) => "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
function sql(statement: string) {
  if (!db || !/^postgresql:\/\/[^/]*127\.0\.0\.1:55437\//.test(db)) throw new Error("Use the isolated discovery test database only");
  return execFileSync("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", db, "-c", statement], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
const asService = (statement: string) => JSON.parse(sql("set role service_role; " + statement));

const candidate = (key: string, over: Record<string, unknown> = {}) => ({
  dedupe_key: key, aliases: [key], title: "Lead " + key.slice(-8), kind: "board", library_target: "catalog",
  summary: "A sourced hardware lead for the test.", why_fits: "Fits the board lane.",
  urls: [{ url: "https://example.com/" + key.slice(4), role: "product", http_status: 200, checked_at: "2026-12-15" }],
  source_post: null, seen_in: [{ channel: "test", query_id: null, note: null }], source: "weekly-scan", confidence: "medium",
  topics: [], unknowns: [], score: 50, score_breakdown: {}, ...over,
});
const row = (c: ReturnType<typeof candidate>, hash = "a".repeat(64)) => ({
  dedupe_key: c.dedupe_key, aliases: c.aliases, kind: c.kind, library_target: c.library_target, title: c.title,
  source: c.source, confidence: c.confidence, score: c.score, content_hash: hash, candidate: c,
});
function ingest(items: Array<ReturnType<typeof row>>, scanKey = "test-" + randomUUID().slice(0, 8)) {
  const scan = { scan_key: scanKey, mode: "manual", started_at: "2026-12-15T00:00:00Z", finished_at: "2026-12-15T00:05:00Z", coverage: [] };
  return asService("select public.library_queue_ingest(" + literal({ ...scan, digest: hashDiscoveryRecord({ scan, items }) }) + "," + literal(items) + ");");
}
const get = (id: string) => asService("select public.library_queue_item('" + id + "');").item;
const review = (id: string, input: Record<string, unknown>) => asService("select public.library_queue_review('" + id + "','user_reviewer'," + literal(input) + ");").item;
const artifact = { target: "catalog", files: ["catalog-candidates.json"], entry: {}, needs_verification: [], handoff: null, issue_title: "t", issue_body: "b", generated_at: "2026-12-15T00:00:00Z" };

suite("library queue SQL behavior", () => {
  beforeAll(() => {
    sql("do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if; if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if; end $$;");
    sql(readFileSync(new URL("../supabase/migrations/20261215195641_library_queue.sql", import.meta.url), "utf8"));
    sql("truncate public.library_queue_events, public.library_queue_items, public.library_queue_scans cascade;");
  });
  it("keeps rows and RPCs away from client roles", () => {
    for (const role of ["anon", "authenticated"]) {
      expect(sql("select has_table_privilege('" + role + "','public.library_queue_items','select');")).toBe("f");
      expect(sql("select has_function_privilege('" + role + "','public.library_queue_review(uuid,text,jsonb)','execute');")).toBe("f");
      expect(sql("select has_function_privilege('" + role + "','public.library_queue_ingest(jsonb,jsonb)','execute');")).toBe("f");
    }
    expect(sql("select relrowsecurity from pg_class where oid='public.library_queue_items'::regclass;")).toBe("t");
  });
  it("treats a re-delivered scan as a duplicate and a changed one as a conflict", () => {
    const key = "url:example.com/" + randomUUID();
    const items = [row(candidate(key))];
    const first = ingest(items, "dup-scan-1");
    expect(first.added).toBe(1);
    expect(ingest(items, "dup-scan-1").status).toBe("duplicate");
    expect(() => ingest([row(candidate(key, { title: "Changed title" }), "b".repeat(64))], "dup-scan-1")).toThrow(/scan_conflict/);
  });
  it("dedupes across scans by alias and refreshes pending evidence only", () => {
    const key = "url:example.com/" + randomUUID();
    const added = ingest([row(candidate(key))]);
    const id = added.items[0].id;
    const viaAlias = candidate("x:" + Date.now(), { aliases: ["x:" + Date.now(), key] });
    const again = ingest([row({ ...viaAlias, dedupe_key: viaAlias.aliases[0] as string }, "c".repeat(64))]);
    expect(again.items[0].id).toBe(id);
    expect(again.items[0].result).toBe("updated");
    const item = get(id);
    expect(item.seen_count).toBe(2);
    expect(item.aliases).toEqual(expect.arrayContaining([key]));
    const approved = review(id, { action: "approve", version: item.version, publish_artifact: artifact });
    expect(approved.status).toBe("approved");
    const later = ingest([row(candidate(key, { title: "Scanner retitle" }), "d".repeat(64))]);
    expect(later.items[0].result).toBe("unchanged");
    expect(get(id).title).toBe(approved.title);
  });
  it("enforces version checks, transitions and approval artifacts", () => {
    const id = ingest([row(candidate("url:example.com/" + randomUUID()))]).items[0].id;
    const item = get(id);
    expect(() => review(id, { action: "approve", version: item.version + 1, publish_artifact: artifact })).toThrow(/stale_item/);
    expect(() => review(id, { action: "approve", version: item.version })).toThrow(/invalid_input/);
    expect(() => review(id, { action: "mark_published", version: item.version })).toThrow(/invalid_transition/);
    expect(() => review(id, { action: "handoff", version: item.version })).toThrow(/invalid_transition/);
    const snoozed = review(id, { action: "snooze", version: item.version, until: "2027-01-15" });
    expect(snoozed.status).toBe("snoozed");
    const approved = review(id, { action: "approve", version: snoozed.version, publish_artifact: artifact });
    const edited = review(id, { action: "edit", version: approved.version, edits: { title: "Reviewer title" } });
    expect(edited.status).toBe("pending");
    expect(edited.publish_artifact).toBeNull();
    const rejected = review(id, { action: "reject", version: edited.version, reason: "Off theme" });
    expect(rejected.status).toBe("rejected");
    expect(() => review(id, { action: "mark_published", version: rejected.version, pr_url: "https://github.com/hackshopdev/hackshop-mcp/pull/1" })).toThrow(/invalid_transition/);
    const events = get(id).events;
    expect(events.map((e: { action: string }) => e.action)).toEqual(expect.arrayContaining(["snooze", "approve", "edit", "reject"]));
  });
  it("lists by status with effective filters and counts", () => {
    const listing = asService("select public.library_queue_list(" + literal({ status: "all", sort: "score" }) + ");");
    expect(listing.counts.all).toBeGreaterThan(0);
    expect(Array.isArray(listing.items)).toBe(true);
    const q = asService("select public.library_queue_list(" + literal({ status: "all", q: "%_" }) + ");");
    expect(q.items).toHaveLength(0);
    expect(() => asService("select public.library_queue_list(" + literal({ status: "bogus" }) + ");")).toThrow(/invalid_input/);
  });
});
