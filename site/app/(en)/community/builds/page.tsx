import Link from "next/link";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { BuildGroupLinks, CommunityBuildList } from "@/components/community/CommunityBuilds";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import { buildHref, COMMUNITY_BUILDS } from "@/lib/community/builds";
import { pageMetadata } from "@/lib/page-metadata";
import { collectionPageJsonLd, jsonForScript } from "@/lib/seo-schema";

const TITLE = "Open-source hardware builds to try · Hackshop";
const DESCRIPTION =
  "Open-source robots, sensors, displays and music players other people built, with the parts, skills, licence and safety notes for each.";

export const metadata = pageMetadata(TITLE, DESCRIPTION, "/community/builds");

export default function CommunityBuildsPage() {
  const jsonLd = collectionPageJsonLd({
    path: "/community/builds",
    pageName: TITLE,
    description: DESCRIPTION,
    breadcrumbName: "Open-source builds",
    listName: "Open-source hardware builds",
    items: COMMUNITY_BUILDS.map((build) => ({ name: build.title, url: buildHref(build, "en"), description: build.summary })),
  });
  return (
    <main className={`${ui.page} ${catalogue.page}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }} />
      <SiteHeader />
      <div className={`${ui.shell} ${catalogue.shell}`}>
        <header className={catalogue.hero}>
          <p className={ui.eyebrow}>Community</p>
          <h1>Open-source builds to try</h1>
          <p className={catalogue.lede}>
            {COMMUNITY_BUILDS.length} projects other people designed and published. We checked each project&apos;s page
            and licence, but Hackshop has not built or tested them.
          </p>
          <BuildGroupLinks locale="en" />
        </header>
        <CommunityBuildList locale="en" />
        <p className={catalogue.note}>
          Made one of these, or know one we should list? <Link href="/ideas/new">Tell us about it</Link>.
        </p>
      </div>
      <SiteFooter />
    </main>
  );
}
