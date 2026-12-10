"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import ui from "@/components/ui.module.css";
import { track } from "@/lib/analytics";
import type { McpPlanSpec } from "@/lib/mcp/credits";
import styles from "./pro.module.css";

interface CreditsSnapshot {
  tier: string;
  sandbox: boolean;
  limit: number;
  used: number;
  remaining: number;
  resetAt: string;
  previewSandboxAvailable: boolean;
  stripeConfigured: boolean;
  plans: McpPlanSpec[];
}

interface ProbeResponse {
  httpStatus: number;
  tierHeader: string | null;
  remainingHeader: string | null;
  limitHeader: string | null;
  upgradeHeader: string | null;
  body: unknown;
}

export function ProConsole({
  initialPlans,
  previewSandboxAvailable,
  stripeConfigured,
}: {
  initialPlans: readonly McpPlanSpec[];
  previewSandboxAvailable: boolean;
  stripeConfigured: boolean;
}) {
  const [snapshot, setSnapshot] = useState<CreditsSnapshot | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [probe, setProbe] = useState<ProbeResponse | null>(null);

  const refreshCredits = useCallback(async (tokenOverride?: string) => {
    const token = (tokenOverride ?? apiKey).trim();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch("/api/mcp/credits", { headers, cache: "no-store" });
    if (res.ok) {
      setSnapshot((await res.json()) as CreditsSnapshot);
    }
  }, [apiKey]);

  useEffect(() => {
    void refreshCredits();
  }, [refreshCredits]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("checkout");
    const sessionId = params.get("session_id")?.trim();
    if (status === "cancelled") {
      setCheckoutNotice(
        "Checkout cancelled. Your free 25 calls/day hosted MCP tier remains active.",
      );
      return;
    }
    if (status !== "success" || !sessionId) return;

    let active = true;
    (async () => {
      setBusy("verify-checkout");
      try {
        const res = await fetch(
          `/api/mcp/checkout?session_id=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          ok?: boolean;
          apiKey?: string;
          tier?: string;
          credits?: number;
          error?: string;
        };
        if (!active) return;
        if (res.ok && data.ok && data.apiKey) {
          setApiKey(data.apiKey);
          setCheckoutNotice(
            `Checkout complete (${data.tier ?? "pro"} · ${data.credits ?? ""} credits). Your Bearer API key is loaded in the console below — save it in your MCP client config.`,
          );
          await refreshCredits(data.apiKey);
        } else {
          setCheckoutNotice(
            data.error ?? "Payment received, but we could not verify the session yet. Refresh in a few seconds.",
          );
        }
      } catch {
        if (active) {
          setCheckoutNotice("Unable to verify Stripe Checkout session right now. Please refresh.");
        }
      } finally {
        if (active) setBusy(null);
      }
    })();

    return () => {
      active = false;
    };
  }, [refreshCredits]);

  async function handleCheckout(plan: "pro" | "credits") {
    setBusy(`checkout:${plan}`);
    setCheckoutNotice(null);
    track("pro_checkout_clicked", { plan, cta_surface: "pro_pricing" });
    try {
      const res = await fetch("/api/mcp/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = (await res.json()) as {
        preview_only?: boolean;
        url?: string;
        message?: string;
        error?: string;
      };
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      setCheckoutNotice(data.message ?? data.error ?? "Checkout preview logged.");
    } catch {
      setCheckoutNotice("Unable to reach checkout endpoint right now.");
    } finally {
      setBusy(null);
    }
  }

  async function handleMintSandboxKey() {
    setBusy("mint");
    try {
      const res = await fetch("/api/mcp/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier: "pro" }),
      });
      const data = (await res.json()) as { apiKey?: string; error?: string };
      if (data.apiKey) {
        setApiKey(data.apiKey);
        track("mcp_preview_key_minted_ui", { cta_surface: "pro_console" });
        await refreshCredits(data.apiKey);
      } else {
        setCheckoutNotice(data.error ?? "Sandbox keys are disabled in production.");
      }
    } finally {
      setBusy(null);
    }
  }

  async function runMcpProbe(mode: "free" | "exhausted" | "auth") {
    setBusy(`probe:${mode}`);
    try {
      const url = mode === "exhausted" ? "/mcp?preview_exhausted=1" : "/mcp";
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      };
      if (mode === "auth" && apiKey.trim()) {
        headers.Authorization = `Bearer ${apiKey.trim()}`;
      }
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: Date.now(),
          method: "tools/call",
          params: {
            name: "intake_gadget",
            arguments: {},
          },
        }),
      });
      const body = await res.json();
      setProbe({
        httpStatus: res.status,
        tierHeader: res.headers.get("X-Hackshop-Plan"),
        remainingHeader: res.headers.get("X-Hackshop-Credits-Remaining"),
        limitHeader: res.headers.get("X-Hackshop-Credits-Limit"),
        upgradeHeader: res.headers.get("X-Hackshop-Upgrade-Url"),
        body,
      });
      await refreshCredits(mode === "auth" ? apiKey : "");
    } finally {
      setBusy(null);
    }
  }

  const plans = snapshot?.plans ?? initialPlans;
  const activeTier = snapshot?.tier ?? "free";
  const activeLimit = snapshot?.limit ?? 25;
  const activeRemaining = snapshot?.remaining ?? 25;

  const claudeBearerSnippet = apiKey.trim()
    ? `claude mcp add --transport http hackshop https://www.hackshop.dev/mcp --header "Authorization: Bearer ${apiKey.trim()}"`
    : `claude mcp add --transport http hackshop https://www.hackshop.dev/mcp --header "Authorization: Bearer YOUR_HACKSHOP_PRO_KEY"`;

  return (
    <>
      <section className={styles.tierGrid} aria-label="Hosted MCP pricing plans">
        {plans.map((plan) => {
          const isPro = plan.id === "pro";
          const isFree = plan.id === "free";
          return (
            <article
              key={plan.id}
              className={isPro ? styles.tierCardFeatured : styles.tierCard}
              data-plan-card={plan.id}
            >
              <div className={styles.tierHead}>
                <h2>{plan.name}</h2>
                {isPro ? (
                  <span className={ui.pillAccent}>Recommended</span>
                ) : isFree ? (
                  <span className={ui.pillOk}>Open</span>
                ) : (
                  <span className={ui.pill}>Top-up</span>
                )}
              </div>
              <div className={styles.priceRow}>
                <span className={styles.priceAmount}>${plan.priceUsd}</span>
                <span className={styles.priceUnit}>
                  {plan.id === "pro" ? "/ month" : plan.id === "credits" ? "one-time" : "forever"}
                </span>
              </div>
              <p className={styles.creditsLine}>{plan.creditsLabel}</p>
              <p className={styles.tierSummary}>{plan.summary}</p>
              <ul className={styles.featureList}>
                {plan.features.map((feat) => (
                  <li key={feat}>{feat}</li>
                ))}
              </ul>
              <div className={styles.tierFooter}>
                {isFree ? (
                  <Link href="/#use-with-your-agent" className={ui.btnSecondary}>
                    Connect Free MCP →
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={isPro ? ui.btnPrimary : ui.btnSecondary}
                    disabled={busy === `checkout:${plan.id}`}
                    onClick={() => void handleCheckout(plan.id as "pro" | "credits")}
                  >
                    {busy === `checkout:${plan.id}`
                      ? "Preparing…"
                      : plan.id === "pro"
                        ? stripeConfigured
                          ? "Upgrade to Pro — $19/mo"
                          : "Preview Pro Checkout — $19/mo"
                        : stripeConfigured
                          ? "Buy 1,000 Credits — $12"
                          : "Preview 1,000 Credits — $12"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {checkoutNotice ? (
        <div className={styles.checkoutBanner} role="status">
          <strong>{stripeConfigured ? "Checkout Status:" : "Preview Gate Status:"}</strong>{" "}
          {checkoutNotice}
        </div>
      ) : null}

      <section className={styles.consoleBox} id="credit-gate-console" aria-labelledby="console-heading">
        <div className={styles.consoleHead}>
          <div>
            <h2 id="console-heading">Live MCP Credit Gate &amp; Bearer Key Console</h2>
          </div>
          <span className={styles.quotaBadge} data-testid="live-quota-badge">
            Plan: {activeTier} · {activeRemaining} / {activeLimit} credits left
          </span>
        </div>

        <p className={ui.muted} style={{ marginTop: 0 }}>
          Verify how <code>POST /mcp</code> meters <code>tools/call</code> credits while keeping{" "}
          <code>initialize</code>, <code>tools/list</code>, and <code>resources/read</code> unmetered.
        </p>

        <div className={styles.consoleControls}>
          <button
            type="button"
            className={ui.btnSecondary}
            disabled={busy !== null}
            onClick={() => void runMcpProbe("free")}
          >
            Test Free Tool Call (intake_gadget)
          </button>
          {previewSandboxAvailable ? (
            <button
              type="button"
              className={ui.btnSecondary}
              disabled={busy !== null}
              onClick={() => void runMcpProbe("exhausted")}
            >
              Simulate 402 Credit Gate
            </button>
          ) : null}
          {previewSandboxAvailable ? (
            <button
              type="button"
              className={ui.btnPrimary}
              disabled={busy !== null}
              onClick={() => void handleMintSandboxKey()}
            >
              {busy === "mint" ? "Minting…" : "Mint Preview Pro Key"}
            </button>
          ) : null}
        </div>

        <div className={styles.keyRow}>
          <label className={ui.field} htmlFor="mcp-api-key-input">
            Bearer API Key (Authorization: Bearer …)
          </label>
          <div className={styles.keyInputRow}>
            <input
              id="mcp-api-key-input"
              className={ui.input}
              type="text"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="Paste hs_pro_v1... or click Mint Preview Pro Key"
            />
            <button
              type="button"
              className={ui.btnSecondary}
              disabled={busy !== null || !apiKey.trim()}
              onClick={() => void runMcpProbe("auth")}
            >
              Test Pro Call
            </button>
            <CopyButton
              className={ui.btnSecondary}
              text={claudeBearerSnippet}
              label="Copy Claude Code Pro CLI"
              copiedLabel="Copied Pro CLI"
            />
          </div>
        </div>

        {probe ? (
          <div className={styles.resultBox} aria-live="polite">
            <div className={styles.resultMeta}>
              <span>
                <strong>HTTP:</strong> {probe.httpStatus}
              </span>
              <span>
                <strong>X-Hackshop-Plan:</strong> {probe.tierHeader ?? "—"}
              </span>
              <span>
                <strong>Credits Remaining:</strong> {probe.remainingHeader ?? "—"} / {probe.limitHeader ?? "—"}
              </span>
            </div>
            <pre className={styles.resultPre}>
              <code>{JSON.stringify(probe.body, null, 2)}</code>
            </pre>
          </div>
        ) : null}
      </section>
    </>
  );
}
