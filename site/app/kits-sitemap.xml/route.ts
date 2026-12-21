import { loadSeedKits } from "@/lib/kits/seeds";
import { kitsSitemapXml } from "@/lib/kits/sitemap";
import { publishedKitSlugs } from "@/lib/kits/store";

// Every kit page: starter kits and community kits (lib/kits/sitemap.ts).
// Community kits change without a deploy, hence dynamic. Listed in robots.txt.
export const dynamic = "force-dynamic";

export async function GET() {
  const starters = loadSeedKits().map((kit) => ({ slug: kit.slug, published_at: kit.published_at ?? null }));
  const xml = kitsSitemapXml(starters, await publishedKitSlugs());
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
