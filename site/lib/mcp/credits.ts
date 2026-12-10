import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export type McpPlanTier = "free" | "pro" | "credits";

export interface McpPlanSpec {
  id: McpPlanTier;
  name: string;
  priceUsd: number;
  billingLabel: string;
  creditsLabel: string;
  credits: number;
  burstPer10Min: number;
  summary: string;
  features: readonly string[];
}

export const DEFAULT_FREE_DAILY_CALLS = 25;
export const PRO_MONTHLY_CREDITS = 2500;
export const CREDIT_PACK_CREDITS = 1000;
export const PRO_PRICE_USD = 19;
export const CREDIT_PACK_PRICE_USD = 12;
export const UPGRADE_PATH = "/pro";
export const UPGRADE_URL = "https://www.hackshop.dev/pro";

const PREVIEW_SANDBOX_FALLBACK_SECRET = "hackshop-preview-sandbox-gate-v1";
const MAX_LEDGER_BUCKETS = 10_000;

export const MCP_PLAN_CATALOG: readonly McpPlanSpec[] = [
  {
    id: "free",
    name: "Hosted Free",
    priceUsd: 0,
    billingLabel: "$0 / month",
    creditsLabel: `${DEFAULT_FREE_DAILY_CALLS} hosted tool calls / day`,
    credits: DEFAULT_FREE_DAILY_CALLS,
    burstPer10Min: 120,
    summary: "Open deterministic hardware lookup for personal agents, ChatGPT, and Claude connector discovery.",
    features: [
      `${DEFAULT_FREE_DAILY_CALLS} hosted tools/call credits per day`,
      "Unlimited tools/list, resources/read & discovery manifests",
      "All 10 deterministic Muse, firmware & reverse-engineering tools",
      "Unlimited free local stdio fallback via npx -y hackshop-mcp",
    ],
  },
  {
    id: "pro",
    name: "Hosted MCP Pro",
    priceUsd: PRO_PRICE_USD,
    billingLabel: `$${PRO_PRICE_USD} / month`,
    creditsLabel: "2,500 credits / month",
    credits: PRO_MONTHLY_CREDITS,
    burstPer10Min: 600,
    summary: "Dedicated Bearer API key for active builders, multi-agent coding loops, and high-throughput hosted calls.",
    features: [
      "2,500 monthly hosted MCP tool credits across Claude Code, Cursor & Codex",
      "Bearer token auth (Authorization: Bearer hs_pro_... or ?api_key=...)",
      "5x burst limit (600 requests / 10 min) with priority /api/propose quota",
      "Supports custom team workflows without managing local stdio binaries",
    ],
  },
  {
    id: "credits",
    name: "1,000 Credit Pack",
    priceUsd: CREDIT_PACK_PRICE_USD,
    billingLabel: `$${CREDIT_PACK_PRICE_USD} one-time`,
    creditsLabel: "1,000 non-expiring credits",
    credits: CREDIT_PACK_CREDITS,
    burstPer10Min: 600,
    summary: "Pay-as-you-go credit pack for hardware sprints, workshops, or sporadic burst automation.",
    features: [
      "1,000 hosted MCP tool credits with no recurring subscription",
      "Dedicated Bearer API key with 600 requests / 10 min burst headroom",
      "Instant fallback to local MIT stdio (npx -y hackshop-mcp) anytime",
    ],
  },
];

interface SignedTokenPayload {
  sub: string;
  tier: Exclude<McpPlanTier, "free">;
  credits: number;
  iat: number;
  exp?: number;
  sandbox?: boolean;
}

export interface McpCallerIdentity {
  tier: McpPlanTier;
  keyId: string | null;
  limit: number;
  sandbox: boolean;
  source: "anonymous" | "static_env" | "signed_token";
  expiresAtMs?: number;
}

export interface McpCreditCheckResult {
  allowed: boolean;
  status: 200 | 402;
  tier: McpPlanTier;
  keyId: string | null;
  sandbox: boolean;
  limit: number;
  used: number;
  remaining: number;
  cost: number;
  resetAt: string;
  upgradeUrl: string;
  toolNames: string[];
  simulatedExhaustion: boolean;
}

interface UsageBucket {
  used: number;
  resetAtMs: number;
}

const usageLedger = new Map<string, UsageBucket>();

export function resetMcpCreditLedger(): void {
  usageLedger.clear();
}

export function isProductionDeployment(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VERCEL_ENV === "production";
}

export function creditGateEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.MCP_CREDIT_GATE_ENABLED !== "false";
}

export function freeDailyLimit(env: NodeJS.ProcessEnv = process.env): number {
  const parsed = Number.parseInt(env.MCP_FREE_DAILY_CALLS ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_FREE_DAILY_CALLS;
}

function signingSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const configured = env.HACKSHOP_MCP_SIGNING_SECRET?.trim();
  if (configured) return configured;
  if (isProductionDeployment(env)) return null;
  return PREVIEW_SANDBOX_FALLBACK_SECRET;
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

/**
 * Mint an HMAC-signed MCP Pro or Preview Sandbox API key.
 * Sandbox tokens (`hs_prev_v1...`) are strictly rejected in Vercel Production.
 */
export function mintSignedMcpKey(
  input: {
    tier?: Exclude<McpPlanTier, "free">;
    credits?: number;
    sandbox?: boolean;
    ttlDays?: number;
    sub?: string;
  } = {},
  env: NodeJS.ProcessEnv = process.env,
  nowMs: number = Date.now(),
): string {
  const sandbox = input.sandbox ?? !isProductionDeployment(env);
  if (sandbox && isProductionDeployment(env)) {
    throw new Error("Preview sandbox tokens cannot be minted in production.");
  }
  const secret = signingSecret(env);
  if (!secret) {
    throw new Error("HACKSHOP_MCP_SIGNING_SECRET is required to mint production keys.");
  }
  const tier: Exclude<McpPlanTier, "free"> = input.tier ?? "pro";
  const defaultCredits = tier === "credits" ? CREDIT_PACK_CREDITS : PRO_MONTHLY_CREDITS;
  const defaultTtlDays = sandbox ? 7 : tier === "credits" ? 3650 : 35;
  const ttlMs = (input.ttlDays ?? defaultTtlDays) * 24 * 60 * 60 * 1000;
  const payload: SignedTokenPayload = {
    sub: input.sub ?? randomUUID().slice(0, 12),
    tier,
    credits: input.credits ?? defaultCredits,
    iat: Math.floor(nowMs / 1000),
    exp: Math.floor((nowMs + ttlMs) / 1000),
    sandbox,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded, secret);
  const prefix = sandbox ? "hs_prev_v1" : "hs_pro_v1";
  return `${prefix}.${encoded}.${sig}`;
}

export function verifySignedMcpKey(
  token: string,
  env: NodeJS.ProcessEnv = process.env,
  nowMs: number = Date.now(),
): McpCallerIdentity | null {
  const trimmed = token.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 3) return null;
  const [prefix, encoded, sig] = parts;
  if (prefix !== "hs_pro_v1" && prefix !== "hs_prev_v1") return null;
  if (prefix === "hs_prev_v1" && isProductionDeployment(env)) return null;

  const secret = signingSecret(env);
  if (!secret) return null;

  const expectedSig = signPayload(encoded, secret);
  const actualBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }

  let payload: SignedTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SignedTokenPayload;
  } catch {
    return null;
  }

  if (!payload || typeof payload.sub !== "string") return null;
  if (payload.tier !== "pro" && payload.tier !== "credits") return null;
  if (typeof payload.credits !== "number" || !Number.isFinite(payload.credits) || payload.credits <= 0) {
    return null;
  }
  if (typeof payload.exp === "number" && payload.exp * 1000 <= nowMs) {
    return null;
  }
  if (payload.sandbox && isProductionDeployment(env)) {
    return null;
  }

  return {
    tier: payload.tier,
    keyId: `${prefix}:${payload.sub}`,
    limit: Math.floor(payload.credits),
    sandbox: Boolean(payload.sandbox || prefix === "hs_prev_v1"),
    source: "signed_token",
    expiresAtMs: typeof payload.exp === "number" ? payload.exp * 1000 : undefined,
  };
}

function parseStaticProKeys(env: NodeJS.ProcessEnv): Map<string, { tier: Exclude<McpPlanTier, "free">; credits: number }> {
  const out = new Map<string, { tier: Exclude<McpPlanTier, "free">; credits: number }>();
  const raw = env.HACKSHOP_MCP_PRO_KEYS?.trim();
  if (!raw) return out;

  if (raw.startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as Record<string, { tier?: string; credits?: number }>;
      for (const [key, cfg] of Object.entries(parsed)) {
        if (!key.trim()) continue;
        const tier = cfg?.tier === "credits" ? "credits" : "pro";
        const credits =
          typeof cfg?.credits === "number" && cfg.credits > 0
            ? Math.floor(cfg.credits)
            : tier === "credits"
              ? CREDIT_PACK_CREDITS
              : PRO_MONTHLY_CREDITS;
        out.set(key.trim(), { tier, credits });
      }
      return out;
    } catch {
      return out;
    }
  }

  for (const token of raw.split(",")) {
    const clean = token.trim();
    if (clean) out.set(clean, { tier: "pro", credits: PRO_MONTHLY_CREDITS });
  }
  return out;
}

export function extractMcpApiKey(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth) {
    const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
    if (match?.[1]?.trim()) return match[1].trim();
  }
  const headerKey = request.headers.get("x-hackshop-api-key")?.trim();
  if (headerKey) return headerKey;

  try {
    const url = new URL(request.url);
    const paramKey = url.searchParams.get("api_key")?.trim();
    if (paramKey) return paramKey;
  } catch {
    // Ignore invalid URL
  }
  return null;
}

export function resolveMcpCaller(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
  nowMs: number = Date.now(),
): McpCallerIdentity {
  const token = extractMcpApiKey(request);
  if (token) {
    const staticEntry = parseStaticProKeys(env).get(token);
    if (staticEntry) {
      return {
        tier: staticEntry.tier,
        keyId: `env:${token.slice(0, 12)}`,
        limit: staticEntry.credits,
        sandbox: false,
        source: "static_env",
      };
    }
    const verified = verifySignedMcpKey(token, env, nowMs);
    if (verified) return verified;
  }

  return {
    tier: "free",
    keyId: null,
    limit: freeDailyLimit(env),
    sandbox: false,
    source: "anonymous",
  };
}

export function clientIpFromRequest(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip")?.trim() ??
    "unknown"
  );
}

function nextUtcMidnightMs(nowMs: number): number {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
}

function nextUtcMonthMs(nowMs: number): number {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, 0, 0);
}

function pruneExpiredBuckets(nowMs: number): void {
  if (usageLedger.size < MAX_LEDGER_BUCKETS) return;
  for (const [key, bucket] of usageLedger) {
    if (bucket.resetAtMs <= nowMs) usageLedger.delete(key);
  }
}

export function inspectRpcBody(rpcBody: unknown): {
  cost: number;
  toolNames: string[];
  rpcId: string | number | null;
} {
  const items = Array.isArray(rpcBody) ? rpcBody : rpcBody && typeof rpcBody === "object" ? [rpcBody] : [];
  let cost = 0;
  const toolNames: string[] = [];
  let rpcId: string | number | null = null;

  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const record = item as { id?: unknown; method?: unknown; params?: unknown };
    if (rpcId === null && (typeof record.id === "string" || typeof record.id === "number")) {
      rpcId = record.id;
    }
    if (record.method === "tools/call") {
      cost += 1;
      const params = record.params as { name?: unknown } | undefined;
      if (params && typeof params.name === "string" && params.name.trim()) {
        toolNames.push(params.name.trim());
      }
    }
  }

  return { cost, toolNames, rpcId };
}

function bucketKeyForCaller(request: Request, caller: McpCallerIdentity, nowMs: number): { key: string; resetAtMs: number } {
  if (caller.keyId) {
    if (caller.tier === "credits") {
      return {
        key: `credits:${caller.keyId}`,
        resetAtMs: caller.expiresAtMs ?? nowMs + 3650 * 24 * 60 * 60 * 1000,
      };
    }
    const monthTag = new Date(nowMs).toISOString().slice(0, 7);
    return {
      key: `${caller.tier}:${monthTag}:${caller.keyId}`,
      resetAtMs: nextUtcMonthMs(nowMs),
    };
  }
  const dayTag = new Date(nowMs).toISOString().slice(0, 10);
  return {
    key: `free:${dayTag}:${clientIpFromRequest(request)}`,
    resetAtMs: nextUtcMidnightMs(nowMs),
  };
}

function isSimulatedExhaustion(request: Request, env: NodeJS.ProcessEnv): boolean {
  if (isProductionDeployment(env)) return false;
  try {
    const url = new URL(request.url);
    return url.searchParams.get("preview_exhausted") === "1";
  } catch {
    return false;
  }
}

export function readMcpCallerCredits(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
  nowMs: number = Date.now(),
): McpCreditCheckResult {
  const caller = resolveMcpCaller(request, env, nowMs);
  const { key, resetAtMs } = bucketKeyForCaller(request, caller, nowMs);
  const existing = usageLedger.get(key);
  const used = existing && existing.resetAtMs > nowMs ? existing.used : 0;
  const remaining = Math.max(0, caller.limit - used);

  return {
    allowed: true,
    status: 200,
    tier: caller.tier,
    keyId: caller.keyId,
    sandbox: caller.sandbox,
    limit: caller.limit,
    used,
    remaining,
    cost: 0,
    resetAt: new Date(resetAtMs).toISOString(),
    upgradeUrl: UPGRADE_URL,
    toolNames: [],
    simulatedExhaustion: false,
  };
}

export function checkAndConsumeMcpCredits(
  request: Request,
  rpcBody: unknown,
  env: NodeJS.ProcessEnv = process.env,
  nowMs: number = Date.now(),
): McpCreditCheckResult {
  const caller = resolveMcpCaller(request, env, nowMs);
  const { cost, toolNames } = inspectRpcBody(rpcBody);
  const { key, resetAtMs } = bucketKeyForCaller(request, caller, nowMs);
  pruneExpiredBuckets(nowMs);

  const existing = usageLedger.get(key);
  const used = existing && existing.resetAtMs > nowMs ? existing.used : 0;
  const simulatedExhaustion = cost > 0 && caller.tier === "free" && isSimulatedExhaustion(request, env);

  if (!creditGateEnabled(env) || cost === 0) {
    return {
      allowed: true,
      status: 200,
      tier: caller.tier,
      keyId: caller.keyId,
      sandbox: caller.sandbox,
      limit: caller.limit,
      used,
      remaining: Math.max(0, caller.limit - used),
      cost: 0,
      resetAt: new Date(resetAtMs).toISOString(),
      upgradeUrl: UPGRADE_URL,
      toolNames,
      simulatedExhaustion: false,
    };
  }

  if (simulatedExhaustion || used + cost > caller.limit) {
    return {
      allowed: false,
      status: 402,
      tier: caller.tier,
      keyId: caller.keyId,
      sandbox: caller.sandbox,
      limit: caller.limit,
      used: simulatedExhaustion ? caller.limit : used,
      remaining: 0,
      cost,
      resetAt: new Date(resetAtMs).toISOString(),
      upgradeUrl: UPGRADE_URL,
      toolNames,
      simulatedExhaustion,
    };
  }

  const nextUsed = used + cost;
  usageLedger.set(key, { used: nextUsed, resetAtMs });

  return {
    allowed: true,
    status: 200,
    tier: caller.tier,
    keyId: caller.keyId,
    sandbox: caller.sandbox,
    limit: caller.limit,
    used: nextUsed,
    remaining: Math.max(0, caller.limit - nextUsed),
    cost,
    resetAt: new Date(resetAtMs).toISOString(),
    upgradeUrl: UPGRADE_URL,
    toolNames,
    simulatedExhaustion: false,
  };
}

export function creditHeaders(check: McpCreditCheckResult): Record<string, string> {
  return {
    "X-Hackshop-Plan": check.tier,
    "X-Hackshop-Credits-Limit": String(check.limit),
    "X-Hackshop-Credits-Remaining": String(check.remaining),
    "X-Hackshop-Credits-Reset": check.resetAt,
    "X-Hackshop-Upgrade-Url": check.upgradeUrl,
  };
}

export function creditGateErrorResponse(
  rpcId: string | number | null,
  check: McpCreditCheckResult,
  corsHeaders: Readonly<Record<string, string>>,
): Response {
  const planText =
    check.tier === "free"
      ? `Free daily MCP credit limit reached (${check.limit}/${check.limit} hosted calls used today).`
      : `Hosted MCP ${check.tier} credit balance exhausted (${check.limit} credits).`;

  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: rpcId,
      error: {
        code: -32002,
        message:
          `${planText} Upgrade to Hosted MCP Pro ($${PRO_PRICE_USD}/mo for 2,500 credits) or grab a 1,000-credit pack ($${CREDIT_PACK_PRICE_USD}) at ${check.upgradeUrl} — or run \`npx -y hackshop-mcp\` locally for unlimited MIT stdio access.`,
        data: {
          code: "CREDITS_EXHAUSTED",
          plan: check.tier,
          limit: check.limit,
          remaining: 0,
          reset_at: check.resetAt,
          upgrade_url: check.upgradeUrl,
          local_alternative: "npx -y hackshop-mcp",
          simulated_preview_gate: check.simulatedExhaustion,
        },
      },
    }),
    {
      status: 402,
      headers: {
        ...corsHeaders,
        ...creditHeaders(check),
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
}

export function stripeCheckoutConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(
    env.STRIPE_SECRET_KEY?.trim() &&
      env.STRIPE_MCP_PRO_PRICE_ID?.trim() &&
      env.STRIPE_MCP_CREDITS_PRICE_ID?.trim() &&
      signingSecret(env),
  );
}
