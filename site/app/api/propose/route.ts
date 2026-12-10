import { NextResponse, after } from "next/server";
import { proposeInput } from "@/lib/types";
import { loadCatalog } from "@/lib/catalog";
import { propose } from "@/lib/propose";
import { loadPremiumCatalog, proposePremium } from "@/lib/premium";
import {
  generateBuildCandidates,
  shouldOfferSimulationCandidates,
} from "@/lib/build-candidates";
import {
  anonymousRequestId,
  captureServerEvent,
  classifyUserAgent,
  requestCallerKind,
  type ServerEventProperties,
} from "@/lib/serverAnalytics";
import { resolveMcpCaller } from "@/lib/mcp/credits";

export const runtime = "nodejs";
// Per Vercel knowledge: default function timeout is 300s on Fluid Compute.
// This endpoint typically returns in 3-8s with Haiku. 60s ceiling is plenty.
export const maxDuration = 60;

// Naive in-process rate limit. A single Fluid Compute instance reuses memory
// across concurrent invocations, so this catches the common abuse pattern.
// For production, swap for Upstash Redis / Vercel KV via the marketplace.
//
// Off switches:
//   SKIP_RATE_LIMIT=true     -> no rate limiting at all
//   RATE_LIMIT_PER_HOUR=200  -> override the per-IP cap (default 200/hr)
//
// Default of 200/hr is generous for active dogfooding. At Haiku pricing
// (~$0.002/call) the absolute-worst single-IP cost is ~$0.40/hour, ~$10/day.
// Bound that in your Anthropic console with a monthly spend cap.
const SKIP = process.env.SKIP_RATE_LIMIT === "true";
const RATE_LIMIT = parseInt(process.env.RATE_LIMIT_PER_HOUR ?? "200", 10);
const PRO_RATE_LIMIT = parseInt(process.env.PRO_RATE_LIMIT_PER_HOUR ?? "1000", 10);
const RATE_WINDOW_MS = 60 * 60 * 1000;
const buckets = new Map<string, { count: number; resetAt: number }>();
// Opportunistic eviction: an unbounded map leaks one entry per distinct IP
// forever. When it grows past this many entries, drop expired buckets.
const MAX_BUCKETS = 10_000;

function pruneExpiredBuckets(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [ip, b] of buckets) {
    if (b.resetAt < now) buckets.delete(ip);
  }
}

function rateLimit(key: string, maxRequests: number): { ok: true } | { ok: false; resetIn: number } {
  if (SKIP) return { ok: true };
  const now = Date.now();
  pruneExpiredBuckets(now);
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { ok: true };
  }
  if (b.count >= maxRequests) {
    return { ok: false, resetIn: Math.ceil((b.resetAt - now) / 1000) };
  }
  b.count += 1;
  return { ok: true };
}

// Server-side receipt for every served proposal, so direct API callers
// (agents, scripts) show up even though they never load posthog-js.
function trackServed(
  req: Request,
  startedAt: number,
  status: number,
  properties: ServerEventProperties = {},
): void {
  after(() =>
    captureServerEvent({
      event: "api_propose_served",
      distinctId: anonymousRequestId(req),
      properties: {
        ...properties,
        status,
        duration_ms: Date.now() - startedAt,
        caller: requestCallerKind(req),
        client_family: classifyUserAgent(req.headers.get("user-agent")),
        surface: "api",
      },
    }),
  );
}

export async function POST(req: Request): Promise<Response> {
  const startedAt = Date.now();
  const caller = resolveMcpCaller(req);
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";
  const effectiveLimit = caller.tier === "free" ? RATE_LIMIT : PRO_RATE_LIMIT;
  const limitKey = caller.keyId ?? ip;
  const limit = rateLimit(limitKey, effectiveLimit);
  if (!limit.ok) {
    trackServed(req, startedAt, 429, { tier: caller.tier });
    return NextResponse.json(
      {
        error: `Rate limit hit. Try again in ${limit.resetIn}s. (${effectiveLimit} requests/hour.)`,
      },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = proposeInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 },
    );
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    const buildCandidates = shouldOfferSimulationCandidates(
      parsed.data.idea,
      Boolean(parsed.data.include_premium),
    )
      ? generateBuildCandidates(
          parsed.data.idea,
          undefined,
          parsed.data.budget_usd,
        )
      : [];
    trackServed(req, startedAt, 200, {
      degraded: true,
      proposal_count: 0,
      build_candidate_count: buildCandidates.length,
    });
    return NextResponse.json({
      proposals: [],
      reasoning:
        "The recommendation model is not configured, but deterministic physics-ready builds are still available.",
      degraded: true,
      message:
        buildCandidates.length > 0
          ? "Showing deterministic premium robot builds; configure ANTHROPIC_API_KEY for broader recommendations."
          : "Configure ANTHROPIC_API_KEY for hardware recommendations.",
      build_candidates: buildCandidates,
      ...(parsed.data.include_premium
        ? { premium_proposals: [], premium_status: "error" as const }
        : {}),
    });
  }

  const { devices } = loadCatalog();

  // Run primary (used hardware) and premium (open-source new) in parallel
  // when include_premium is set. Used hardware is the lead path either way.
  // Wrap premium in a settled result so a premium failure never sinks the
  // primary proposal, but we still distinguish empty (no fit) from error.
  const [result, premiumOutcome] = await Promise.all([
    propose(parsed.data, devices),
    parsed.data.include_premium
      ? proposePremium(parsed.data.idea, loadPremiumCatalog()).then(
          (proposals) => ({ ok: true as const, proposals }),
          (err: unknown) => ({ ok: false as const, err }),
        )
      : Promise.resolve(null),
  ]);

  if (premiumOutcome) {
    if (premiumOutcome.ok) {
      result.premium_proposals = premiumOutcome.proposals;
      result.premium_status = premiumOutcome.proposals.length ? "ok" : "empty";
    } else {
      result.premium_proposals = [];
      result.premium_status = "error";
    }
  }

  if (
    shouldOfferSimulationCandidates(
      parsed.data.idea,
      Boolean(parsed.data.include_premium),
    )
  ) {
    const recommendedPremiumIds =
      premiumOutcome?.ok === true
        ? premiumOutcome.proposals.map((proposal) => proposal.id)
        : [];
    const candidates = generateBuildCandidates(
      parsed.data.idea,
      undefined,
      parsed.data.budget_usd,
    );
    const preferredOrder = new Map(
      recommendedPremiumIds.map((deviceId, index) => [deviceId, index]),
    );
    result.build_candidates = candidates.sort((left, right) => {
      const leftRank = preferredOrder.get(left.chassis_device_id);
      const rightRank = preferredOrder.get(right.chassis_device_id);
      return (leftRank ?? Number.MAX_SAFE_INTEGER) -
        (rightRank ?? Number.MAX_SAFE_INTEGER);
    });
  } else {
    result.build_candidates = [];
  }

  trackServed(req, startedAt, 200, {
    degraded: Boolean(result.degraded),
    proposal_count: result.proposals.length,
    build_candidate_count: result.build_candidates?.length ?? 0,
    include_premium: Boolean(parsed.data.include_premium),
    premium_status: result.premium_status,
  });
  return NextResponse.json(result);
}
