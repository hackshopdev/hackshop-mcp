import { loadSeedKits } from "@/lib/kits/seeds";
import { kitUrl } from "@/lib/kits/present";
import { publishedKitSlugs } from "@/lib/kits/store";

// Community kits change without a deploy, so they get their own sitemap
// (listed in robots.txt). Starter kits are in /sitemap.xml too.
export const dynamic = "force-dynamic";

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function GET() {
  const seeds = new Set(loadSeedKits().map((entry) => entry.slug));
  const published = (await publishedKitSlugs()).filter((entry) => !seeds.has(entry.slug));
  const urls = published
    .map((entry) => {
      const lastmod = entry.published_at ? `<lastmod>${entry.published_at.slice(0, 10)}</lastmod>` : "";
      return `<url><loc>${escapeXml(kitUrl(entry.slug))}</loc>${lastmod}<changefreq>monthly</changefreq><priority>0.6</priority></url>`;
    })
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
