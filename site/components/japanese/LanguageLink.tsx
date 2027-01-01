"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { sharedFragment } from "@/lib/lang/shared-fragment";
import { LanguageSwitchLink } from "@/components/lang/LanguageSwitchLink";
import { selectedBoardQuery } from "@/lib/lessons/paths";
import { languagePaths } from "@/lib/japanese/paths";
import { useDirectoryLanguage } from "@/components/lang/DirectoryLanguage";

function subscribe(update: () => void) {
  window.addEventListener("hashchange", update);
  window.addEventListener("popstate", update);
  window.addEventListener("hackshop:lesson-device", update);
  return () => {
    window.removeEventListener("hashchange", update);
    window.removeEventListener("popstate", update);
    window.removeEventListener("hackshop:lesson-device", update);
  };
}

export function LanguageLink({ to, className }: { to: "en" | "ja"; className?: string }) {
  const pathname = usePathname();
  const paths = languagePaths(pathname);
  const alternate = useDirectoryLanguage(paths?.[to]);
  const fragment = useSyncExternalStore(subscribe,
    () => selectedBoardQuery(pathname ?? "", window.location.search) +
      sharedFragment(pathname ?? "", window.location.hash, id => !!document.getElementById(id)), () => "");
  if (!paths) return null;
  paths[to] = alternate ?? paths[to] + fragment;
  return <LanguageSwitchLink href={paths[to]} to={to} className={className}>
    {to === "ja" ? "日本語" : "English"}
  </LanguageSwitchLink>;
}
