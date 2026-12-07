import { NextResponse } from "next/server";
import {
  isProductionDeployment,
  MCP_PLAN_CATALOG,
  mintSignedMcpKey,
  readMcpCallerCredits,
  stripeCheckoutConfigured,
} from "@/lib/mcp/credits";
import { anonymousRequestId, captureServerEvent } from "@/lib/serverAnalytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const status = readMcpCallerCredits(request);
  return NextResponse.json(
    {
      tier: status.tier,
      sandbox: status.sandbox,
      limit: status.limit,
      used: status.used,
      remaining: status.remaining,
      resetAt: status.resetAt,
      previewSandboxAvailable: !isProductionDeployment(),
      stripeConfigured: stripeCheckoutConfigured(),
      plans: MCP_PLAN_CATALOG,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Preview-only sandbox key minter so reviewers on the Vercel Preview branch
 * can test Bearer-authenticated Pro calls against POST /mcp before live Stripe
 * products/webhooks are wired. Always disabled in Vercel Production.
 */
export async function POST(request: Request) {
  if (isProductionDeployment()) {
    return NextResponse.json(
      {
        error: "Preview sandbox key minting is disabled in production. Upgrade via /pro checkout.",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let tier: "pro" | "credits" = "pro";
  try {
    const body = (await request.json()) as { tier?: string };
    if (body?.tier === "credits") tier = "credits";
  } catch {
    // Default to pro sandbox key
  }

  const key = mintSignedMcpKey({ tier, sandbox: true });
  await captureServerEvent({
    event: "mcp_preview_key_minted",
    distinctId: anonymousRequestId(request),
    properties: { tier },
  });

  return NextResponse.json(
    {
      apiKey: key,
      tier,
      sandbox: true,
      credits: tier === "credits" ? 1000 : 2500,
      note: "Preview sandbox key — valid on preview & dev deployments only.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
