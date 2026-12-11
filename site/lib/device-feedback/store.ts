import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "../auth-config";

export function feedbackWriter() {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("feedback_unavailable");
  return createClient(supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, options) => fetch(input, { ...options, signal: AbortSignal.timeout(6000) }) },
  });
}
