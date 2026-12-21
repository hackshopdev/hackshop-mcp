import { permanentRedirect } from "next/navigation";

// Kits are community-written in English for now; send /ja visitors to them.
// next.config.ts answers these URLs with a 308 first; this is the fallback.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  permanentRedirect(/^[a-z0-9-]{1,80}$/.test(slug) ? `/kits/${slug}` : "/kits");
}
