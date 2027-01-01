import { LessonShelf } from "@/components/lessons/LessonShelf";
import { GuideShelf } from "@/components/robot-guides/Guides";
import { CopyButton } from "@/components/CopyButton";
import Link from "next/link";
import { HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";

const title = "初めてのハードウェア製作";
const intro = "まずは一つの動作を確かめましょう。機種選びから、別の人が追試できる記録を残すまでの五つのステップです。";
export const metadata = japaneseMetadata("/learn", title, intro);
const steps = [
  ["型番を決める", "何を入力し、何が返ってくれば成功かを一文で書きます。手元のボードの製品名とリビジョンを控え、対応機種の一覧と照合します。", "/ja/muse", "対応ボードを探す"],
  ["作業の前提を確認する", "必要な部品、対応する SDK、機種固有の注意点を読みます。元に戻す手順が分からない場合は、設定を書き換える前に製品資料を確認します。", "/ja/models", "機種の構成を見る"],
  ["一つの動作を確かめる", "レシピの確認項目を一つ選び、どんな入力でどんな出力が得られたかを記録します。例えば卓上端末なら、話しかけたあとに画面に返事が出るかを観察します。", "/ja/builds/muse-desk-orb", "卓上端末の確認項目を見る"],
  ["一か所だけ変える", "表示内容や置き場所など、最初の構成から一つだけ変更します。同じ確認を繰り返すと、変更前後の違いを比較できます。", "/ja/displays", "画面の使い方を考える"],
  ["結果を残す", "使った型番、部品の代替、ソフトウェアの版、動いたことと未確認の点を残します。動画や写真を残す場合は、模型と実機の区別がつくようにします。", "/ja/community", "チームの製作記録を見る"],
];
const prompt = "手元の機種で最初に確認する動作を一つ決めたいです。型番とリビジョン、必要な部品、公式資料、期待する結果を一緒に整理してください。実機で観察したことと未確認の点を分けて HARDWARE.md に記録します。";

export default function Page() {
  return <HardwarePage title={title} intro={intro}><LessonShelf locale="ja" /><ol className={styles.list}>{steps.map(([heading,body,href,label]) =>
    <li className={styles.section} key={heading}><h2>{heading}</h2><p>{body}</p><Link href={href}>{label}</Link></li>)}</ol>
    <section className={styles.section}><h2>AI に相談するための文例</h2><p>{prompt}</p>
      <CopyButton className={styles.secondary} text={prompt} label="文例をコピー" copiedLabel="コピーしました" />
    </section><GuideShelf locale="ja" /></HardwarePage>;
}
