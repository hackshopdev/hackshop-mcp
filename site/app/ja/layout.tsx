import { JapaneseFooter, JapaneseHeader } from "@/components/japanese/JapaneseNavigation";
import { DocumentLanguage } from "./muse/stopwatch/DocumentLanguage";
import styles from "@/components/japanese/japanese.module.css";

export default function JapaneseLayout({ children }: { children: React.ReactNode }) {
  return <div lang="ja" className={styles.locale}>
    <DocumentLanguage />
    <JapaneseHeader />
    <main id="ja-content" className={styles.content}>{children}</main>
    <JapaneseFooter />
  </div>;
}
