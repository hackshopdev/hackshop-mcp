"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { rememberLanguage } from "@/lib/lang/japanese-redirect";

/**
 * A language-switcher link that saves the choice, so the proxy stops
 * redirecting. Saved on a normal click, Enter, and a middle-click (new tab).
 */
export function LanguageSwitchLink({ href, to, className, current, children }: {
  href: string;
  to: "en" | "ja";
  className?: string;
  current?: boolean;
  children: ReactNode;
}) {
  return (
    <Link href={href} hrefLang={to} lang={to} className={className} prefetch={false}
      aria-current={current ? "page" : undefined}
      data-language-switch={to}
      onClick={() => rememberLanguage(to)}
      onAuxClick={(event: { button: number }) => {
        if (event.button === 1) rememberLanguage(to);
      }}
      onKeyDown={(event: { key: string }) => {
        if (event.key === "Enter") rememberLanguage(to);
      }}>
      {children}
    </Link>
  );
}
