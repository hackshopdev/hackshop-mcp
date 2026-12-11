import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { UtilitiesProjects } from "./UtilitiesProjects";
export const metadata = japaneseMetadata("/projects", "保存した工作", "部品の準備状況、完了した工程、作業メモを確認できます。ログインすると、対応するアカウントで工作を同期できます。");

export default function Page() {
  return <div className={styles.page}>
    <header className={styles.hero}><h1>保存した工作</h1><p>部品の準備状況、完了した工程、作業メモを確認できます。ログインすると、対応するアカウントで工作を同期できます。</p></header>
    <UtilitiesProjects /><div className={styles.actions}><Link className={styles.primary} href="/ja/templates">テンプレートから始める</Link><Link href="/ja/#start">新しい工作を計画</Link></div>
  </div>;
}
