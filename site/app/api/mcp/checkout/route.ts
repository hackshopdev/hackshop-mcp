import { NextResponse } from "next/server";
import { z } from "zod";
import {
  CREDIT_PACK_CREDITS,
  CREDIT_PACK_PRICE_USD,
  isProductionDeployment,
  mintSignedMcpKey,
  PRO_MONTHLY_CREDITS,
  PRO_PRICE_USD,
} from "@/lib/mcp/credits";
import {
  anonymousRequestId,
  captureServerEvent,
  classifyUserAgent,
  requestCallerKind,
} from "@/lib/serverAnalytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CheckoutInput = z.object({
  plan: z.enum(["pro", "credits"]),
});

const STRIPE_SESSION_ID_RE = /^cs_(?:test_|live_)?[A-Za-z0-9]+$/;

interface StripeCheckoutSessionResponse {
  id?: string;
  url?: string;
  status?: string;
  payment_status?: string;
  created?: number;
  subscription?: string | null;
  metadata?: {
    product?: string;
    plan?: string;
  };
}

/**
 * Verify a completed Stripe Checkout session and issue the customer's signed
 * Hosted MCP Bearer API key (`hs_pro_v1...`). Anchors key timestamps to the
 * Stripe session creation time so page refreshes return the same valid key.
 */
export async function GET(request: Request) {
  let sessionId = "";
  try {
    sessionId = new URL(request.url).searchParams.get("session_id")?.trim() ?? "";
  } catch {
    sessionId = "";
  }

  if (!STRIPE_SESSION_ID_RE.test(sessionId)) {
    return NextResponse.json(
      { error: "A valid Stripe Checkout session_id is required." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeKey || (isProductionDeployment() && !process.env.HACKSHOP_MCP_SIGNING_SECRET?.trim())) {
    return NextResponse.json(
      { error: "Stripe Checkout fulfillment is not configured yet." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const stripeRes = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${stripeKey}` },
      signal: AbortSignal.timeout(8000),
    },
  );

  if (!stripeRes.ok) {
    return NextResponse.json(
      { error: "Unable to verify Stripe Checkout session right now." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  const session = (await stripeRes.json()) as StripeCheckoutSessionResponse;
  if (session.metadata?.product !== "hackshop_mcp") {
    return NextResponse.json(
      { error: "Checkout session does not belong to Hackshop MCP." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const paid =
    session.status === "complete" &&
    (session.payment_status === "paid" || session.payment_status === "no_payment_required");
  if (!paid) {
    return NextResponse.json(
      { error: "Checkout payment has not completed yet." },
      { status: 402, headers: { "Cache-Control": "no-store" } },
    );
  }

  const tier: "pro" | "credits" = session.metadata?.plan === "credits" ? "credits" : "pro";
  const credits = tier === "credits" ? CREDIT_PACK_CREDITS : PRO_MONTHLY_CREDITS;
  const sub =
    typeof session.subscription === "string" && session.subscription
      ? session.subscription
      : (session.id ?? sessionId);
  const nowMs =
    typeof session.created === "number" && Number.isFinite(session.created)
      ? session.created * 1000
      : Date.now();

  const apiKey = mintSignedMcpKey({ tier, sandbox: false, sub }, process.env, nowMs);
  await captureServerEvent({
    event: "mcp_pro_key_issued",
    distinctId: anonymousRequestId(request),
    properties: {
      tier,
      credits,
      caller_kind: requestCallerKind(request),
    },
  });

  return NextResponse.json(
    {
      ok: true,
      tier,
      credits,
      apiKey,
      note: "Save this Bearer API key and add it as Authorization: Bearer <key> in your MCP client.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CheckoutInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose plan 'pro' or 'credits'." }, { status: 400 });
  }

  const { plan } = parsed.data;
  const amountUsd = plan === "pro" ? PRO_PRICE_USD : CREDIT_PACK_PRICE_USD;
  const credits = plan === "pro" ? PRO_MONTHLY_CREDITS : CREDIT_PACK_CREDITS;

  await captureServerEvent({
    event: "pro_checkout_intent",
    distinctId: anonymousRequestId(request),
    properties: {
      plan,
      amount_usd: amountUsd,
      credits,
      caller_kind: requestCallerKind(request),
      client_family: classifyUserAgent(request.headers.get("user-agent")),
    },
  });

  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  const priceId =
    plan === "pro"
      ? process.env.STRIPE_MCP_PRO_PRICE_ID?.trim()
      : process.env.STRIPE_MCP_CREDITS_PRICE_ID?.trim();
  const signingReady =
    !isProductionDeployment() || Boolean(process.env.HACKSHOP_MCP_SIGNING_SECRET?.trim());

  if (!stripeKey || !priceId || !signingReady) {
    return NextResponse.json(
      {
        preview_only: true,
        plan,
        amount_usd: amountUsd,
        credits,
        message:
          "Preview Gate draft: Stripe Checkout activates after founder approval. Use the Preview Sandbox Pro Key generator below to verify Bearer auth & credit metering live on this branch.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const origin = new URL(request.url).origin;
  const params = new URLSearchParams({
    mode: plan === "pro" ? "subscription" : "payment",
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    allow_promotion_codes: "true",
    success_url: `${origin}/pro?checkout=success&plan=${plan}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pro?checkout=cancelled`,
    "metadata[product]": "hackshop_mcp",
    "metadata[plan]": plan,
  });

  const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
    signal: AbortSignal.timeout(8000),
  });

  if (!stripeRes.ok) {
    return NextResponse.json(
      { error: "Unable to create Stripe Checkout session right now." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  const session = (await stripeRes.json()) as { url?: string };
  if (!session.url) {
    return NextResponse.json(
      { error: "Stripe Checkout session did not return a URL." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { preview_only: false, url: session.url, plan, amount_usd: amountUsd, credits },
    { headers: { "Cache-Control": "no-store" } },
  );
}
