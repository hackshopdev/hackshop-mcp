import { SEO_SITE_URL } from "@/lib/seo-schema";
import type { Locale } from "@/lib/ui/nav";
import { KINDS, newItems } from ".";
import { COPY, FEED_PATH } from "./copy";

const ITEMS = 50;
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const xml = (text: string) => text.replace(/[&<>"']/g, (char) => ESCAPES[char]);
const date = (iso: string) => new Date(`${iso}T00:00:00Z`).toUTCString();

/** RSS 2.0 for the newest entries. */
export function newRss(locale: Locale, now = new Date()): string {
  const items = newItems(locale, now).slice(0, ITEMS);
  const copy = COPY[locale];
  const page = SEO_SITE_URL + (locale === "ja" ? "/ja/new" : "/new");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${xml(copy.feedTitle)}</title>
<link>${page}</link>
<description>${xml(copy.description)}</description>
<language>${locale}</language>
${items[0] ? `<lastBuildDate>${date(items[0].added)}</lastBuildDate>` : ""}
<atom:link href="${SEO_SITE_URL}${FEED_PATH[locale]}" rel="self" type="application/rss+xml"/>
${items.map((item) => `<item>
<title>${xml(item.title)}</title>
<link>${xml(SEO_SITE_URL + item.href)}</link>
<guid isPermaLink="false">hackshop:${item.kind}:${item.id}</guid>
<pubDate>${date(item.added)}</pubDate>
<category>${xml(KINDS[item.kind][locale])}</category>
<description>${xml(item.text)}</description>
</item>`).join("\n")}
</channel>
</rss>
`;
}

export function rssResponse(locale: Locale): Response {
  return new Response(newRss(locale), { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
