import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { CommunityGallery } from "@/components/community/CommunityContent";
import styles from "@/components/community/community.module.css";
import ui from "@/components/ui.module.css";
import { communityEditorialEntries } from "@/lib/community/editorial";
import { pageMetadata } from "@/lib/page-metadata";
import { collectionPageJsonLd, jsonForScript } from "@/lib/seo-schema";

const TITLE = "Community builds and ideas · Hackshop";
const DESCRIPTION =
  "Explore Hackshop team concepts, source-checked recipes and honest build notes. Find your next hardware idea and learn how to contribute.";

export const metadata = pageMetadata(TITLE, DESCRIPTION, "/community");

export default function CommunityPage() {
  const entries = communityEditorialEntries();
  const jsonLd = collectionPageJsonLd({
    path: "/community",
    pageName: TITLE,
    description: DESCRIPTION,
    breadcrumbName: "Community",
    listName: "Hackshop community concepts and builds",
    items: entries.map((entry) => ({
      name: entry.title,
      url: `/community/${entry.slug}`,
      description: entry.summary,
    })),
  });

  return (
    <main className={ui.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }}
      />
      <SiteHeader cta={{ href: "/community/new", label: "Share an idea" }} />
      <div className={styles.shell}>
        <CommunityGallery />
        <SiteFooter />
      </div>
    </main>
  );
}
