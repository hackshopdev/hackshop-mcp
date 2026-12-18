import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { supabasePublishableKey, supabaseUrl } from "../auth-config";
import {
  DEVICE_ID_RE,
  PLAN_BUDGETS,
  PLAN_INTERACTIONS,
  PLAN_SENSING,
  PLAN_SIZES,
  PLAN_TOOLS,
  PLAN_USE_SLUGS,
  type AgentPlanRow,
} from "./present";

// Reads the public, delayed and de-duplicated view of anonymous agent plans
// through recent_agent_plans(). Any failure (no table yet, offline) gives an
// empty list, and the /kits page then hides the section.

const FEED_MAX = 30;

function anonClient(): SupabaseClient {
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(3_000) }) },
  });
}

const Row = z.object({
  last_at: z.string(),
  tool: z.enum(PLAN_TOOLS),
  device_id: z.string().regex(DEVICE_ID_RE),
  use_slug: z.enum(PLAN_USE_SLUGS).nullable(),
  size: z.enum(PLAN_SIZES).nullable(),
  interaction: z.enum(PLAN_INTERACTIONS).nullable(),
  sensing: z.enum(PLAN_SENSING).nullable(),
  budget: z.enum(PLAN_BUDGETS).nullable(),
  plan_count: z.coerce.number().int().min(1),
});

export function toAgentPlanRows(data: unknown): AgentPlanRow[] {
  if (!Array.isArray(data)) return [];
  return data
    .map((row) => Row.safeParse(row))
    .filter((result) => result.success)
    .map((result) => {
      const row = result.data!;
      return { ...row, last_at: new Date(row.last_at).toISOString() };
    })
    .slice(0, FEED_MAX);
}

export async function listRecentAgentPlans(
  client: () => SupabaseClient = anonClient,
): Promise<AgentPlanRow[]> {
  try {
    const { data, error } = await client().rpc("recent_agent_plans", { p_limit: FEED_MAX });
    if (error) throw new Error(error.message);
    return toAgentPlanRows(data);
  } catch (err) {
    console.warn(`[agent-plans] feed unavailable: ${(err as Error).message}`);
    return [];
  }
}
