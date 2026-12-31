import Link from "next/link";
import { KitForm } from "@/components/kits/KitForm";
import { KitShell } from "@/components/kits/KitShell";
import styles from "@/components/kits/kits.module.css";
import { TellMyAgent } from "@/components/TellMyAgent";
import { KIT_AGENT_PROMPT } from "@/lib/agent-prompts";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata(
  "Share your kit · Hackshop",
  "Open or paste a kit.md to share your project. Check it on your device before submitting it for review.",
  "/kits/new",
);

export default function NewKitPage() {
  return (
    <KitShell narrow>
      <p className={styles.crumbs}>
        <Link href="/kits">Starter kits</Link> / Share
      </p>
      <section className={styles.formIntro}>
        <h1>Share your kit</h1>
        <p>
          Open or paste a kit.md to check it on this device. You only need to sign in to submit it for review.
          Approved kits are public. Leave out credentials, private links, addresses and personal details.
        </p>
        <nav className={styles.jump} aria-label="Prepare a kit">
          <a download="kit.md" href="/kits/plant-thirst-light/kit.md">Download a sample kit.md</a>
          <a href="/kits/format.md" target="_blank" rel="noopener noreferrer">Read the format ↗</a>
          <a href="#kit-prompt">Ask my agent</a>
        </nav>
      </section>
      <KitForm />
      <div id="kit-prompt" className={styles.promptCard} tabIndex={-1}>
        <TellMyAgent
          prompt={KIT_AGENT_PROMPT}
          surface="kits_new"
          variant="hero"
          badge="Make a kit"
          title="No kit.md yet? Ask your agent"
          blurb="Give this prompt to a coding agent that can see your project. Check the file it creates for personal details, then paste it above."
          showPrompt={false}
        />
        <a className={styles.return} href="#kit-md">Back to the editor ↑</a>
      </div>
    </KitShell>
  );
}
