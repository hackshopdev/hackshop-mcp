import { notFound } from "next/navigation";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { SetupDetail } from "@/components/community/SetupDetail";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import { SETUP_BUILDS, setupBuild } from "@/lib/community/builds";
import { setupJsonLd } from "@/lib/community/setup-schema";
import { pageMetadata } from "@/lib/page-metadata";
import { jsonForScript } from "@/lib/seo-schema";

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return SETUP_BUILDS.map((build) => ({ id: build.id })); }

export async function generateMetadata({ params }: Props) {
  const build = setupBuild((await params).id);
  return build ? pageMetadata(`${build.title} · Hackshop`, build.summary, `/community/builds/${build.id}`) : {};
}

export default async function SetupPage({ params }: Props) {
  const build = setupBuild((await params).id);
  if (!build) notFound();
  return (
    <main className={`${ui.page} ${catalogue.page}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(setupJsonLd(build, "en")) }} />
      <SiteHeader />
      <SetupDetail build={build} locale="en" />
      <SiteFooter />
    </main>
  );
}
