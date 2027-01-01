import "server-only";
import { createClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { supabaseUrl } from "../auth-config";
import {
  DEVICE_ID_RE,
  PLAN_BUDGETS,
  PLAN_INTERACTIONS,
  PLAN_SENSING,
  PLAN_SIZES,
  PLAN_USE_SLUGS,
  oneOf,
  type AgentPlanRecord,
  type PlanBudget,
} from "./present";

// Records one anonymous row per successful hosted-MCP plan made by a recognized
// agent (see ../mcp/client-class), for the public
// "Recently planned with agents" feed on /kits. Only fixed categories and
// catalog ids are kept, each checked against its enum (or the catalog) here
// and again by the table's check constraints. The idea text, any free-text
// argument, notes, IP, request id, user agent and install id are never read
// into the record. Writing is fire-and-forget: it never fails or slows the
// tool call, and it is a no-op without the service-role key.

const WRITE_TIMEOUT_MS = 3_000;

/**
 * caller: an agent people use (Claude, ChatGPT, Codex, Cursor and so on).
 * unidentified: the request names only an HTTP library, or nothing. Counted
 * apart, because in practice these have been automated tests.
 */
export type McpTrafficClass = "caller" | "unidentified" | "qa" | "known_scanner";

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function budgetBucket(usd: unknown): PlanBudget | null {
  if (typeof usd !== "number" || !Number.isFinite(usd) || usd <= 0) return null;
  if (usd <= 25) return "under-25";
  if (usd <= 50) return "under-50";
  if (usd <= 100) return "under-100";
  return null;
}

/**
 * The record for a tool call, or null when there is nothing to keep. Reads
 * the tool OUTPUT for the board and use case, and only the four intake enum
 * answers from the arguments. `isCatalogDevice` must confirm the board.
 */
export function planRecordFromCall(
  toolName: string,
  args: unknown,
  output: unknown,
  isCatalogDevice: (deviceId: string) => boolean,
): AgentPlanRecord | null {
  const out = record(output);
  if (!out) return null;

  if (toolName === "plan_gadget") {
    // The planner may return alternatives for an unsupported reference device.
    // A rejected request has no selected build to put in the public feed.
    if (out.fit === "none") return null;
    const picks = Array.isArray(out.picks) ? out.picks : [];
    const deviceId = record(picks[0])?.device_id;
    if (typeof deviceId !== "string" || !DEVICE_ID_RE.test(deviceId) || !isCatalogDevice(deviceId)) return null;
    const answers = record(record(args)?.answers) ?? {};
    const useCase = record(out.use_case);
    const size = oneOf(PLAN_SIZES, answers.size) ?? oneOf(PLAN_SIZES, out.inferred_size);
    return {
      tool: "plan_gadget",
      device_id: deviceId,
      use_slug: oneOf(PLAN_USE_SLUGS, useCase?.slug),
      size,
      interaction: oneOf(PLAN_INTERACTIONS, answers.interaction),
      sensing: oneOf(PLAN_SENSING, answers.sensing),
      budget: oneOf(PLAN_BUDGETS, answers.budget) ?? budgetBucket(out.budget_usd),
    };
  }

  if (toolName === "get_build_plan") {
    const deviceId = out.device_id;
    if (typeof deviceId !== "string" || !DEVICE_ID_RE.test(deviceId) || !isCatalogDevice(deviceId)) return null;
    return {
      tool: "get_build_plan",
      device_id: deviceId,
      use_slug: null,
      size: null,
      interaction: null,
      sensing: null,
      budget: null,
    };
  }
  return null;
}

/** Insert one record with the service-role key. Resolves false on any problem. */
export async function writeAgentPlan(row: AgentPlanRecord): Promise<boolean> {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return false;
  try {
    const client = createClient(supabaseUrl, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(WRITE_TIMEOUT_MS) }) },
    });
    // Build the payload field by field so nothing else can ride along.
    const { error } = await client.from("agent_plans").insert({
      tool: row.tool,
      device_id: row.device_id,
      use_slug: row.use_slug,
      size: row.size,
      interaction: row.interaction,
      sensing: row.sensing,
      budget: row.budget,
    });
    if (error) {
      console.warn(`[agent-plans] insert failed: ${error.message}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn(`[agent-plans] insert error: ${(err as Error).message}`);
    return false;
  }
}

/**
 * Called from the hosted MCP after a tool runs. Skips QA, bots, unidentified
 * clients and failed calls; schedules the write after the response. Never throws.
 */
export function captureAgentPlan(input: {
  toolName: string;
  args: unknown;
  output: unknown;
  ok: boolean;
  trafficClass: McpTrafficClass;
  isCatalogDevice: (deviceId: string) => boolean;
}): void {
  try {
    if (!input.ok || input.trafficClass !== "caller") return;
    if (input.toolName !== "plan_gadget" && input.toolName !== "get_build_plan") return;
    const row = planRecordFromCall(input.toolName, input.args, input.output, input.isCatalogDevice);
    if (!row) return;
    if (!(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)) return;
    const write = () => writeAgentPlan(row).catch(() => false);
    try {
      after(write);
    } catch {
      // Outside a request scope (scripts): write without waiting.
      void write();
    }
  } catch (err) {
    console.warn(`[agent-plans] capture skipped: ${(err as Error).message}`);
  }
}
