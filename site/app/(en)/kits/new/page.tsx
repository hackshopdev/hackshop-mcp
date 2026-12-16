import Link from "next/link";
import { KitForm } from "@/components/kits/KitForm";
import styles from "@/components/kits/kits.module.css";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TellMyAgent } from "@/components/TellMyAgent";
import ui from "@/components/ui.module.css";
import { KIT_AGENT_PROMPT } from "@/lib/agent-prompts";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata(
  "Share your kit · Hackshop",
  "Paste a kit.md to share your project so anyone can build their own. It's checked as you paste and reviewed before it goes live.",
  "/kits/new",
);

export default function NewKitPage() {
  return (
    <main className={ui.page}>
      <SiteHeader />
      <div className={`${ui.shell} ${styles.formWrap}`}>
        <p className={styles.crumbs}>
          <Link href="/kits">Kits</Link> / Share
        </p>
        <section className={styles.hero} style={{ paddingTop: 20 }}>
          <h1>Share your kit</h1>
          <p>
            Paste the kit.md your agent wrote. We check the format and look for secrets and personal details as you
            paste, then review every kit before it goes live. No kit.md yet? Copy the prompt below into your agent.
          </p>
        </section>
        <KitForm />
        <div style={{ marginTop: 32 }}>
          <TellMyAgent
            prompt={KIT_AGENT_PROMPT}
            surface="kits_new"
            variant="hero"
            badge="Make a kit"
            title="No kit.md yet? Ask your agent"
            blurb="Paste this into Claude, ChatGPT or your coding agent where it can see your project. It follows the kit format and gives you a kit.md to paste above."
            showPrompt={false}
          />
        </div>
        <p className={`${ui.muted} ${ui.small}`} style={{ marginTop: 18 }}>
          The rules are in the <a href="/kits/format.md">kit format</a>: no keys, tokens, passwords, webhook or
          calendar links, no email, IP or street addresses, and no names of people, kids or pets.
        </p>
      </div>
      <SiteFooter />
    </main>
  );
}
