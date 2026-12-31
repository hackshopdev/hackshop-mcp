import { notFound, redirect } from "next/navigation";
import { KitDetail } from "@/components/kits/KitDetail";
import { KitShell } from "@/components/kits/KitShell";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { JAPANESE_STARTER_SLUG } from "@/lib/kits/editions";
import { starterSummaryJa, starterTitleJa } from "@/lib/kits/japanese";
import { KIT_SLUG_RE } from "@/lib/kits/parse";
import { kitPath } from "@/lib/kits/present";
import { seedKitBySlug } from "@/lib/kits/seeds";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  if (slug !== JAPANESE_STARTER_SLUG) return { robots: { index: false } };
  return japaneseMetadata(kitPath(slug), starterTitleJa, starterSummaryJa);
}

export default async function JapaneseKitPage({ params }: Props) {
  const { slug } = await params;
  if (!KIT_SLUG_RE.test(slug)) notFound();
  // Keep other approved projects at their original English URL. The English
  // page does its own visibility check. No community content is translated.
  if (slug !== JAPANESE_STARTER_SLUG) redirect(kitPath(slug));
  const entry = seedKitBySlug(slug);
  if (!entry) notFound();
  return (
    <KitShell locale="ja">
      <KitDetail entry={entry} locale="ja" />
    </KitShell>
  );
}
