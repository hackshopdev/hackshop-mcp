import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { toolCopy, UtilitiesDirectory } from "../UtilitiesDirectory";
import { PrintCostCalculator } from "@/app/(en)/tools/3d-print-cost-calculator/PrintCostCalculator";

const slug = "3d-print-cost-calculator";
const [title, description] = toolCopy[slug]!;
export const metadata = japaneseMetadata("/tools/" + slug, title, description);

export default function Page() {
  return <div className={styles.page}>
    <header className={styles.hero}><Link href="/ja/tools">工作ツール一覧</Link><h1>{title}</h1><p>{description}</p></header>
    <PrintCostCalculator locale="ja" />
    <section className={styles.section}><h2>次の工作に進む</h2><div className={styles.actions}><Link className={styles.primary} href="/ja/#start">製作プランを作る</Link><Link className={styles.secondary} href="/ja/store">必要な部品を探す</Link></div></section>
    <UtilitiesDirectory except={slug} />
  </div>;
}
