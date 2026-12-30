import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "../auth-config";

// Email reminders for saved builds. The rules (confirm first, three at most,
// stop on done or unsubscribe) live in
// supabase/migrations/20261230210000_build_reminders.sql.

export interface ReminderRow {
  id: string;
  project_id: string;
  email: string;
  locale: "en" | "ja";
  device_id: string;
  source: string | null;
  done_steps: string[];
  status: "pending" | "active" | "stopped";
  email_token: string;
  browser_token: string;
  confirm_count: number;
  sent_count: number;
}

export type RequestResult =
  | ReminderRow
  | { status: "limited" }
  | { status: "active"; browser_token: string; email_token?: undefined };

function serviceKey() {
  return process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
}

export function remindersConfigured(): boolean {
  return Boolean(serviceKey());
}

async function rpc<T>(name: string, params: Record<string, unknown>): Promise<T> {
  const key = serviceKey();
  if (!key) throw new Error("reminders_unavailable");
  const client = createClient(supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8_000) }) },
  });
  const { data, error } = await client.rpc(name, params);
  if (error) {
    // Messages can quote a row, so log the code only.
    console.error(`[reminders] ${name} failed: ${error.code ?? "unknown"}`);
    throw new Error("reminders_unavailable");
  }
  return data as T;
}

export const requestReminder = (input: {
  projectId: string; email: string; locale: "en" | "ja"; deviceId: string; source: string | null; done: string[];
}) => rpc<RequestResult>("request_build_reminder", {
  p_project: input.projectId, p_email: input.email, p_locale: input.locale,
  p_device: input.deviceId, p_source: input.source, p_done: input.done,
});

export const confirmReminder = (token: string) =>
  rpc<ReminderRow | { status: "none" }>("confirm_build_reminder", { p_token: token });

export const unsubscribeReminders = (token: string) =>
  rpc<number>("unsubscribe_build_reminders", { p_token: token });

export const updateReminder = (token: string, done: string[] | null, stop: "finished" | "turned_off" | null) =>
  rpc<"pending" | "active" | "stopped" | "none">("update_build_reminder", { p_token: token, p_done: done, p_stop: stop });

export const claimReminders = (limit: number) => rpc<ReminderRow[]>("claim_build_reminders", { p_limit: limit });

export const releaseReminder = (row: ReminderRow) =>
  rpc<null>("release_build_reminder", { p_id: row.id, p_sent: row.sent_count });
