import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import { UseCasePage } from "@/components/uses/UseCasePage";
import { USE_SLUGS, useCaseFor, useCaseMetadata } from "@/lib/uses";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return USE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const useCase = useCaseFor((await params).slug);
  return useCase ? useCaseMetadata(useCase, "en") : {};
}

export default async function UseCaseRoute({ params }: Props) {
  const useCase = useCaseFor((await params).slug) ?? notFound();
  return (
    <main className={ui.page}>
      <SiteHeader />
      <div className={ui.shell}>
        <UseCasePage useCase={useCase} locale="en" />
      </div>
      <SiteFooter />
    </main>
  );
}
