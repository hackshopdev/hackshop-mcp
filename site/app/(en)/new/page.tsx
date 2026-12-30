import catalogue from "@/components/catalogue/catalogue.module.css";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import { WhatsNew } from "@/components/whats-new/WhatsNew";
import { pageMetadata } from "@/lib/page-metadata";
import { COPY, FEED_PATH } from "@/lib/whats-new/copy";

// "Last 7 days" moves on without a deploy.
export const revalidate = 3600;

const base = pageMetadata(COPY.en.metaTitle, COPY.en.description, "/new");
export const metadata = {
  ...base,
  alternates: { ...base.alternates, types: { "application/rss+xml": [{ url: FEED_PATH.en, title: COPY.en.feedTitle }] } },
};

export default function Page() {
  return (
    <main className={`${ui.page} ${catalogue.page}`}>
      <SiteHeader />
      <WhatsNew locale="en" />
      <SiteFooter />
    </main>
  );
}
