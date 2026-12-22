import styles from "@/components/japanese/japanese.module.css";
import { SiteSearch } from "@/components/search/SiteSearch";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { NOINDEX } from "@/lib/noindex";

export const metadata = {
  ...japaneseMetadata("/search", "検索", "ボード、機器、プロジェクト、製作ガイド、分解事例を探せます。"),
  ...NOINDEX,
};

export default function Page() {
  return (
    <div className={styles.page}>
      <header className={styles.hero}><h1>検索</h1></header>
      <SiteSearch locale="ja" />
    </div>
  );
}
