import Link from "next/link";
import { Fold } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import { MuseIdeas } from "@/components/muse/MuseIdeas";
import { MuseSource } from "@/components/muse/MuseSource";
import { PairingHelp } from "@/components/muse/PairingHelp";
import { DifficultyLegend } from "@/components/DifficultyBadge";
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
  const { esp32, linux, sdkIndex, sources } = getMusePageData();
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
          <div className={catalogue.links}>
            <a href="#templates">作例から選ぶ</a>
            <a href="#pairing">ペアリングで困ったら</a>
          </div>
        </header>

        <section className={catalogue.section} aria-labelledby="compare">
          <div className={catalogue.head}>
            <h2 id="compare">ESP32 向けボード {boards.length} 種類</h2>
            <p>参考価格を確認できたボードから順に並べています。価格は米ドルです。</p>
          </div>
          <BoardTable rows={boards} totals={totals} locale="ja" />
          <details className={catalogue.fold}>
            <summary>初級・中級・上級の違いは？</summary>
            <div className={catalogue.foldBody}>
              <DifficultyLegend className={styles.legend} locale="ja" />
            </div>
          </details>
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

        <MuseIdeas locale="ja" />
        <PairingHelp locale="ja" />

        <section className={catalogue.section} aria-labelledby="reference">
          <div className={catalogue.head}>
            <h2 id="reference">対応機種・作り方・注意点</h2>
          </div>
          <div className={catalogue.folds}>
            <Fold id="build" title="ESP32 で Muse の端末を作る手順">
              <ol className={styles.steps}>
                <li><Link href="/ja/tools/does-my-board-run-muse">ボードの型番と版を照合</Link>し、使える機能、必要な部品、復旧方法を確認します。</li>
                <li><a href="#board-cards">機種別の手順</a>を開きます。バックアップが必要な機種では、書き込み前にファイルが保存されたことを確かめてください。</li>
                <li>対応する書き込み方法と USB ポートを確認します。SDK トークンは手元で設定し、チャットや公開リポジトリに貼り付けないでください。</li>
                <li><Link href="/ja/resources/muse-gadgets-hajimekata#settings">Muse アプリ側の設定</Link>を済ませ、<a href="#pairing">自分の端末を追加</a>します。</li>
              </ol>
              <p>実機がまだない場合は、<Link href="/ja/use-cases/muse-assistant#reply-desk">やり取りの見本</Link>で、必要な操作や表示を先に確かめられます。</p>
            </Fold>
            <Fold id="linux" title="Linux SDK の公式対応ボード">
              <LinuxList rows={linux.officialBoards} />
              <p><Link href="/ja/resources/muse-on-a-raspberry-pi#setup">Raspberry Pi の準備</Link> · <a href="#pairing-linux">ペアリングの時間が過ぎたら</a></p>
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
            <Fold id="print" title="スタンドを 3D プリントする">
              <p><a href="#board-cards">ボードごとの詳細</a>から印刷用ファイルがある機種を選びます。印刷には STL、形を編集するときは STEP を使います。</p>
              <p>型番、コネクターの位置、ケーブルの通り道を確認し、まず 1 個で収まりを試してください。<Link href="/ja/tools/3d-print-cost-calculator">印刷費を試算する</Link></p>
            </Fold>
            <Fold id="caveats" title="購入・書き込みの前に">
              <p>同じチップでも画面、マイク、端子の配線は機種や版によって異なります。見た目が似ていても別の機種向けのファームウェアを書き込まないでください。</p>
              <p><a href="#sdk-boards">SDK の対応一覧</a>と手元の型番を照合し、必要な機能と復旧方法が分からない場合は作業を止めましょう。</p>
            </Fold>
            <Fold id="terms" title="SDK トークンの利用条件">
              <p>自分の Muse アカウントでの個人・非商用の利用に限られます。トークン 1 つにつき最大 {esp32.platform.terms.max_devices_per_token} 台です。</p>
              <p>販売、広告掲載、一般向けに出品する機器にトークンを組み込むことはできません。共有する前に必ず <a href={esp32.platform.terms.url}>Meta の利用規約（英語）</a>を確認してください。</p>
            </Fold>
            <Fold id="sources" title="公式資料・製品情報・関連記事">
              <ul className={styles.sources}>
                {sources.map((source) => <li key={source}><MuseSource url={source} locale="ja" boards={esp32.boards} /></li>)}
              </ul>
            </Fold>
          </div>
          <div className={catalogue.links}>
            <Link href="/ja/muse/stopwatch">ストップウォッチの製作ガイド</Link>
          </div>
        </section>

        <section className={catalogue.section} aria-labelledby="faq">
          <div className={catalogue.head}><h2 id="faq">よくある質問</h2></div>
          <div className={catalogue.folds}>
            <Fold level={3} title="最初の 1 台はどう選べばいいですか？">
              <p>持ち歩くなら電源とボタン、机上で返事を読むなら画面の大きさを確認しましょう。<a href="#templates">作例から選ぶ</a>か、<a href="#start">質問に答えて候補を絞れます</a>。</p>
            </Fold>
            <Fold level={3} title="手元のミニ PC も使えますか？">
              <p><a href="#linux">公式対応機種</a>と<a href="#linux-possible">対応候補</a>を分けて掲載しています。候補の場合は OS や Bluetooth の条件を確認してください。</p>
            </Fold>
            <Fold level={3} title="接続中にボタンを押してもいいですか？">
              <p>画面の案内を優先します。RGB ランプのある ESP32 では、青い点灯と明滅で意味が違います。<a href="#pairing-esp32">ランプの状態を確認する</a></p>
            </Fold>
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
