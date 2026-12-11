import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { UtilitiesInventory } from "./UtilitiesInventory";
import { loadCatalog } from "@/lib/catalog";
export const metadata = japaneseMetadata("/inventory", "手持ちの機器", "すでに持っている機器を登録して、工作の部品選びに活用できます。登録内容はこのブラウザーに保存されます。");

export default function Page() {
  const devices = loadCatalog().devices.map(({ id, name, category }) => ({ id, name, category })).sort((a, b) => a.name.localeCompare(b.name));
  return <div className={styles.page}>
    <header className={styles.hero}><h1>手持ちの機器</h1><p>すでに持っている機器を登録して、工作の部品選びに活用できます。登録内容はこのブラウザーに保存されます。</p></header>
    <UtilitiesInventory devices={devices} /><p><Link href="/ja/templates">工作テンプレートを探す</Link></p>
  </div>;
}
