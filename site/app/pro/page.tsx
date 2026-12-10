import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import {
  isProductionDeployment,
  MCP_PLAN_CATALOG,
  stripeCheckoutConfigured,
} from "@/lib/mcp/credits";
import { pageMetadata } from "@/lib/page-metadata";
import { ProConsole } from "./ProConsole";
import styles from "./pro.module.css";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata(
  "Hosted MCP Pro & Credit Packs · Hackshop",
  "Free 25 hosted MCP calls/day for personal builds, or upgrade to Hosted MCP Pro ($19/mo for 2,500 credits) and pay-as-you-go credit packs.",
  "/pro",
);

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: "What counts toward the 25 free daily MCP calls?",
    a: "Only tools/call invocations consume 1 credit. Discovery and read-only handshake methods (initialize, tools/list, resources/list, resources/read, prompts/list) remain free and unmetered.",
  },
  {
    q: "Is the local npx hackshop-mcp server still free and open source?",
    a: "Yes. hackshop-mcp on npm is MIT-licensed and completely free to run locally over stdio with npx -y hackshop-mcp. Hosted Pro only charges for our managed HTTPS endpoint, uptime, and burst quotas.",
  },
  {
    q: "How do Claude Code, Cursor, Codex, and ChatGPT authenticate?",
    a: "Pass your API key in the Authorization: Bearer <key> header (supported by Claude Code, Cursor, Codex, and VS Code) or append ?api_key=<key> to the connector URL.",
  },
  {
    q: "What happens when free daily credits run out?",
    a: "POST /mcp returns HTTP 402 Payment Required with a JSON-RPC -32002 error linking to /pro plus the npx -y hackshop-mcp local alternative so your agent can tell you cleanly.",
  },
];

export default function ProPage() {
  const previewSandboxAvailable = !isProductionDeployment();
  const stripeConfigured = stripeCheckoutConfigured();

  return (
    <main className={ui.page}>
      <SiteHeader cta={{ label: "Start a build", href: "/#start" }} />
      <div className={ui.shell}>
        <header className={styles.hero}>
          <p className={ui.eyebrow}>Hosted MCP Pricing &amp; API Keys</p>
          <h1>Keep Hackshop free to tinker. Scale with Hosted MCP Pro.</h1>
          <p className={styles.lede}>
            Every builder gets 25 free hosted tool calls per day on{" "}
            <code>https://www.hackshop.dev/mcp</code>. Upgrade to Hosted MCP Pro for 2,500 monthly
            credits, 5x burst throughput, and Bearer API keys across your coding agents.
          </p>
          <div className={styles.statusStrip}>
            <span className={ui.pillAccent}>
              {stripeConfigured
                ? "Live Checkout"
                : previewSandboxAvailable
                  ? "Preview Gate Draft"
                  : "Checkout Setup Pending"}
            </span>
            <span>
              {stripeConfigured
                ? "Stripe billing is active for Pro subscriptions and credit packs."
                : previewSandboxAvailable
                  ? "Vercel Preview Gate: test the 402 credit gate and mint a preview Bearer key below before enabling live Stripe."
                  : "Hosted Free (25 calls/day) and local MIT npx -y hackshop-mcp are live while Stripe billing is finalized."}
            </span>
          </div>
        </header>

        <ProConsole
          initialPlans={MCP_PLAN_CATALOG}
          previewSandboxAvailable={previewSandboxAvailable}
          stripeConfigured={stripeConfigured}
        />

        <section className={styles.ossBand} aria-label="Self-hosted MIT option">
          <div>
            <h2>Prefer running everything locally?</h2>
            <p>
              The open-source MIT stdio server runs locally with no hosted credit limits:{" "}
              <code>npx -y hackshop-mcp@latest</code>
            </p>
          </div>
          <Link href="/#use-with-your-agent" className={ui.btnSecondary}>
            View stdio setup →
          </Link>
        </section>

        <section className={ui.section} aria-labelledby="pro-faq">
          <div className={ui.sectionHead}>
            <p className={ui.eyebrow}>FAQ</p>
            <h2 id="pro-faq">How hosted MCP credits work</h2>
          </div>
          <div className={styles.faqGrid}>
            {FAQ.map((item) => (
              <article key={item.q} className={styles.faqCard}>
                <h3>{item.q}</h3>
                <p>{item.a}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}
