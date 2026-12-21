import Link from "next/link";
import { HardwarePage } from "@/components/japanese/HardwareUI";
import { GadgetPlanner } from "@/components/GadgetPlanner";
import { difficultyMap } from "@/lib/ui/difficulty";
import styles from "@/components/japanese/japanese.module.css";
import { boardPath } from "@/lib/board-slugs";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { getMusePageData } from "@/lib/muse-page";
import { SdkBoardIndex } from "@/components/muse/SdkBoardIndex";

const title = "Muse 用のボードを選ぶ";
const intro = "使う場所、操作方法、センサー、予算から候補を絞り、対応状況や必要な部品を比べられます。";
export const metadata = japaneseMetadata("/muse", title, intro);

export default function Page() {
  const { esp32, linux, sdkIndex } = getMusePageData();
  const groups = [
    { name: "ESP32 向けボード", rows: esp32.boards },
    { name: "Linux SDK の公式対応ボード", rows: linux.officialBoards },
    { name: "Linux SDK の対応候補", rows: linux.possibleBoards },
  ];
  return <HardwarePage title={title} intro={intro}><section id="start" className={styles.section}><GadgetPlanner locale="ja" source="muse_ja" readQuery difficulties={difficultyMap()} /></section>
    {groups.map(g => <section className={styles.section} key={g.name}><h2>{g.name}</h2><ul className={styles.list}>{g.rows.map(row =>
      <li key={row.device.id}><Link href={`/ja${boardPath(row.device.id) ?? `/build/${row.device.id}`}`}>{row.device.name}</Link>
        {row.priceLabel !== "Price unknown" && ` · ボード参考価格 ${row.priceLabel}`}</li>)}</ul></section>)}
    <section className={styles.section} id="sdk-boards"><h2>Muse SDK に載っているすべてのボード</h2><p>対応状況と注記は SDK の記載のままです。Hackshop にページがあるボードはそこへ、ほかは Meta の説明へリンクしています。</p><SdkBoardIndex index={sdkIndex} locale="ja" /></section>
    <Link href="/ja/muse/stopwatch">ストップウォッチの製作ガイド</Link>
  </HardwarePage>;
}
