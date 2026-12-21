import Link from "next/link";
import { Fold } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import { GadgetPlanner } from "@/components/GadgetPlanner";
import { BoardCard, BoardTable, boardTotals } from "@/components/muse/BoardCompare";
import { SdkBoardIndex } from "@/components/muse/SdkBoardIndex";
import ui from "@/components/ui.module.css";
import { boardPath } from "@/lib/board-slugs";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { boardsForDisplay, getMusePageData, type MuseBoardRow } from "@/lib/muse-page";
import { difficultyMap } from "@/lib/ui/difficulty";
import styles from "../../(en)/muse/muse.module.css";

const title = "Muse 用のボードを選ぶ";
const intro = "使う場所、操作方法、センサー、予算から候補を絞り、対応状況や必要な部品を比べられます。";
export const metadata = japaneseMetadata("/muse", title, intro);

export default function Page() {
  const { esp32, linux, sdkIndex } = getMusePageData();
  const boards = boardsForDisplay(esp32.boards);
  const totals = boardTotals(boards);
  return (
    <div className={`${ui.page} ${catalogue.page}`}>
      <HashOpen />
      <div className={`${ui.shell} ${catalogue.shell}`}>
        <header className={catalogue.hero}>
          <p className={ui.eyebrow}>Muse ボード</p>
          <h1>{title}</h1>
          <p className={catalogue.lede}>{intro}</p>
          <div className={catalogue.heroActions}>
            <a className={ui.btnPrimary} href="#compare">
              ボードを比べる
            </a>
            <a className={ui.btnSecondary} href="#start">
              質問に答えて選ぶ
            </a>
          </div>
        </header>

        <section className={catalogue.section} aria-labelledby="compare">
          <div className={catalogue.head}>
            <h2 id="compare">ESP32 向けボード {boards.length} 種類</h2>
            <p>参考価格を確認できたボードから順に並べています。価格は米ドルです。</p>
          </div>
          <BoardTable rows={boards} totals={totals} locale="ja" />
          <div className={styles.cardsHead}>
            <h3 id="board-cards">ボードごとの詳細</h3>
            <p>開くと、製作手順、ビルドコマンド、印刷用ファイルを確認できます。画像の多くは製品写真ではなく 3D レンダリングです。</p>
          </div>
          <div className={catalogue.list}>
            {boards.map((row) => (
              <BoardCard row={row} total={totals.get(row.device.id) ?? null} locale="ja" key={row.device.id} />
            ))}
          </div>
        </section>

        <section className={catalogue.section} id="start" aria-labelledby="how-to-start">
          <div className={catalogue.head}>
            <h2 id="how-to-start">質問に答えて選ぶ</h2>
          </div>
          <div className={styles.planner}>
            <GadgetPlanner locale="ja" source="muse_ja" readQuery difficulties={difficultyMap()} />
          </div>
        </section>

        <section className={catalogue.section} aria-labelledby="reference">
          <div className={catalogue.head}>
            <h2 id="reference">そのほかの対応機種</h2>
          </div>
          <div className={catalogue.folds}>
            <Fold id="linux" title="Linux SDK の公式対応ボード">
              <LinuxList rows={linux.officialBoards} />
            </Fold>
            <Fold id="linux-possible" title="Linux SDK の対応候補">
              <LinuxList rows={linux.possibleBoards} />
            </Fold>
            <Fold id="sdk-boards" title={`Muse SDK に載っているすべてのボード（${sdkIndex.total}）`}>
              <p>
                対応状況と注記は SDK の記載のままです。Hackshop にページがあるボードはそこへ、ほかは Meta
                の説明へリンクしています。
              </p>
              <SdkBoardIndex index={sdkIndex} locale="ja" />
            </Fold>
          </div>
          <div className={catalogue.links}>
            <Link href="/ja/muse/stopwatch">ストップウォッチの製作ガイド</Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function LinuxList({ rows }: { rows: MuseBoardRow[] }) {
  return (
    <ul>
      {rows.map((row) => (
        <li key={row.device.id}>
          <Link href={`/ja${boardPath(row.device.id) ?? `/build/${row.device.id}`}`}>{row.device.name}</Link>
          {row.priceLabel !== "Price unknown" && ` · ボード参考価格 ${row.priceLabel}`}
        </li>
      ))}
    </ul>
  );
}
