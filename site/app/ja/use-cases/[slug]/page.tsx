import { notFound } from "next/navigation";
import ui from "@/components/ui.module.css";
import { discoveryMetadata } from "@/lib/use-cases/guides";
import { UseCaseArticle } from "@/components/use-cases/UseCases";
import { isUseCaseSlug, USE_CASE_SLUGS } from "@/lib/use-cases/slugs";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return USE_CASE_SLUGS.map(slug => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return isUseCaseSlug(slug) ? discoveryMetadata("ja", slug) : {};
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!isUseCaseSlug(slug)) notFound();
  return (
    <div className={ui.page}>
      <div className={ui.shell}><UseCaseArticle locale="ja" slug={slug} /></div>
    </div>
  );
}
