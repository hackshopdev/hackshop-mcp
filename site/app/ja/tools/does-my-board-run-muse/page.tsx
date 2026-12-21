import { MUSE_STARTER_KIT } from "@/app/(en)/tools/_components/UtilitiesKits";
import { HardwareKitStrip } from "@/app/(en)/tools/_components/HardwareKitStrip";
import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { toolCopy, UtilitiesDirectory } from "../UtilitiesDirectory";
import { BoardChecker } from "@/app/(en)/tools/does-my-board-run-muse/BoardChecker";
import { resolvedLinks, sdkListBoards } from "@/app/(en)/tools/does-my-board-run-muse/UtilitiesInputs";

const slug = "does-my-board-run-muse";
const [title, description] = toolCopy[slug]!;
export const metadata = japaneseMetadata("/tools/" + slug, title, description);

export default function Page() {
  return <div className={styles.page}>
    <header className={styles.hero}><Link href="/ja/tools">工作ツール一覧</Link><h1>{title}</h1><p>{description}</p></header>
    <BoardChecker locale="ja" links={resolvedLinks()} sdkBoards={sdkListBoards()} />
    <section className={styles.section}><h2>次の工作に進む</h2><div className={styles.actions}><Link className={styles.primary} href="/ja/#start">製作プランを作る</Link><Link className={styles.secondary} href="/ja/store">必要な部品を探す</Link></div></section>
    <HardwareKitStrip locale="ja" heading="必要な機器と部品を探す" intro="手持ちの機器で足りるか確認してから、型番・付属品・価格を販売店で比較してください。" items={MUSE_STARTER_KIT} />
    <UtilitiesDirectory except={slug} />
  </div>;
}
