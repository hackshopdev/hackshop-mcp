"use client";

import Link from "next/link";
import { SignInButton, UserButton, useUser } from "@/components/auth/ClientAuth";
import { useEffect, useState } from "react";
import { clerkEnabled } from "@/lib/auth-config";
import { track } from "@/lib/analytics";
import { importLocalProjects } from "@/lib/projects/store";
import { listLocalProjects, watchLocalProjects } from "@/lib/projects/local";
import { MY_BUILDS_LABEL, SIGN_IN_LABEL } from "@/lib/ui/nav";
import { navLinkAttrs } from "@/lib/ui/nav-analytics";
import styles from "./SiteHeader.module.css";

type Variant = "inline" | "panel";

// "My builds" (with a count of builds saved in this browser) and Sign in.
// Rendered in the header row and again in the mobile menu panel.
export function ProjectNav({
  count,
  className,
  variant = "inline",
  onNavigate,
  locale = "en",
}: {
  count: number;
  className?: string;
  variant?: Variant;
  onNavigate?: () => void;
  locale?: "en" | "ja";
}) {
  return (
    <div className={`${variant === "panel" ? styles.projectPanel : styles.projectInline} ${className ?? ""}`}>
      <Link
        href={locale === "ja" ? "/ja/projects" : "/projects"}
        data-has-builds={count > 0 || undefined}
        onClick={onNavigate}
        prefetch={variant === "panel" ? false : undefined}
        {...navLinkAttrs(variant === "panel" ? "menu" : "header", MY_BUILDS_LABEL, locale)}
      >
        {locale === "ja" ? "保存した工作" : MY_BUILDS_LABEL}
        {count > 0 ? (
          <span aria-label={locale === "ja" ? `保存済み ${count} 件` : `, ${count} saved build${count === 1 ? "" : "s"}`}>&nbsp;· {count}</span>
        ) : null}
      </Link>
      {clerkEnabled ? <AuthControls variant={variant} locale={locale} /> : null}
    </div>
  );
}

// One subscription for the desktop row, compact shortcut and menu.
export function useLocalProjectCount(pathname: string | null) {
  const { userId } = useUser();
  const [builds, setBuilds] = useState({ count: 0, atEntry: false });
  useEffect(() => {
    const refresh = () => {
      const count = listLocalProjects(userId).length;
      setBuilds({ count, atEntry: count > 0 });
    };
    refresh();
    // A first save writes to storage just before navigating to the new
    // checklist. Update the menu count, but don't flash a return link.
    const unsubscribe = watchLocalProjects(projects => setBuilds(previous => ({
      count: projects.length,
      atEntry: previous.atEntry && projects.length > 0,
    })), userId);
    window.addEventListener("pageshow", refresh);
    return () => {
      unsubscribe();
      window.removeEventListener("pageshow", refresh);
    };
  }, [userId, pathname]);
  return builds;
}

function AuthControls({ variant, locale }: { variant: Variant; locale: "en" | "ja" }) {
  const { isLoaded, isSignedIn, userId } = useUser();

  if (isLoaded && isSignedIn) {
    return (
      <>
        {userId && <ImportPrompt key={userId} locale={locale} owner={userId} />}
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

function ImportPrompt({ locale, owner }: { locale: "en" | "ja"; owner: string }) {
  const [unsynced, setUnsynced] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const refresh = (projects: ReturnType<typeof listLocalProjects>) =>
      setUnsynced(projects.filter((project) => !project.synced).length);
    refresh(listLocalProjects(owner));
    return watchLocalProjects(refresh, owner);
  }, [owner]);

  if (unsynced === 0) return null;
  const label = locale === "ja"
    ? failed ? `未同期の ${unsynced} 件を再試行` : `この端末の ${unsynced} 件を同期`
    : `${failed ? "Retry saving" : "Save"} ${unsynced} local build${unsynced === 1 ? "" : "s"}`;

  return (
    <button
      type="button"
      className={styles.importButton}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const result = await importLocalProjects(owner);
        setFailed(result.failed);
        setBusy(false);
      }}
    >
      {busy ? (locale === "ja" ? "同期中…" : "Saving…") : label}
    </button>
  );
}
