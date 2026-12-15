#!/usr/bin/env tsx
/**
 * Weekly library scan. Usage:
 *   npm run library-scan -- --out=/tmp/scan.json                 # dry run: all sources, nothing sent
 *   npm run library-scan -- --grok-queries=3 --no-github --out=… # small dry run
 *   npm run library-scan -- --live                                # weekly job: freeze, then POST to the queue
 *   npm run library-scan -- --resend=<frozen scan.json>           # retry an ambiguous delivery unchanged
 * Grok needs to run outside any sandbox (it calls cli-chat-proxy.grok.com with the signed-in CLI).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { schema } from "./shared.js";
import { FEED_GAPS, GROK_QUERIES } from "./config.js";
import { readFeeds, readGithub } from "./feeds.js";
import { assertNoGrokMcp, runGrokQuery } from "./grok.js";
import { buildCandidates, type RawLead } from "./leads.js";
import { loadLibraryIndex } from "./library.js";
import { verifyUrls } from "./verify.js";

type Coverage = { channel: string; status: "ok" | "partial" | "failed" | "skipped"; items: number; note: string };
const args = new Map(process.argv.slice(2).map((arg) => { const [k, ...v] = arg.replace(/^--/, "").split("="); return [k!, v.length ? v.join("=") : "true"]; }));
const flag = (name: string) => args.get(name) === "true";
export const STATE_DIR = process.env.LIBRARY_SCAN_STATE_DIR ?? join(homedir(), "Library/Application Support/Hackshop/library-scan");

async function deliver(file: string): Promise<number> {
  const token = process.env.LIBRARY_QUEUE_INGEST_TOKEN;
  const base = (process.env.LIBRARY_QUEUE_URL ?? "https://www.hackshop.dev").replace(/\/$/, "");
  if (!token || token.length < 32) { console.error("LIBRARY_QUEUE_INGEST_TOKEN is not set (>=32 chars). The frozen scan is kept at " + file); return 3; }
  if (!/^https:\/\/(www\.hackshop\.dev|[a-z0-9-]+\.vercel\.app)$/.test(base) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(base)) { console.error("LIBRARY_QUEUE_URL must be hackshop.dev, a Vercel preview or 127.0.0.1"); return 3; }
  const body = readFileSync(file, "utf8");
  let response: Response;
  try {
    response = await fetch(`${base}/api/library-queue/ingest`, { method: "POST", body,
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(60_000) });
  } catch {
    console.error(`Delivery outcome unknown (network). Retry the same frozen scan: npm run library-scan -- --resend=${file}`);
    return 2;
  }
  const text = await response.text();
  writeFileSync(file.replace(/\.json$/, `.receipt-${Date.now()}.json`), JSON.stringify({ status: response.status, body: text.slice(0, 20000) }, null, 2));
  if (response.status === 202) { console.log("Delivered:", text.slice(0, 400)); return 0; }
  if (response.status >= 500) { console.error(`Delivery outcome unknown (HTTP ${response.status}). Retry with --resend=${file}`); return 2; }
  console.error(`Delivery rejected (HTTP ${response.status}): ${text.slice(0, 400)}`);
  return 1;
}

async function main() {
  if (args.has("resend")) process.exit(await deliver(resolve(String(args.get("resend")))));
  const now = new Date();
  const started = now.toISOString();
  const windowDays = Number(args.get("window-days") ?? 7);
  const since = new Date(now.getTime() - windowDays * 86_400_000);
  const live = flag("live");
  const mode = live ? (args.get("mode") === "manual" ? "manual" : "weekly") : "manual";
  const day = started.slice(0, 10);
  const scanKey = live && mode === "weekly" ? `library-scan-${day}` : `${live ? "library-scan" : "dry-run"}-${day}-${started.slice(11, 16).replace(":", "")}`;
  const coverage: Coverage[] = [];
  const leads: RawLead[] = [];
  let grokCost = 0;

  const { index, notes } = await loadLibraryIndex({ live: !flag("no-live-library") });
  console.error("Library index:", notes.join("; "));

  if (!flag("no-grok")) {
    const only = args.get("queries")?.split(",");
    const limit = args.has("grok-queries") ? Number(args.get("grok-queries")) : GROK_QUERIES.length;
    const queries = GROK_QUERIES.filter((q) => !only || only.includes(q.id)).slice(0, limit);
    // Never let Grok read untrusted posts while it can reach local MCP servers.
    if (queries.length) await assertNoGrokMcp();
    for (const query of queries) {
      console.error(`Grok: ${query.id} …`);
      try {
        const result = await runGrokQuery(query, { since: since.toISOString().slice(0, 10), until: day }, now);
        grokCost += result.cost_usd ?? 0;
        leads.push(...result.leads);
        coverage.push({ channel: "grok-x", status: result.error ? "failed" : result.rejected ? "partial" : "ok", items: result.leads.length,
          note: `${query.id}: ${result.leads.length} items${result.rejected ? `, ${result.rejected} malformed dropped` : ""}${result.error ? `, ${result.error}` : ""}${result.cost_usd !== null ? `, reported cost $${result.cost_usd.toFixed(2)}` : ""}` });
      } catch (error) {
        coverage.push({ channel: "grok-x", status: "failed", items: 0, note: `${query.id}: ${error instanceof Error ? error.message : "failed"}` });
      }
    }
    for (const skipped of GROK_QUERIES.filter((q) => !queries.includes(q))) coverage.push({ channel: "grok-x", status: "skipped", items: 0, note: `${skipped.id}: not run this time` });
  } else coverage.push({ channel: "grok-x", status: "skipped", items: 0, note: "--no-grok" });

  if (!flag("no-feeds")) { const feeds = await readFeeds(since); leads.push(...feeds.leads); coverage.push(...feeds.coverage); }
  else coverage.push({ channel: "feeds", status: "skipped", items: 0, note: "--no-feeds" });
  coverage.push({ channel: "feed-gaps", status: "skipped", items: 0, note: FEED_GAPS.join("; ") + " — covered by Grok account pulls" });
  if (!flag("no-github")) { const github = await readGithub(since, now); leads.push(...github.leads); coverage.push(...github.coverage); }
  else coverage.push({ channel: "github", status: "skipped", items: 0, note: "--no-github" });

  const urls = leads.flatMap((lead) => [...lead.links.map((l) => l.url), ...(lead.post ? [lead.post.url] : [])]);
  console.error(`Verifying ${new Set(urls).size} URLs with curl …`);
  const checks = await verifyUrls(urls);
  const built = buildCandidates(leads, checks, index, now);
  const maxItems = Number(args.get("max-items") ?? 120);
  const items = built.candidates.slice(0, maxItems);
  coverage.push({ channel: "verification", status: built.unresolved_urls.length ? "partial" : "ok", items: items.length,
    note: `${new Set(urls).size} URLs checked, ${built.unresolved_urls.length} unresolved dropped, ${built.dropped.length} leads dropped, ${built.skipped_in_library.length} already in library` });

  const scan = schema.ScanPayload.parse({ schema_version: 1, scan_key: scanKey, mode, started_at: started, finished_at: new Date().toISOString(),
    coverage: coverage.slice(0, 60).map((c) => ({ ...c, note: c.note.slice(0, 400) })), items });
  const report = { scan, report: { raw_leads: leads.length, grok_reported_cost_usd: Number(grokCost.toFixed(4)), skipped_in_library: built.skipped_in_library,
    dropped: built.dropped, unresolved_urls: built.unresolved_urls } };

  const out = args.get("out") ? resolve(String(args.get("out"))) : join(STATE_DIR, "scans", `${scanKey}.json`);
  mkdirSync(dirname(out), { recursive: true });
  if (live) {
    // Freeze the exact payload first; retries resend this file byte for byte.
    writeFileSync(out, JSON.stringify(scan, null, 2));
    writeFileSync(out.replace(/\.json$/, ".report.json"), JSON.stringify(report.report, null, 2));
    console.error(`Frozen scan: ${out} (${items.length} candidates)`);
    process.exit(await deliver(out));
  }
  writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`Dry run: ${items.length} candidates from ${leads.length} raw leads → ${out}`);
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
