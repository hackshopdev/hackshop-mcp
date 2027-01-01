"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { japaneseTwinPath, LANGUAGE_COOKIE, rememberLanguage } from "@/lib/lang/japanese-redirect";
import styles from "./JapaneseBanner.module.css";
import { useDirectoryLanguage } from "./DirectoryLanguage";

const DISMISSED_KEY = "hackshop_ja_banner_dismissed";

/** True when this browser should be offered the Japanese edition. */
export function shouldOfferJapanese({ languages, cookie, dismissed }: {
  languages: readonly string[];
  cookie: string;
  dismissed: boolean;
}): boolean {
  if (dismissed) return false;
  if (cookie.split(/;\s*/).some((part) => part.startsWith(`${LANGUAGE_COOKIE}=`))) return false;
  const first = (languages[0] ?? "").toLowerCase();
  return first === "ja" || first.startsWith("ja-");
}

/**
 * Fallback for Japanese browsers that still reach an English page (cached
 * responses, shared links opened in apps): offer the /ja twin once.
 */
export function JapaneseBanner() {
  const pathname = usePathname();
  const twin = japaneseTwinPath(pathname);
  const alternate = useDirectoryLanguage(twin);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!twin) return;
    let dismissed = false;
    try { dismissed = window.localStorage.getItem(DISMISSED_KEY) === "1"; } catch { /* private mode */ }
    const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
    setShow(shouldOfferJapanese({ languages, cookie: document.cookie, dismissed }));
  }, [twin]);

  if (!twin || !show) return null;

  function dismiss() {
    try { window.localStorage.setItem(DISMISSED_KEY, "1"); } catch { /* private mode */ }
    rememberLanguage("en");
    setShow(false);
  }

  const search = typeof window === "undefined" ? "" : window.location.search;
  return (
    <aside className={styles.banner} lang="ja" aria-label="日本語版のご案内">
      <span>このページには日本語版があります。</span>
      <Link href={alternate ?? `${twin}${search}`} hrefLang="ja" className={styles.link} prefetch={false}
        onClick={() => rememberLanguage("ja")}>
        日本語で読む →
      </Link>
      <button type="button" className={styles.close} onClick={dismiss} aria-label="閉じて英語のまま読む (Stay in English)">
        ×
      </button>
    </aside>
  );
}
