"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { languagePaths } from "@/lib/japanese/paths";

export function LanguageLink({ to, className }: { to: "en" | "ja"; className?: string }) {
  const paths = languagePaths(usePathname());
  if (!paths) return null;
  return <Link href={paths[to]} hrefLang={to} lang={to} className={className} prefetch={false}>
    {to === "ja" ? "日本語" : "English"}
  </Link>;
}
