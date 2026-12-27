import "server-only";
import { createClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { supabaseUrl } from "../auth-config";
import type { McpTrafficClass } from "../agent-plans/capture";
import type { McpClient } from "./client-class";

// Daily totals of hosted MCP tool calls (public.mcp_tool_daily): one counter per
// day, traffic class, client label and tool. Every value is a fixed label, so a
// row says nothing about any single caller. Written after the response; it never
// fails or slows a tool call, and is a no-op without the service-role key.

const WRITE_TIMEOUT_MS = 3_000;

export interface McpToolCount {
  trafficClass: McpTrafficClass;
  client: McpClient;
  /** A known tool name, or "unknown". Never the caller's own text. */
  tool: string;
  ok: boolean;
}

async function writeCount(count: McpToolCount, key: string): Promise<void> {
  try {
    const client = createClient(supabaseUrl, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(WRITE_TIMEOUT_MS) }) },
    });
    const { error } = await client.rpc("count_mcp_tool_call", {
      p_traffic_class: count.trafficClass,
      p_client: count.client,
      p_tool: count.tool,
      p_ok: count.ok,
    });
    if (error) console.warn(`[mcp-counts] write failed: ${error.message}`);
  } catch (err) {
    console.warn(`[mcp-counts] write error: ${(err as Error).message}`);
  }
}

export function countMcpToolCall(count: McpToolCount): void {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return;
  const write = () => writeCount(count, key);
  try {
    after(write);
  } catch {
    // Outside a request scope (scripts, tests): write without waiting.
    void write();
  }
}
