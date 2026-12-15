"use client";

import { usePathname } from "next/navigation";
import { LanguageSwitchLink } from "@/components/lang/LanguageSwitchLink";
import { languagePaths } from "@/lib/japanese/paths";

export function LanguageLink({ to, className }: { to: "en" | "ja"; className?: string }) {
  const paths = languagePaths(usePathname());
  if (!paths) return null;
  return <LanguageSwitchLink href={paths[to]} to={to} className={className}>
    {to === "ja" ? "日本語" : "English"}
  </LanguageSwitchLink>;
}
