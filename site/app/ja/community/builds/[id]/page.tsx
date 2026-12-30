import { notFound } from "next/navigation";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { SetupDetail } from "@/components/community/SetupDetail";
import ui from "@/components/ui.module.css";
import { SETUP_BUILDS, setupBuild } from "@/lib/community/builds";
import { setupJsonLd } from "@/lib/community/setup-schema";
import { SETUPS_JA } from "@/lib/community/setups-ja";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { jsonForScript } from "@/lib/seo-schema";

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return SETUP_BUILDS.map((build) => ({ id: build.id })); }

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const ja = SETUPS_JA[id];
  return ja ? japaneseMetadata(`/community/builds/${id}`, ja.title, ja.summary) : {};
}

export default async function Page({ params }: Props) {
  const build = setupBuild((await params).id);
  if (!build) notFound();
  return (
    <div className={`${ui.page} ${catalogue.page}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(setupJsonLd(build, "ja")) }} />
      <SetupDetail build={build} locale="ja" />
    </div>
  );
}
