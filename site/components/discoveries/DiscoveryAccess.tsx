"use client";

import { SignInButton } from "@/components/auth/ClientAuth";
import Link from "next/link";
import styles from "./discoveries.module.css";

export type DiscoveryAccessState = "sign_in_required" | "reviewer_required" | "auth_unavailable";

export function DiscoveryAccess({ state, signInEnabled, inbox }: {
  state: DiscoveryAccessState; signInEnabled: boolean; inbox?: "discoveries" | "feedback";
}) {
  const signedOut = state === "sign_in_required" && signInEnabled;
  const feedback = inbox === "feedback";
  const path = feedback ? "/admin/device-feedback" : "/admin/discoveries";
  const title = feedback ? "Sign in to review device feedback" : "Sign in to review discoveries";
  const intro = feedback ? "This inbox includes unpublished reader photos and device suggestions. Sign in with your approved reviewer account." :
    "This inbox contains private research drafts and review decisions. Sign in with your approved reviewer account.";
  return <section className={styles.access} aria-labelledby="discovery-access-title">
    <h2 id="discovery-access-title">{signedOut ? title : state === "reviewer_required" ? "Reviewer access required" : "Reviewer access is unavailable"}</h2>
    <p>{signedOut ? intro
      : state === "reviewer_required" ? "Your signed-in account does not have reviewer access. The queue has not been loaded."
        : "Reviewer authentication is not configured or could not be checked. The private queue has not been loaded."}</p>
    {signedOut && <SignInButton mode="modal" forceRedirectUrl={path}><button className={styles.primaryButton} type="button">Sign in</button></SignInButton>}
    <div><Link href="/reverse-engineering">Browse the public hardware library</Link></div>
  </section>;
}
