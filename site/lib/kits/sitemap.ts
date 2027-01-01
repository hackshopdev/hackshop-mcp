import { JAPANESE_STARTER_SLUG } from "./editions";
import { kitPath, kitUrl, SITE_URL } from "./present";

// /kits-sitemap.xml (app/kits-sitemap.xml/route.ts): every kit page, the
// starter kits in content/kits first, then published community kits. The
// main /sitemap.xml lists only the /kits index, so each kit URL is listed
// once. lastmod is the kit's own publish date, or left out.

export interface KitSitemapEntry {
  slug: string;
  published_at?: string | null;
}

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function entry(kit: KitSitemapEntry, priority: string, edition?: "en" | "ja"): string {
  const date = kit.published_at?.slice(0, 10);
  const lastmod = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? `<lastmod>${date}</lastmod>` : "";
  const en = escapeXml(kitUrl(kit.slug));
  const ja = escapeXml(`${SITE_URL}/ja${kitPath(kit.slug)}`);
  const alternates = edition ? Object.entries({ en, ja, "x-default": en })
    .map(([lang, href]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${href}"/>`).join("") : "";
  return `<url><loc>${edition === "ja" ? ja : en}</loc>${lastmod}<changefreq>monthly</changefreq><priority>${priority}</priority>${alternates}</url>`;
}

export function kitsSitemapXml(starters: KitSitemapEntry[], community: KitSitemapEntry[]): string {
  const seeds = new Set(starters.map((kit) => kit.slug));
  const urls = [
    ...starters.map((kit) => entry(kit, "0.65", kit.slug === JAPANESE_STARTER_SLUG ? "en" : undefined)),
    ...starters.filter(kit => kit.slug === JAPANESE_STARTER_SLUG).map(kit => entry(kit, "0.65", "ja")),
    ...community.filter((kit) => !seeds.has(kit.slug)).map((kit) => entry(kit, "0.6")),
  ].join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>\n`;
}
