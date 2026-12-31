import { notFound } from "next/navigation";
import { KitDetail } from "@/components/kits/KitDetail";
import { KitShell } from "@/components/kits/KitShell";
import { kitPath } from "@/lib/kits/present";
import { getKit } from "@/lib/kits/store";
import { pageMetadata } from "@/lib/page-metadata";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const entry = await getKit(slug);
  if (!entry) return { title: "Kit not found · Hackshop", robots: { index: false } };
  return pageMetadata(`${entry.kit.header.title} · Hackshop kit`, entry.kit.header.summary, kitPath(entry.slug));
}

export default async function KitPage({ params }: Props) {
  const { slug } = await params;
  const entry = await getKit(slug);
  if (!entry) notFound();
  return (
    <KitShell>
      <KitDetail entry={entry} />
    </KitShell>
  );
}
