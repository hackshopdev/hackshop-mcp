import Link from "next/link";
import { InventoryEditor } from "@/components/InventoryEditor";
import styles from "@/components/japanese/japanese.module.css";
import { loadCatalog } from "@/lib/catalog";
import { categoryName } from "@/lib/device-categories";
import { japaneseMetadata } from "@/lib/japanese/metadata";

export const metadata = japaneseMetadata("/inventory", "手持ちの機器", "すでに持っている機器を登録して、工作の部品選びに活用できます。登録内容はこのブラウザーに保存されます。");

export default function Page() {
  const devices = loadCatalog()
    .devices.map(({ id, name, category }) => ({ id, name, category, categoryName: categoryName(category, "ja") }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <h1>手持ちの機器</h1>
        <p>
          すでに持っている機器を登録して、工作の部品選びに活用できます。登録内容はこのブラウザーに保存されます。{" "}
          <Link href="/ja/devices#suggest">一覧にない機器を提案する</Link>
        </p>
      </header>
      <InventoryEditor devices={devices} locale="ja" />
    </div>
  );
}
