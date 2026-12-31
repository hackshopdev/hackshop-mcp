import { SEO_SITE_URL } from "@/lib/seo-schema";
import type { Locale } from "@/lib/ui/nav";
import { buildHref, type SetupBuild } from "./builds";
import { SETUPS_JA, setupLabel } from "./setups-ja";
import { setupTile } from "@/lib/tile-media";

/** HowTo + BreadcrumbList for a full setup page. Cost is left out: the figures are ranges, not totals. */
export function setupJsonLd(build: SetupBuild, locale: Locale): Record<string, unknown> {
  const url = SEO_SITE_URL + buildHref(build, locale);
  const ja = locale === "ja" ? SETUPS_JA[build.id] : undefined;
  const picture = setupTile(build.id);
  const base = `${SEO_SITE_URL}${locale === "ja" ? "/ja" : ""}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "HowTo",
        "@id": `${url}#howto`,
        name: ja?.title ?? build.title,
        description: ja?.summary ?? build.summary,
        inLanguage: locale,
        url,
        image: picture && SEO_SITE_URL + picture.src.replace("poster.webp", "hero.webp"),
        supply: build.hardware.map((part, index) => ({ "@type": "HowToSupply", name: ja?.hardware[index] ?? part.name })),
        tool: build.setup.software.map((item) => ({ "@type": "HowToTool", name: setupLabel(item.name, locale) })),
        step: build.setup.steps.map((step, index) => ({
          "@type": "HowToStep", position: index + 1, text: ja?.steps[index] ?? step.text, url: `${url}#step-${index + 1}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: locale === "ja" ? "ホーム" : "Home", item: base },
          { "@type": "ListItem", position: 2, name: locale === "ja" ? "オープンソース作品" : "Open-source builds", item: `${base}/community/builds` },
          { "@type": "ListItem", position: 3, name: ja?.title ?? build.title, item: url },
        ],
      },
    ],
  };
}
