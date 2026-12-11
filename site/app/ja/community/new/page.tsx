import Link from "next/link";
import { HardwareLink, HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";

const title = "作りたいものを投稿する";
const intro = "アイデア掲示板では、作りたいものやハードウェアの提案をテキストで共有できます。";
export const metadata = { ...japaneseMetadata("/community/new", title, intro), robots: { index: false, follow: true } };
export default function Page() {
  return <HardwarePage title={title} intro={intro}><div className={styles.actions}><HardwareLink href="/ja/ideas/new">投稿フォームを開く</HardwareLink>
    <Link href="/ja/ideas">ほかの人のアイデアを読む</Link></div>
    <section className={styles.section}><h2>何を書けばいい？</h2>
      <p>使う人と場面、端末にしてほしいことを一つずつ書いてください。候補の部品があれば型番を、すでに試したことがあれば観察できた結果を添えます。</p>
      <p>掲示板へ投稿できるのはテキストです。写真のアップロードとリンクの投稿には対応していません。</p>
    </section><Link href="/ja/learn">初めての製作ガイドを読む</Link></HardwarePage>;
}
