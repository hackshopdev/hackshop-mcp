import { notFound } from "next/navigation";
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
  return useCase ? useCaseMetadata(useCase, "ja") : {};
}

export default async function JapaneseUseCaseRoute({ params }: Props) {
  const useCase = useCaseFor((await params).slug) ?? notFound();
  return (
    <div className={ui.page}>
      <div className={ui.shell}>
        <UseCasePage useCase={useCase} locale="ja" />
      </div>
    </div>
  );
}
