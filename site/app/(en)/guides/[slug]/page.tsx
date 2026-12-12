import { Project } from "@/components/robot-guides/Guides";
import { notFound } from "next/navigation";
import { guides, staticGuides, guideMetadata } from "@/lib/robot-guides";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return staticGuides();
}
async function findGuide({ params }: Props) {
  const { slug } = await params;
  return guides.find((g) => g.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  return guideMetadata("en", await findGuide(props));
}
export default async function Page(props: Props) {
  const g = await findGuide(props);
  return (
    <>
      <SiteHeader />
      <main style={{ maxWidth: "none", padding: 0 }}>
        <Project g={g} locale="en" />
      </main>
      <SiteFooter />
    </>
  );
}
