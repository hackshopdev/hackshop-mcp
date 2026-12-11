import { JapaneseFooter, JapaneseHeader } from "@/components/japanese/JapaneseNavigation";
import { SiteDocument } from "@/components/SiteDocument";
import styles from "@/components/japanese/japanese.module.css";

export { metadata, viewport } from "@/components/SiteDocument";

export default function JapaneseLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteDocument lang="ja">
      <div className={styles.locale}>
        <JapaneseHeader />
        <main id="ja-content" className={styles.content}>{children}</main>
        <JapaneseFooter />
      </div>
    </SiteDocument>
  );
}
