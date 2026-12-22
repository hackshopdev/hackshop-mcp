import { CollectionCover } from "@/components/editorial/CollectionCover";
import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { UtilitiesDirectory } from "./UtilitiesDirectory";
import { ToolPictureNote } from "@/components/tools/ToolPicture";
export const metadata = japaneseMetadata("/tools", "工作ツール", "ボード選び、USB 接続とドライバーの確認、書き込みエラーの原因調べ、ケースの造形費用の試算に使えます。");

export default function Page() {
  return <div className={styles.page}>
    <CollectionCover kind="tools" locale="ja"><header className={styles.hero}><h1>工作ツール</h1><p>ボード選び、USB 接続とドライバーの確認、書き込みエラーの原因調べ、ケースの造形費用の試算に使えます。</p></header></CollectionCover>
    <UtilitiesDirectory /><ToolPictureNote lang="ja" /><p><Link href="/ja/inventory">手持ちの機器を登録する</Link></p>
  </div>;
}
