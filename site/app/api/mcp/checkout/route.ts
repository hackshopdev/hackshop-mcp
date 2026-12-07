import { NextResponse } from "next/server";
import { z } from "zod";
import {
  CREDIT_PACK_CREDITS,
  CREDIT_PACK_PRICE_USD,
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

  if (!stripeKey || !priceId) {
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
    success_url: `${origin}/pro?checkout=success&plan=${plan}`,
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
