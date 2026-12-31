"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { sharedFragment } from "@/lib/lang/shared-fragment";
import { LanguageSwitchLink } from "@/components/lang/LanguageSwitchLink";
import { languagePaths } from "@/lib/japanese/paths";

function subscribe(update: () => void) {
  window.addEventListener("hashchange", update);
  window.addEventListener("popstate", update);
  return () => {
    window.removeEventListener("hashchange", update);
    window.removeEventListener("popstate", update);
  };
}

export function LanguageLink({ to, className }: { to: "en" | "ja"; className?: string }) {
  const pathname = usePathname();
  const paths = languagePaths(pathname);
  const fragment = useSyncExternalStore(subscribe,
    () => sharedFragment(pathname ?? "", window.location.hash, id => !!document.getElementById(id)), () => "");
  if (!paths) return null;
  paths[to] += fragment;
  return <LanguageSwitchLink href={paths[to]} to={to} className={className}>
    {to === "ja" ? "日本語" : "English"}
  </LanguageSwitchLink>;
}
