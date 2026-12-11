import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { UtilitiesIdeaForm } from "./UtilitiesIdeaForm";

export const metadata = japaneseMetadata("/ideas/new", "工作アイデアを投稿", "使ってみたい AI 端末について、利用シーンや必要な機能を投稿できます。");
export default function Page() {
  return <div className={styles.page}><header className={styles.hero}><Link href="/ja/ideas">アイデア一覧</Link><h1>工作アイデアを投稿</h1><p>誰が、どこで、何に使う端末ですか？ 必要な機能や予算を選ぶと、候補のボードを提案できます。</p></header><UtilitiesIdeaForm /></div>;
}
