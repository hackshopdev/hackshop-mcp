import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { getKit, listKits, moderateKit, newKitSlug, rowToKitEntry, submitKit } from "../site/lib/kits/store";
import { parseKit } from "../site/lib/kits/parse";
import type { SupabaseClient } from "@supabase/supabase-js";

const SEED = readFileSync(new URL("../site/content/kits/plant-thirst-light.md", import.meta.url), "utf8");
const KIT = parseKit(SEED);
if (!KIT.ok) throw new Error("seed must parse");

const ID = "33333333-3333-4333-8333-333333333333";
const TOKEN = "44444444-4444-4444-8444-444444444444";
const OTHER = "55555555-5555-4555-8555-555555555555";

/**
 * A fake Supabase with the migration's moderation rules: submit_kit inserts
 * pending rows, approve_kit/hide_kit need the matching token, and selects
 * only see published rows.
 */
function fakeDb() {
  const rows: Array<{ id: string; slug: string; kit_md: string; status: string; moderation_token: string; created_at: string; published_at: string | null }> = [];
  const client = {
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      if (fn === "submit_kit") {
        rows.push({
          id: ID, slug: String(args.p_slug), kit_md: String(args.p_kit_md), status: "pending",
          moderation_token: TOKEN, created_at: "2026-12-15T10:00:00Z", published_at: null,
        });
        return { data: [{ id: ID, slug: args.p_slug, moderation_token: TOKEN }], error: null };
      }
      const row = rows.find((r) => r.id === args.p_id && r.moderation_token === args.p_token);
      if (!row) return { data: false, error: null };
      if (fn === "approve_kit") {
        row.status = "published";
        row.published_at ??= "2026-12-15T11:00:00Z";
      }
      if (fn === "hide_kit") row.status = "hidden";
      return { data: true, error: null };
    }),
    from: () => {
      const filters: Array<[string, unknown]> = [];
      const result = () => {
        const visible = rows.filter((r) => r.status === "published" && filters.every(([k, v]) => (r as Record<string, unknown>)[k] === v));
        return visible.map(({ moderation_token: _t, ...rest }) => rest);
      };
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: (key: string, value: unknown) => { filters.push([key, value]); return builder; },
        order: () => builder,
        limit: () => builder,
        maybeSingle: async () => ({ data: result()[0] ?? null, error: null }),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: result(), error: null }).then(resolve),
      };
      return builder;
    },
  };
  return { client: client as unknown as SupabaseClient, rows };
}

describe("kits store: submit and moderation token flow", () => {
  it("keeps a submitted kit pending and invisible until approved with the right token", async () => {
    const { client, rows } = fakeDb();
    const slug = newKitSlug("plant-thirst-light", () => "ab12c");
    const submitted = await submitKit(client, { slug, kitMd: SEED, kit: KIT.kit, displayName: "Hackshop" });
    expect(submitted).toEqual({ ok: true, id: ID, slug: "plant-thirst-light-ab12c", token: TOKEN });
    expect(rows[0]!.status).toBe("pending");

    expect(await getKit(slug, () => client)).toBeNull();
    expect((await listKits(() => client)).kits.map((k) => k.slug)).toEqual(["plant-thirst-light"]);

    expect(await moderateKit(client, ID, OTHER, "approve")).toBe("no_match");
    expect(await moderateKit(client, "not-a-uuid", TOKEN, "approve")).toBe("invalid");
    expect(rows[0]!.status).toBe("pending");

    expect(await moderateKit(client, ID, TOKEN, "approve")).toBe("done");
    const live = await getKit(slug, () => client);
    expect(live?.source).toBe("community");
    expect(live?.kit.header.title).toBe("Plant thirst light");
    const listed = await listKits(() => client);
    expect(listed.source).toBe("live");
    // Newest first: the dated community kit before the undated seed.
    expect(listed.kits.map((k) => k.slug)).toEqual([slug, "plant-thirst-light"]);

    expect(await moderateKit(client, ID, TOKEN, "hide")).toBe("done");
    expect(await getKit(slug, () => client)).toBeNull();
  });

  it("falls back to the seeds when the database is unreachable", async () => {
    const broken = { from: () => { throw new Error("fetch failed"); } } as unknown as SupabaseClient;
    const { kits, source } = await listKits(() => broken);
    expect(source).toBe("seed");
    expect(kits.map((k) => k.slug)).toEqual(["plant-thirst-light"]);
    expect((await getKit("plant-thirst-light", () => broken))?.source).toBe("seed");
    expect(await getKit("../etc/passwd", () => broken)).toBeNull();
  });

  it("drops published rows whose kit.md no longer passes the checks", () => {
    const row = { slug: "x-1", kit_md: SEED.replace("## Steps", "## Stuff"), status: "published", published_at: null, created_at: "2026-12-15T00:00:00Z" };
    expect(rowToKitEntry(row)).toBeNull();
    expect(rowToKitEntry({ ...row, kit_md: SEED })?.slug).toBe("x-1");
    expect(rowToKitEntry({ ...row, kit_md: SEED, status: "pending" })).toBeNull();
  });
});
