import { BoardFirstLook } from "@/components/BoardFirstLook";
import { SharePublic } from "@/components/SharePublic";
import { WaveshareModelCheck, waveshareModel } from "@/components/WaveshareModelCheck";
import { shortBoardName } from "@/lib/seo-schema";
import { DeviceUsesLinks } from "@/components/device-uses/DeviceUses";
import { BuildShort } from "@/components/shorts/BuildShort";
import { withStock } from "@/lib/ui/stock";
import Link from "next/link";
import { MakeThis } from "@/components/uses/MakeThis";
import { notFound } from "next/navigation";
import { AgentPageBar } from "@/components/AgentPageBar";
import { HardwareLink, HardwarePage } from "@/components/japanese/HardwareUI";
import { StartBuildButton } from "@/components/StartBuildButton";
import { TellMyAgent } from "@/components/TellMyAgent";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import styles from "@/components/japanese/japanese.module.css";
import { allBoardSlugs, deviceIdForSlug } from "@/lib/board-slugs";
import { getMusePageData } from "@/lib/muse-page";
import { getBoardRender } from "@/lib/renders";
import { renderCredit } from "@/lib/render-credits";
import { getBoardModel } from "@/lib/models/boards";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { buildPlanToolHint } from "@/lib/agent-prompts";
import { japaneseBuildPrompt } from "@/lib/japanese-sellers";
import { BoardBuyLinks } from "./BoardBuyLinks";
import { JAPANESE_SETUP_GUIDES } from "@/lib/start-here";
import { EagerImage } from "@/components/renders/EagerImage";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return allBoardSlugs().filter(slug => slug !== "stopwatch").map(slug => ({ slug })); }

function board(slug: string) {
  const data = getMusePageData();
  const id = deviceIdForSlug(slug);
  return [...data.esp32.boards, ...data.linux.officialBoards, ...data.linux.possibleBoards].find(row => row.device.id === id) ?? notFound();
}
function boardIntro(id: string) {
  if (id === "m5stack-sticks3") {
    return "ボタンを押して質問し、手元の画面で答えを読む音声リモコンです。まずは2つの計算例で、答えが切り替わる様子を試してみましょう。";
  }
  if (id === "m5stack-stickc-plus2") {
    return "手持ちのStickC Plus2で、Museの返事を画面で読むリモコンを作れます。書き込みの前に、本体の型番を確認しましょう。";
  }
  return "Muse SDK での対応状況と入出力を確認し、このボードの部品表と製作計画を開けます。";
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const { device, board: spec } = board(slug);
  const variant = waveshareModel(device.id);
  if (variant) {
    const name = shortBoardName(device.name);
    const other = variant.suffix === "1.75C" ? "1.75" : "1.75C";
    return japaneseMetadata(
      `/muse/${slug}`, `${name}のMuse設定｜${other}との違い`,
      `${name}（フラッシュ${variant.memory} MB）と${other}の見分け方。型番に合うMuse SDKの設定、必要な部品、組み立て手順と購入先を確認できます。`,
    );
  }
  if (device.id === "m5stack-sticks3") {
    return japaneseMetadata(
      `/muse/${slug}`, "M5StickS3（K150）でMuseを使う｜仕様と作例",
      "M5StickS3を音声リモコンにする作例です。実機がなくてもブラウザーでMuseの短い返事を試せます。StickC Plus2との見分け方や必要な部品、国内の購入先も紹介します。",
    );
  }
  if (device.id === "m5stack-stickc-plus2") {
    return japaneseMetadata(
      `/muse/${slug}`, "M5StickC Plus2（K016-P2）のMuse設定と仕様",
      "手元のM5StickC Plus2でMuseを使うには、まず型番がK016-P2かを確認します。StickS3との違いを確かめてから、部品表と書き込み前の注意点を確認できます。",
    );
  }
  const support = spec.support === "official" ? "公式対応ボード" : "対応候補のボード";
  return japaneseMetadata(
    `/muse/${slug}`, `${device.name} の Muse 対応情報`,
    `Muse SDK の${support}、${device.name} の仕様と入出力を確認。${spec.chip ? `搭載チップは ${spec.chip}。` : ""}機種専用の部品表と製作計画を掲載しています。`,
  );
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const row = board(slug);
  const { device, board: b } = row;
  const render = getBoardRender(device.id);
  const credit = renderCredit(device.id);
  const prompt = japaneseBuildPrompt(device.name, device.id);
  const model = waveshareModel(device.id);
  const name = model ? shortBoardName(device.name) : device.name;
  const sellers = <BoardBuyLinks deviceId={device.id} buyUrl={device.buy_url ?? null} priceLabel={row.priceLabel} />;
  return <HardwarePage title={name} intro={model ? "丸型のAIチャームを作る前に、手元のボードに合うMuse SDKの設定を確認しましょう。" : boardIntro(device.id)}>
  {model && <WaveshareModelCheck deviceId={device.id} locale="ja" surface="board" />}
  <BoardFirstLook id={device.id} locale="ja" />
  {!model && sellers}
  {JAPANESE_SETUP_GUIDES[device.id] && <p><Link href={JAPANESE_SETUP_GUIDES[device.id]}>{name}の{b.features.compute ? "セットアップ" : "書き込み"}手順を日本語で読む →</Link></p>}
  <div className={styles.actions}>
    <StartBuildButton className={styles.primary} deviceId={device.id} projectName={name} source="board_page_ja" locale="ja" label="このビルドを保存" busyLabel="保存中…" />
    <TellMyAgent prompt={prompt} surface="board_page_ja" locale="ja" label="AIに渡す指示をコピー" />
  </div>
  {model && sellers}
  <MakeThis deviceIds={[device.id]} locale="ja" surface="board_page" />
  <DeviceUsesLinks deviceIds={[device.id]} locale="ja" />
  {render && <figure className={styles.boardFigure}>
    <EagerImage src={render.hero.src} width={render.hero.width} height={render.hero.height} alt={`${device.name} の外観を示す3Dレンダリング`} fetchPriority="high" />
    <figcaption><a href={`/ja/gallery#view=${device.id}`}>ギャラリーで外観を見る ↗</a>{credit && <> · <a href={credit.href} rel="license noopener">{credit.text.ja}</a></>}</figcaption>
  </figure>}<div className={styles.actions}>
    <SharePublic path={`/ja/muse/${slug}`} label="ボードを共有" />
    <Link href={`/ja/devices/${device.id}#reviews`}>ユーザーの評価</Link>
    <HardwareLink href={`/ja/build/${device.id}`}>部品表と製作計画を見る</HardwareLink>
    {getBoardModel(device.id) && <Link href={`/ja/models/${device.id}`}>3D モデルを見る</Link>}
  </div><BuildShort path={`/muse/${slug}`} locale="ja" /><section className={styles.section}><h2>このボードの仕様</h2><dl>
    <dt>SDK の対応状況</dt><dd>{b.support === "official" ? "公式対応" : "対応候補（要確認）"}</dd>
    <dt>機種 ID</dt><dd>{device.id}</dd><dt>ボード区分</dt><dd>{row.tier}</dd>
    {b.chip && <><dt>チップ</dt><dd>{b.chip}</dd></>}
    {row.imageLabel && <><dt>画像表示</dt><dd>{row.imageLabel === "Color" ? "カラー" : row.imageLabel === "Grayscale" ? "グレースケール" : "白黒"}</dd></>}
    {row.voiceLabel && <><dt>対話</dt><dd>{{ "Text replies": "テキスト応答", "Voice in, text replies": "音声入力・テキスト応答", "Voice in, no speaker": "音声入力・スピーカーなし" }[row.voiceLabel]}</dd></>}
    {row.priceLabel !== "Price unknown" && <><dt>ボード参考価格（米ドル）</dt><dd>{withStock(row.priceLabel, device.stock, "ja", device.id)}</dd></>}
  </dl>{row.docsUrl && <a href={row.docsUrl}>機種別の技術資料（英語）</a>}</section>
  {row.printables.length > 0 && <section className={styles.section}><h2>造形用データ</h2><p>印刷前にお手元の機種と寸法を照合してください。</p><ul>{row.printables.map(p => <li key={p.part}>{p.part === "enclosure" ? "ケース" : "卓上スタンド"} · <a href={p.urls.stl}>STL</a> / <a href={p.urls.step}>STEP</a></li>)}</ul></section>}
  <RelatedGuides locale="ja" from="muse" device={device.id} />
  <section className={styles.section} aria-label="このボードをAIエージェントに渡す">
    <AgentPageBar title={device.name} pageUrl={`/ja/muse/${slug}`} mcpHint={buildPlanToolHint(device.id)} prompt={prompt} surface="board_page_ja" locale="ja" />
  </section>
  <Link href="/ja/muse">他のボードと比較する</Link></HardwarePage>;
}
