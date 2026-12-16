import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const SEED = readFileSync(new URL("../site/content/kits/plant-thirst-light.md", import.meta.url), "utf8");
const KIT_ID = "11111111-1111-4111-8111-111111111111";
const TOKEN = "22222222-2222-4222-8222-222222222222";

const globals = globalThis as typeof globalThis & {
  __clerkAuthMock?: unknown;
  __supabaseCreateClientMock?: unknown;
};

afterEach(() => {
  vi.resetModules();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  delete process.env.RESEND_API_KEY;
  delete process.env.CONTACT_TO_EMAIL;
  delete globals.__clerkAuthMock;
  delete globals.__supabaseCreateClientMock;
});

function signIn(userId: string | null) {
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test";
  globals.__clerkAuthMock = vi.fn(async () => ({ userId, getToken: async () => "clerk-jwt" }));
}

function mockSupabase(client: Record<string, unknown>) {
  const createClient = vi.fn(() => client);
  globals.__supabaseCreateClientMock = createClient;
  return createClient;
}

function post(body: unknown): Request {
  return new Request("https://www.hackshop.dev/api/kits", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 200)}` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/kits", () => {
  it("returns a clear 503 when sign-in (and so storage) isn't configured", async () => {
    const { POST } = await import("../site/app/api/kits/route");
    const response = await POST(post({ kit_md: SEED }));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: "kits_unavailable" });
  });

  it("rejects people who aren't signed in", async () => {
    signIn(null);
    const rpc = vi.fn();
    mockSupabase({ rpc });
    const { POST } = await import("../site/app/api/kits/route");
    const response = await POST(post({ kit_md: SEED }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "sign_in_required" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects invalid kits with field-level errors and stores nothing", async () => {
    signIn("user_1");
    const rpc = vi.fn();
    mockSupabase({ rpc });
    const { POST } = await import("../site/app/api/kits/route");
    const leaky = SEED.replace("category: home", "category: bathroom").replace("## Tips", "## Tips\n\nMail " + "someone" + "@" + "example.com");
    const response = await POST(post({ kit_md: leaky }));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("invalid_kit");
    expect(body.errors.map((e: { field: string }) => e.field)).toEqual(expect.arrayContaining(["category", "kit"]));
    expect(rpc).not.toHaveBeenCalled();

    const missing = await POST(post({ nope: true }));
    expect(missing.status).toBe(400);
    const notJson = await POST(post("{not json"));
    expect(notJson.status).toBe(400);
  });

  it("stores a valid kit as pending through submit_kit and emails Approve and Hide links", async () => {
    signIn("user_2");
    process.env.CONTACT_TO_EMAIL = "owner@hackshop.test";
    process.env.RESEND_API_KEY = "re_test";
    const rpc = vi.fn(async () => ({
      data: [{ id: KIT_ID, slug: "plant-thirst-light-ab12c", moderation_token: TOKEN }],
      error: null,
    }));
    const createClient = mockSupabase({ rpc });
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "email_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("../site/app/api/kits/route");
    const response = await POST(post({ kit_md: "```markdown\n" + SEED + "```" }));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ status: "pending", slug: "plant-thirst-light-ab12c", path: "/kits/plant-thirst-light-ab12c" });

    // Acting as the user: Clerk token as the Supabase access token.
    const options = (createClient.mock.calls[0] as unknown[])[2] as { accessToken: () => Promise<string> };
    expect(await options.accessToken()).toBe("clerk-jwt");
    expect(rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = rpc.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(fn).toBe("submit_kit");
    expect(args.p_slug).toMatch(/^plant-thirst-light-[a-z0-9]{5}$/);
    expect(args.p_kit_md).toBe(SEED.trim() + "\n"); // the code fence is removed
    expect((args.p_parsed as { title: string }).title).toBe("Plant thirst light");
    expect(args.p_display_name).toBe("Hackshop");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    const email = JSON.parse(String(init.body));
    expect(email.to).toEqual(["owner@hackshop.test"]);
    expect(email.text).toContain(`https://www.hackshop.dev/api/kits/moderate?id=${KIT_ID}&token=${TOKEN}&action=approve`);
    expect(email.text).toContain(`https://www.hackshop.dev/api/kits/moderate?id=${KIT_ID}&token=${TOKEN}&action=hide`);
    expect(email.html).not.toContain("<script");
  });

  it("maps a missing kits table or function (migration not applied) to 503", async () => {
    signIn("user_3");
    mockSupabase({ rpc: vi.fn(async () => ({ data: null, error: { message: "Could not find the function public.submit_kit", code: "PGRST202" } })) });
    const { POST } = await import("../site/app/api/kits/route");
    const response = await POST(post({ kit_md: SEED }));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toBe("kits_unavailable");
  });

  it("passes the database's daily limit through as 429", async () => {
    signIn("user_4");
    mockSupabase({ rpc: vi.fn(async () => ({ data: null, error: { message: "daily_limit", code: "P0001" } })) });
    const { POST } = await import("../site/app/api/kits/route");
    const response = await POST(post({ kit_md: SEED }));
    expect(response.status).toBe(429);
    expect((await response.json()).error).toBe("daily_limit");
  });

  it("rate-limits one user to 5 submissions an hour", async () => {
    signIn("user_5");
    mockSupabase({ rpc: vi.fn(async () => ({ data: [{ id: KIT_ID, slug: "plant-thirst-light-zz999", moderation_token: TOKEN }], error: null })) });
    const { POST } = await import("../site/app/api/kits/route");
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) statuses.push((await POST(post({ kit_md: SEED }))).status);
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
  });
});

describe("/api/kits/moderate", () => {
  const url = (action: string, id = KIT_ID, token = TOKEN) =>
    `https://www.hackshop.dev/api/kits/moderate?id=${id}&token=${token}&action=${action}`;

  it("GET only shows a confirm form, so link scanners change nothing", async () => {
    const rpc = vi.fn();
    mockSupabase({ rpc });
    const { GET } = await import("../site/app/api/kits/moderate/route");
    const response = await GET(new Request(url("approve")));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<form method="post"');
    expect(html).toContain("Approve and publish");
    expect(rpc).not.toHaveBeenCalled();
    expect((await GET(new Request(url("delete")))).status).toBe(400);
    expect((await GET(new Request(url("hide", "nope")))).status).toBe(400);
  });

  it("POST approves or hides through the token functions", async () => {
    const rpc = vi.fn(async () => ({ data: true, error: null }));
    mockSupabase({ rpc });
    const { POST } = await import("../site/app/api/kits/moderate/route");
    const approved = await POST(new Request(url("approve"), { method: "POST" }));
    expect(approved.status).toBe(200);
    expect(await approved.text()).toContain("Kit published");
    expect(rpc).toHaveBeenLastCalledWith("approve_kit", { p_id: KIT_ID, p_token: TOKEN });
    const hidden = await POST(new Request(url("hide"), { method: "POST" }));
    expect(await hidden.text()).toContain("Kit hidden");
    expect(rpc).toHaveBeenLastCalledWith("hide_kit", { p_id: KIT_ID, p_token: TOKEN });
  });

  it("POST with a wrong token says so", async () => {
    mockSupabase({ rpc: vi.fn(async () => ({ data: false, error: null })) });
    const { POST } = await import("../site/app/api/kits/moderate/route");
    expect((await POST(new Request(url("approve"), { method: "POST" }))).status).toBe(404);
  });
});
