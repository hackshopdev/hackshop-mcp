import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as mcpPost, GET as mcpGet } from "../site/app/mcp/route";
import { GET as creditsGet, POST as creditsPost } from "../site/app/api/mcp/credits/route";
import { GET as checkoutGet, POST as checkoutPost } from "../site/app/api/mcp/checkout/route";
import { AgentConnect } from "../site/components/AgentConnect";
import { HardwareKitStrip } from "../site/components/HardwareKitStrip";
import {
  hardwareKitForEditorialPost,
  hardwareKitForFirmwarePlaybook,
  MUSE_PICKER_STARTER_KIT,
} from "../site/lib/affiliate-kits";
import { getEditorialPost } from "../site/lib/editorial";
import { getFirmwarePlaybookBySlug } from "../site/lib/firmware-pages";
import {
  mintSignedMcpKey,
  resetMcpCreditLedger,
  verifySignedMcpKey,
} from "../site/lib/mcp/credits";

const MCP_HEADERS = {
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
};

describe("Hardware affiliate blocks across top ESP32, port-finder & firmware guides", () => {
  const origAmazonTag = process.env.AMAZON_ASSOCIATE_TAG;
  const origEbayCampId = process.env.EBAY_CAMPAIGN_ID;

  afterEach(() => {
    if (origAmazonTag === undefined) delete process.env.AMAZON_ASSOCIATE_TAG;
    else process.env.AMAZON_ASSOCIATE_TAG = origAmazonTag;
    if (origEbayCampId === undefined) delete process.env.EBAY_CAMPAIGN_ID;
    else process.env.EBAY_CAMPAIGN_ID = origEbayCampId;
  });

  it("assigns curated bench/hardware kits to ESP32 flashing, Muse setup, and firmware pages", () => {
    const flashing = getEditorialPost("safe-firmware-flashing-a-preflight-and-recovery-checklist");
    expect(flashing).toBeDefined();
    const flashingKit = hardwareKitForEditorialPost(flashing!);
    expect(flashingKit).not.toBeNull();
    expect(flashingKit!.items.some((item) => /USB-C Data/i.test(item.name))).toBe(true);
    expect(flashingKit!.items.some((item) => /CP2102/i.test(item.name))).toBe(true);

    const setups = getEditorialPost("best-muse-gadget-setups");
    expect(setups).toBeDefined();
    const setupsKit = hardwareKitForEditorialPost(setups!);
    expect(setupsKit).not.toBeNull();
    expect(setupsKit!.items.some((item) => /SenseCAP Watcher/i.test(item.name))).toBe(true);

    const printing = getEditorialPost("should-you-buy-a-3d-printer");
    expect(printing).toBeDefined();
    expect(hardwareKitForEditorialPost(printing!)).toBeNull();

    const playbook = getFirmwarePlaybookBySlug("techo5-echo-dot-2");
    expect(playbook).toBeDefined();
    const fwKit = hardwareKitForFirmwarePlaybook(playbook!);
    expect(fwKit.items.length).toBeGreaterThanOrEqual(3);
    expect(fwKit.items.length).toBeLessThanOrEqual(4);
    expect(MUSE_PICKER_STARTER_KIT.length).toBe(4);
  });

  it("renders sponsored affiliate links with tags when configured and keeps disclosure visible", () => {
    process.env.AMAZON_ASSOCIATE_TAG = "hackshop-20";
    process.env.EBAY_CAMPAIGN_ID = "5339999999";

    const html = renderToStaticMarkup(
      createElement(HardwareKitStrip, {
        eyebrow: "Bench & recovery gear",
        heading: "ESP32 flashing bench kit",
        intro: "Verified data cables and UART adapters.",
        items: MUSE_PICKER_STARTER_KIT.slice(0, 2),
        surface: "resource:safe-firmware-flashing",
      }),
    );

    expect(html).toContain('rel="sponsored noopener noreferrer"');
    expect(html).toContain("tag=hackshop-20");
    expect(html).toContain("campid=5339999999");
    expect(html).toContain("Affiliate disclosure:");
    expect(html).toContain("Buy on Amazon");
    expect(html).toContain("Check eBay");
  });

  it("never leaks affiliate params into hosted MCP get_build_plan JSON", async () => {
    process.env.AMAZON_ASSOCIATE_TAG = "hackshop-20";
    process.env.EBAY_CAMPAIGN_ID = "5339999999";

    const res = await mcpPost(
      new Request("https://www.hackshop.dev/mcp", {
        method: "POST",
        headers: { ...MCP_HEADERS, "x-forwarded-for": "198.51.100.201" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "get_build_plan", arguments: { device_id: "m5stack-sticks3" } },
        }),
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(JSON.stringify(json.result.structuredContent)).not.toMatch(/[?&](?:tag|campid|affiliate_id)=/i);
  });
});

describe("Hosted MCP Pro tier & credit gate", () => {
  const origVercelEnv = process.env.VERCEL_ENV;
  const origDailyLimit = process.env.MCP_FREE_DAILY_CALLS;
  const origSigningSecret = process.env.HACKSHOP_MCP_SIGNING_SECRET;
  const origStripeKey = process.env.STRIPE_SECRET_KEY;
  const origProPrice = process.env.STRIPE_MCP_PRO_PRICE_ID;
  const origCreditsPrice = process.env.STRIPE_MCP_CREDITS_PRICE_ID;

  beforeEach(() => {
    resetMcpCreditLedger();
    delete process.env.VERCEL_ENV;
    delete process.env.MCP_FREE_DAILY_CALLS;
    delete process.env.HACKSHOP_MCP_SIGNING_SECRET;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_MCP_PRO_PRICE_ID;
    delete process.env.STRIPE_MCP_CREDITS_PRICE_ID;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetMcpCreditLedger();
    if (origVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = origVercelEnv;
    if (origDailyLimit === undefined) delete process.env.MCP_FREE_DAILY_CALLS;
    else process.env.MCP_FREE_DAILY_CALLS = origDailyLimit;
    if (origSigningSecret === undefined) delete process.env.HACKSHOP_MCP_SIGNING_SECRET;
    else process.env.HACKSHOP_MCP_SIGNING_SECRET = origSigningSecret;
    if (origStripeKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = origStripeKey;
    if (origProPrice === undefined) delete process.env.STRIPE_MCP_PRO_PRICE_ID;
    else process.env.STRIPE_MCP_PRO_PRICE_ID = origProPrice;
    if (origCreditsPrice === undefined) delete process.env.STRIPE_MCP_CREDITS_PRICE_ID;
    else process.env.STRIPE_MCP_CREDITS_PRICE_ID = origCreditsPrice;
  });

  it("keeps discovery methods unmetered and enforces free daily tool quota with HTTP 402", async () => {
    process.env.MCP_FREE_DAILY_CALLS = "2";
    const ip = "198.51.100.210";

    const listRes = await mcpPost(
      new Request("https://www.hackshop.dev/mcp", {
        method: "POST",
        headers: { ...MCP_HEADERS, "x-forwarded-for": ip },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
    );
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get("x-hackshop-plan")).toBe("free");
    expect(listRes.headers.get("x-hackshop-credits-remaining")).toBe("2");

    for (const expectedRemaining of ["1", "0"]) {
      const okRes = await mcpPost(
        new Request("https://www.hackshop.dev/mcp", {
          method: "POST",
          headers: { ...MCP_HEADERS, "x-forwarded-for": ip },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 2,
            method: "tools/call",
            params: { name: "intake_gadget", arguments: {} },
          }),
        }),
      );
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get("x-hackshop-credits-remaining")).toBe(expectedRemaining);
    }

    const gatedRes = await mcpPost(
      new Request("https://www.hackshop.dev/mcp", {
        method: "POST",
        headers: { ...MCP_HEADERS, "x-forwarded-for": ip },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 99,
          method: "tools/call",
          params: { name: "intake_gadget", arguments: {} },
        }),
      }),
    );
    expect(gatedRes.status).toBe(402);
    expect(gatedRes.headers.get("access-control-expose-headers")).toBe("mcp-session-id");
    expect(gatedRes.headers.get("x-hackshop-credits-remaining")).toBe("0");
    expect(gatedRes.headers.get("x-hackshop-upgrade-url")).toBe("https://www.hackshop.dev/pro");

    const gatedJson = await gatedRes.json();
    expect(gatedJson.id).toBe(99);
    expect(gatedJson.error.code).toBe(-32002);
    expect(gatedJson.error.data.code).toBe("CREDITS_EXHAUSTED");
    expect(gatedJson.error.data.local_alternative).toBe("npx -y hackshop-mcp");
  });

  it("supports preview sandbox key minting & Bearer auth while blocking sandbox keys in production", async () => {
    const mintRes = await creditsPost(
      new Request("https://www.hackshop.dev/api/mcp/credits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tier: "pro" }),
      }),
    );
    expect(mintRes.status).toBe(200);
    const minted = (await mintRes.json()) as { apiKey: string; tier: string; credits: number };
    expect(minted.apiKey).toMatch(/^hs_prev_v1\./);
    expect(minted.tier).toBe("pro");
    expect(minted.credits).toBe(2500);

    const proCall = await mcpPost(
      new Request("https://www.hackshop.dev/mcp", {
        method: "POST",
        headers: {
          ...MCP_HEADERS,
          authorization: `Bearer ${minted.apiKey}`,
          "x-forwarded-for": "198.51.100.211",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "intake_gadget", arguments: {} },
        }),
      }),
    );
    expect(proCall.status).toBe(200);
    expect(proCall.headers.get("x-hackshop-plan")).toBe("pro");
    expect(proCall.headers.get("x-hackshop-credits-limit")).toBe("2500");
    expect(proCall.headers.get("x-hackshop-credits-remaining")).toBe("2499");

    const statusRes = await creditsGet(
      new Request("https://www.hackshop.dev/api/mcp/credits", {
        headers: { authorization: `Bearer ${minted.apiKey}` },
      }),
    );
    const statusJson = (await statusRes.json()) as { tier: string; remaining: number; used: number };
    expect(statusJson.tier).toBe("pro");
    expect(statusJson.used).toBe(1);
    expect(statusJson.remaining).toBe(2499);

    // Production guard: sandbox keys are rejected and minting returns 403.
    process.env.VERCEL_ENV = "production";
    expect(verifySignedMcpKey(minted.apiKey)).toBeNull();
    expect(() => mintSignedMcpKey({ sandbox: true })).toThrow();

    const prodMintRes = await creditsPost(
      new Request("https://www.hackshop.dev/api/mcp/credits", { method: "POST" }),
    );
    expect(prodMintRes.status).toBe(403);
  });

  it("returns preview-only checkout status when Stripe is not wired yet and links /pro in UI", async () => {
    const res = await checkoutPost(
      new Request("https://www.hackshop.dev/api/mcp/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: "pro" }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { preview_only: boolean; amount_usd: number; credits: number };
    expect(body.preview_only).toBe(true);
    expect(body.amount_usd).toBe(19);
    expect(body.credits).toBe(2500);

    const htmlRes = await mcpGet(
      new Request("https://www.hackshop.dev/mcp", {
        headers: { accept: "text/html" },
      }),
    );
    const mcpHtml = await htmlRes.text();
    expect(mcpHtml).toContain('href="/pro"');

    const agentConnectHtml = renderToStaticMarkup(createElement(AgentConnect));
    expect(agentConnectHtml).toContain('href="/pro"');
    expect(agentConnectHtml).toContain("25 free tool calls/day");
  });

  it("creates Stripe Checkout with session_id return param and issues live Pro keys on verified completion", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.HACKSHOP_MCP_SIGNING_SECRET = "test-prod-signing-secret-32-chars-min";
    process.env.STRIPE_SECRET_KEY = "sk_test_hackshop_mock";
    process.env.STRIPE_MCP_PRO_PRICE_ID = "price_pro_mock";
    process.env.STRIPE_MCP_CREDITS_PRICE_ID = "price_credits_mock";

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "https://api.stripe.com/v1/checkout/sessions" && init?.method === "POST") {
        const form = new URLSearchParams(String(init.body));
        expect(form.get("success_url")).toContain("session_id={CHECKOUT_SESSION_ID}");
        expect(form.get("line_items[0][price]")).toBe("price_pro_mock");
        return new Response(JSON.stringify({ id: "cs_test_pro123", url: "https://checkout.stripe.com/c/pay/cs_test_pro123" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url === "https://api.stripe.com/v1/checkout/sessions/cs_test_pro123") {
        return new Response(
          JSON.stringify({
            id: "cs_test_pro123",
            status: "complete",
            payment_status: "paid",
            created: Math.floor(Date.now() / 1000),
            subscription: "sub_hackshop_1",
            metadata: { product: "hackshop_mcp", plan: "pro" },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === "https://api.stripe.com/v1/checkout/sessions/cs_test_unpaid") {
        return new Response(
          JSON.stringify({
            id: "cs_test_unpaid",
            status: "open",
            payment_status: "unpaid",
            metadata: { product: "hackshop_mcp", plan: "pro" },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("unexpected fetch", { status: 500 });
    });

    const createRes = await checkoutPost(
      new Request("https://www.hackshop.dev/api/mcp/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: "pro" }),
      }),
    );
    expect(createRes.status).toBe(200);
    const created = (await createRes.json()) as { preview_only: boolean; url: string };
    expect(created.preview_only).toBe(false);
    expect(created.url).toBe("https://checkout.stripe.com/c/pay/cs_test_pro123");

    const fulfillRes = await checkoutGet(
      new Request("https://www.hackshop.dev/api/mcp/checkout?session_id=cs_test_pro123"),
    );
    expect(fulfillRes.status).toBe(200);
    const fulfilled = (await fulfillRes.json()) as { ok: boolean; tier: string; credits: number; apiKey: string };
    expect(fulfilled.ok).toBe(true);
    expect(fulfilled.tier).toBe("pro");
    expect(fulfilled.credits).toBe(2500);
    expect(fulfilled.apiKey).toMatch(/^hs_pro_v1\./);

    const mcpRes = await mcpPost(
      new Request("https://www.hackshop.dev/mcp", {
        method: "POST",
        headers: {
          ...MCP_HEADERS,
          authorization: `Bearer ${fulfilled.apiKey}`,
          "x-forwarded-for": "198.51.100.220",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 7,
          method: "tools/call",
          params: { name: "intake_gadget", arguments: {} },
        }),
      }),
    );
    expect(mcpRes.status).toBe(200);
    expect(mcpRes.headers.get("x-hackshop-plan")).toBe("pro");
    expect(mcpRes.headers.get("x-hackshop-credits-remaining")).toBe("2499");

    const unpaidRes = await checkoutGet(
      new Request("https://www.hackshop.dev/api/mcp/checkout?session_id=cs_test_unpaid"),
    );
    expect(unpaidRes.status).toBe(402);

    const badFormatRes = await checkoutGet(
      new Request("https://www.hackshop.dev/api/mcp/checkout?session_id=invalid"),
    );
    expect(badFormatRes.status).toBe(400);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("issues non-expiring credit pack keys that do not reset on calendar month boundaries", () => {
    process.env.VERCEL_ENV = "production";
    process.env.HACKSHOP_MCP_SIGNING_SECRET = "test-prod-signing-secret-32-chars-min";
    const janMs = Date.UTC(2026, 0, 15, 12, 0, 0);
    const febMs = Date.UTC(2026, 1, 20, 12, 0, 0);
    const creditsKey = mintSignedMcpKey({ tier: "credits", sandbox: false, sub: "cs_pack_1" }, process.env, janMs);
    const identityFeb = verifySignedMcpKey(creditsKey, process.env, febMs);
    expect(identityFeb).not.toBeNull();
    expect(identityFeb?.tier).toBe("credits");
    expect(identityFeb?.limit).toBe(1000);
    // 10-year lifetime instead of 35-day subscription expiry
    expect(identityFeb?.expiresAtMs).toBeGreaterThan(febMs + 3000 * 24 * 60 * 60 * 1000);
  });
});
