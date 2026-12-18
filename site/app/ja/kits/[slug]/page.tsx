import { redirect } from "next/navigation";

// Kits are community-written in English for now; send /ja visitors to them.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(/^[a-z0-9-]{1,80}$/.test(slug) ? `/kits/${slug}` : "/kits");
}
