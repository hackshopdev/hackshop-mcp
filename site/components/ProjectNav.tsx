"use client";

import Link from "next/link";
import { SignInButton, UserButton, useUser } from "@/components/auth/ClientAuth";
import { useEffect, useState } from "react";
import { clerkEnabled } from "@/lib/auth-config";
import { track } from "@/lib/analytics";
import { importLocalProjects } from "@/lib/projects/store";
import { listLocalProjects, PROJECTS_CHANGED_EVENT } from "@/lib/projects/local";
import { MY_BUILDS_LABEL, SIGN_IN_LABEL } from "@/lib/ui/nav";
import { navLinkAttrs } from "@/lib/ui/nav-analytics";
import styles from "./SiteHeader.module.css";

type Variant = "inline" | "panel";

// "My builds" (with a count of builds saved in this browser) and Sign in.
// Rendered in the header row and again in the mobile menu panel.
export function ProjectNav({
  className,
  variant = "inline",
  onNavigate,
  locale = "en",
}: {
  className?: string;
  variant?: Variant;
  onNavigate?: () => void;
  locale?: "en" | "ja";
}) {
  const count = useLocalProjectCount();

  return (
    <div className={`${variant === "panel" ? styles.projectPanel : styles.projectInline} ${className ?? ""}`}>
      <Link
        href={locale === "ja" ? "/ja/projects" : "/projects"}
        onClick={onNavigate}
        prefetch={variant === "panel" ? false : undefined}
        {...navLinkAttrs(variant === "panel" ? "menu" : "header", MY_BUILDS_LABEL, locale)}
      >
        {locale === "ja" ? "マイプロジェクト" : MY_BUILDS_LABEL}
        {count > 0 ? (
          <span aria-label={locale === "ja" ? `保存済み ${count} 件` : `, ${count} saved build${count === 1 ? "" : "s"}`}>&nbsp;· {count}</span>
        ) : null}
      </Link>
      {clerkEnabled ? <AuthControls variant={variant} locale={locale} /> : null}
    </div>
  );
}

function useLocalProjectCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const refresh = () => setCount(listLocalProjects().length);
    refresh();
    window.addEventListener(PROJECTS_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(PROJECTS_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return count;
}

function AuthControls({ variant, locale }: { variant: Variant; locale: "en" | "ja" }) {
  const { isLoaded, isSignedIn } = useUser();

  if (isLoaded && isSignedIn) {
    return (
      <>
        <ImportPrompt locale={locale} />
        <UserButton />
      </>
    );
  }

  return (
    <SignInButton mode="modal">
      <button
        type="button"
        className={variant === "panel" ? styles.panelSignIn : styles.signIn}
        onClick={() => track("sign_in_clicked", {})}
      >
        {locale === "ja" ? "ログイン" : SIGN_IN_LABEL}
      </button>
    </SignInButton>
  );
}

function ImportPrompt({ locale }: { locale: "en" | "ja" }) {
  const [unsynced, setUnsynced] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const refresh = () => setUnsynced(listLocalProjects().filter((project) => !project.synced).length);
    refresh();
    window.addEventListener(PROJECTS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PROJECTS_CHANGED_EVENT, refresh);
  }, []);

  if (unsynced === 0) return null;

  return (
    <button
      type="button"
      className={styles.importButton}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await importLocalProjects();
        setBusy(false);
      }}
    >
      {locale === "ja" ? `この端末の ${unsynced} 件を同期` : `Save ${unsynced} local build${unsynced === 1 ? "" : "s"}`}
    </button>
  );
}
