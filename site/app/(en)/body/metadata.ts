import type { Metadata } from "next";
import { bodyCopy, bodyPath, type BodyLocale } from "@/lib/body/senses";
import { pageMetadata } from "@/lib/page-metadata";

/** Canonical plus an explicit en/ja hreflang pair (independent of lib/japanese/paths). */
export function bodyMetadata(locale: BodyLocale): Metadata {
  const copy = bodyCopy[locale];
  const meta = pageMetadata(copy.title, copy.description, bodyPath(locale));
  return {
    ...meta,
    alternates: {
      canonical: bodyPath(locale),
      languages: { en: bodyPath("en"), ja: bodyPath("ja"), "x-default": bodyPath("en") },
    },
  };
}
