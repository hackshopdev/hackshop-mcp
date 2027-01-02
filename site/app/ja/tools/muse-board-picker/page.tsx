import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { toolCopy, UtilitiesDirectory } from "../UtilitiesDirectory";
import { BoardPicker } from "@/app/(en)/tools/muse-board-picker/BoardPicker";
import { fittingBoards } from "@/lib/tools/fitting-boards";
import { partsByDevice, boardPagesByDevice } from "@/app/(en)/tools/muse-board-picker/UtilitiesInputs";
import { HardwareKitStrip } from "@/components/HardwareKitStrip";
import { MUSE_PICKER_KIT } from "@/lib/hardware-kits";

const slug = "muse-board-picker";
const [title, description] = toolCopy[slug]!;
export const metadata = japaneseMetadata("/tools/" + slug, title, description);

export default function Page() {
  return <div className={styles.page}>
    <header className={styles.hero}><Link href="/ja/tools">工作ツール一覧</Link><h1>{title}</h1><p>{description}</p></header>
    <BoardPicker locale="ja" parts={partsByDevice()} boardPages={boardPagesByDevice()} matches={fittingBoards()} />
    <section className={styles.section}><h2>次の工作に進む</h2><div className={styles.actions}><Link className={styles.primary} href="/ja/#start">製作プランを作る</Link><Link className={styles.secondary} href="/ja/store">必要な部品を探す</Link></div></section>
    <HardwareKitStrip locale="ja" heading="おすすめボードの購入先" intro="迷ったときに選びやすい 3 台と、書き込みに必要なケーブルです。" items={MUSE_PICKER_KIT} surface="tool:muse-board-picker" />
    <UtilitiesDirectory except={slug} />
  </div>;
}
