import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { supabasePublishableKey, supabaseUrl } from "../auth-config";
import { KIT_SLUG_RE, parseKit } from "./parse";
import { sortKits, type KitModerationAction } from "./present";
import { loadSeedKits, seedKitBySlug } from "./seeds";
import type { Kit, KitEntry } from "./types";

// Reads go through the anon (publishable) key, so RLS and the column grants
// in supabase/migrations/20261215230000_kits.sql decide what is visible.
// When the database is unreachable or the kits table doesn't exist yet,
// pages still render the committed seed kits.

const DB_TIMEOUT_MS = 4_000;
const LIST_MAX = 100;

export const PUBLIC_KIT_COLUMNS = "id,slug,display_name,kit_md,status,created_at,published_at";

export type KitsSource = "live" | "seed";

function timeoutFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const timeout = AbortSignal.timeout(DB_TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return fetch(input, { ...init, signal });
}

/** True when the site has a database to send submissions to. */
export function kitsDatabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

export function anonKitsClient(): SupabaseClient {
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: timeoutFetch },
  });
}

/** Client acting as the signed-in Clerk user (Clerk JWT as the access token). */
export function userKitsClient(getToken: () => Promise<string | null>): SupabaseClient {
  return createClient(supabaseUrl, supabasePublishableKey, {
    accessToken: async () => (await getToken()) ?? null,
    auth: { persistSession: false },
    global: { fetch: timeoutFetch },
  });
}

const PublishedRow = z.object({
  slug: z.string().regex(KIT_SLUG_RE),
  kit_md: z.string(),
  status: z.literal("published"),
  published_at: z.string().nullable(),
  created_at: z.string(),
});

/** A published row, re-validated from its kit.md. Null if it no longer parses. */
export function rowToKitEntry(row: unknown): KitEntry | null {
  const parsed = PublishedRow.safeParse(row);
  if (!parsed.success) return null;
  const kit = parseKit(parsed.data.kit_md);
  if (!kit.ok) return null;
  const when = parsed.data.published_at ?? parsed.data.created_at;
  return {
    slug: parsed.data.slug,
    kit: kit.kit,
    markdown: parsed.data.kit_md,
    source: "community",
    published_at: new Date(when).toISOString(),
  };
}

async function listPublished(client: SupabaseClient): Promise<KitEntry[]> {
  const { data, error } = await client
    .from("kits")
    .select(PUBLIC_KIT_COLUMNS)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(LIST_MAX);
  if (error || !Array.isArray(data)) throw new Error(error?.message ?? "no data");
  return data.map(rowToKitEntry).filter((entry): entry is KitEntry => entry !== null);
}

/** Seeds plus published community kits, newest first. Seeds win slug clashes. */
export async function listKits(
  client: () => SupabaseClient = anonKitsClient,
): Promise<{ kits: KitEntry[]; source: KitsSource }> {
  const seeds = loadSeedKits();
  try {
    const published = await listPublished(client());
    const seedSlugs = new Set(seeds.map((entry) => entry.slug));
    return {
      kits: sortKits([...seeds, ...published.filter((entry) => !seedSlugs.has(entry.slug))]),
      source: "live",
    };
  } catch (err) {
    console.warn(`[kits] list fell back to seeds: ${(err as Error).message}`);
    return { kits: sortKits(seeds), source: "seed" };
  }
}

export async function getKit(
  slug: string,
  client: () => SupabaseClient = anonKitsClient,
): Promise<KitEntry | null> {
  if (!KIT_SLUG_RE.test(slug)) return null;
  const seed = seedKitBySlug(slug);
  if (seed) return seed;
  try {
    const { data, error } = await client()
      .from("kits")
      .select(PUBLIC_KIT_COLUMNS)
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? rowToKitEntry(data) : null;
  } catch (err) {
    console.warn(`[kits] get ${slug} failed: ${(err as Error).message}`);
    return null;
  }
}

/** Slugs of published community kits, for the kits sitemap. */
export async function publishedKitSlugs(
  client: () => SupabaseClient = anonKitsClient,
): Promise<Array<{ slug: string; published_at: string | null }>> {
  try {
    const kits = await listPublished(client());
    return kits.map((entry) => ({ slug: entry.slug, published_at: entry.published_at }));
  } catch {
    return [];
  }
}

/** A fresh slug: the title's slug plus a short random suffix. */
export function newKitSlug(baseSlug: string, random: () => string = randomSuffix): string {
  const base = baseSlug.slice(0, 60).replace(/-+$/, "") || "kit";
  return `${base}-${random()}`;
}

function randomSuffix(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => (byte % 36).toString(36)).join("") + (bytes[0]! % 10).toString();
}

export type SubmitKitResult =
  | { ok: true; id: string; slug: string; token: string }
  | { ok: false; error: "sign_in_required" | "daily_limit" | "kits_unavailable" | "slug_taken" | "submit_failed" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Errors that mean the kits table or functions don't exist (migration not applied). */
function isMissingSchema(message: string): boolean {
  return /PGRST202|PGRST205|42883|42P01|could not find the function|does not exist|schema cache/i.test(message);
}

/** Insert a pending kit through submit_kit() as the signed-in user. */
export async function submitKit(
  client: SupabaseClient,
  input: { slug: string; kitMd: string; kit: Kit; displayName: string | null },
): Promise<SubmitKitResult> {
  try {
    const { data, error } = await client.rpc("submit_kit", {
      p_slug: input.slug,
      p_kit_md: input.kitMd,
      p_parsed: input.kit.header,
      p_display_name: input.displayName,
    });
    if (error) {
      const message = `${error.message ?? ""} ${(error as { code?: string }).code ?? ""}`;
      if (/daily_limit/.test(message)) return { ok: false, error: "daily_limit" };
      if (/sign_in_required|28000|PGRST30[0-3]/.test(message)) return { ok: false, error: "sign_in_required" };
      if (/23505|duplicate key/.test(message)) return { ok: false, error: "slug_taken" };
      if (isMissingSchema(message)) return { ok: false, error: "kits_unavailable" };
      console.error(`[kits] submit_kit failed: ${error.message}`);
      return { ok: false, error: "submit_failed" };
    }
    const row = (Array.isArray(data) ? data[0] : data) as
      | { id?: unknown; slug?: unknown; moderation_token?: unknown }
      | null
      | undefined;
    if (!row || !isUuid(row.id) || !isUuid(row.moderation_token) || typeof row.slug !== "string") {
      console.error("[kits] submit_kit returned no id");
      return { ok: false, error: "submit_failed" };
    }
    return { ok: true, id: row.id, slug: row.slug, token: row.moderation_token };
  } catch (err) {
    const message = (err as Error).message ?? "";
    console.error(`[kits] submit_kit error: ${message}`);
    return { ok: false, error: /fetch failed|abort|timeout|ENOTFOUND|ECONNREFUSED/i.test(message) ? "kits_unavailable" : "submit_failed" };
  }
}

export type ModerateKitResult = "done" | "no_match" | "invalid" | "failed";

/** Approve or hide a kit with the token from the moderation email. */
export async function moderateKit(
  client: SupabaseClient,
  id: unknown,
  token: unknown,
  action: KitModerationAction,
): Promise<ModerateKitResult> {
  if (!isUuid(id) || !isUuid(token)) return "invalid";
  try {
    const { data, error } = await client.rpc(action === "approve" ? "approve_kit" : "hide_kit", {
      p_id: id,
      p_token: token,
    });
    if (error) throw new Error(error.message);
    return data === true ? "done" : "no_match";
  } catch (err) {
    console.error(`[kits] ${action} failed: ${(err as Error).message}`);
    return "failed";
  }
}
