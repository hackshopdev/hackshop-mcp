import catalogue from "@/components/catalogue/catalogue.module.css";
import ui from "@/components/ui.module.css";
import { WhatsNew } from "@/components/whats-new/WhatsNew";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { COPY, FEED_PATH } from "@/lib/whats-new/copy";

// "Last 7 days" moves on without a deploy.
export const revalidate = 3600;

const base = japaneseMetadata("/new", COPY.ja.metaTitle, COPY.ja.description);
export const metadata = {
  ...base,
  alternates: { ...base.alternates, types: { "application/rss+xml": [{ url: FEED_PATH.ja, title: COPY.ja.feedTitle }] } },
};

export default function Page() {
  return (
    <div className={`${ui.page} ${catalogue.page}`}>
      <WhatsNew locale="ja" />
    </div>
  );
}
