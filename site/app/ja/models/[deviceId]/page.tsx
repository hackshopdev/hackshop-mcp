import { notFound } from "next/navigation";
import { ExplodedViewerLazy } from "@/components/exploded/ExplodedViewerLazy";
import { LessonLink } from "@/components/lessons/LessonLinks";
import { HardwareLink, HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { EXPLODED_MODELS, getBoardModel } from "@/lib/models/boards";
import { directoryDevice, directoryShareImage } from "@/lib/directory";
import { modelPartName } from "@/components/exploded/part-names";
import { modelStepsForDevice } from "@/lib/models/plan-steps";
import { DIMENSION_SOURCES } from "@/lib/models/sources";
import { japaneseMetadata } from "@/lib/japanese/metadata";

type Props = { params: Promise<{ deviceId: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return EXPLODED_MODELS.map(({ deviceId }) => ({ deviceId })); }
const intro = "ドラッグで回転し、スライダーで部品を離して配置を確認できます。部品を選ぶと説明が開きます。「線画」で部品番号付きの SVG・PNG を保存できます。内部の形状や位置は概略です。";
export async function generateMetadata({ params }: Props) {
  const { deviceId } = await params;
  const model = getBoardModel(deviceId) ?? notFound();
  return japaneseMetadata(
    `/models/${deviceId}`, `${model.name} の 3D モデル`,
    `${model.name} を 3D で回転・分解し、${model.parts.length} 個の部品の位置と役割を確認できます。概略図を SVG・PNG 形式で保存できます。`,
    directoryShareImage(deviceId),
  );
}
export default async function Page({ params }: Props) {
  const { deviceId } = await params;
  const model = getBoardModel(deviceId) ?? notFound();
  const dims = DIMENSION_SOURCES[deviceId];
  const schematic = model.parts.every(part => !!part.lessonJa);
  const device = directoryDevice(deviceId);
  return <HardwarePage title={`${model.name} の 3D モデル`}
    intro={intro + (schematic ? "画面表示は一例です。実機を分解する手順は示していません。" : "一部の説明は英語です。")}>
    <LessonLink id={deviceId} locale="ja" surface="model" />
    <p><a href="#drawing">部品番号付きの線画を開く</a></p>
    <div id="drawing"><ExplodedViewerLazy model={model} steps={modelStepsForDevice(deviceId)} /></div>
    {schematic && <section className={styles.section}><h2>各部品の役割</h2>
      <dl>{model.parts.map((part) => <div key={part.id}>
        <dt><strong>{modelPartName(part, true)}</strong></dt>
        <dd><p>{part.lessonJa}</p>{!part.external && !part.stl && <a href={`#drawing=${part.id}`}>図で位置を見る</a>}</dd>
      </div>)}</dl>
      <ul>{model.sources.map((source, i) => <li key={source}>
        <a href={source} target="_blank" rel="noreferrer">資料 {i+1} · {new URL(source).hostname.replace(/^www\./, "")} ↗</a>
      </li>)}</ul>
    </section>}
    {dims && <section className={styles.section}><h2>モデルの外形寸法</h2>
      <table className={styles.table}><thead><tr><th>方向</th><th>寸法</th><th>参照元</th></tr></thead>
        <tbody>{(["w","h","t"] as const).map(key => <tr key={key}><th scope="row">{{w:"幅",h:"高さ",t:"厚さ"}[key]}</th><td>{dims[key].value} mm {dims[key].approx && "（推定）"}</td>
          <td><a href={dims[key].url}>寸法資料（英語）</a></td></tr>)}</tbody></table></section>}
    <HardwareLink href={`/ja/devices/${deviceId}#reviews`}>ユーザーの評価</HardwareLink>
    {device?.support === "build" ? <HardwareLink href={`/ja/build/${deviceId}`}>この機種の製作計画を見る</HardwareLink>
      : <HardwareLink href={`/ja/devices/${deviceId}`}>機器の仕様と参考資料を見る</HardwareLink>}
  </HardwarePage>;
}
