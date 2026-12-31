import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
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
  return isUseCaseSlug(slug) ? discoveryMetadata("en", slug) : {};
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!isUseCaseSlug(slug)) notFound();
  return (
    <main className={ui.page}>
      <SiteHeader />
      <div className={ui.shell}><UseCaseArticle locale="en" slug={slug} /></div>
      <SiteFooter />
    </main>
  );
}
