import { notFound } from "next/navigation";
import { ExplodedViewerLazy } from "@/components/exploded/ExplodedViewerLazy";
import { HardwareLink, HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { MODEL_DEVICE_IDS, getBoardModel } from "@/lib/models/boards";
import { modelStepsForDevice } from "@/lib/models/plan-steps";
import { DIMENSION_SOURCES } from "@/lib/models/sources";
import { japaneseMetadata } from "@/lib/japanese/metadata";

type Props = { params: Promise<{ deviceId: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return MODEL_DEVICE_IDS.map(deviceId => ({ deviceId })); }
const intro = "ドラッグで回転し、スライダーで部品を離して配置を確認できます。部品を選ぶと説明が開きます（一部英語）。内部の形状や位置は模式的な表現を含みます。";
export async function generateMetadata({ params }: Props) {
  const { deviceId } = await params;
  const model = getBoardModel(deviceId) ?? notFound();
  return japaneseMetadata(
    `/models/${deviceId}`, `${model.name} の 3D モデル`,
    `${model.name} を 3D で回転・分解し、${model.parts.length} 個の部品の位置と役割を確認できます。内部形状には模式的な表現を含みます。`,
  );
}
export default async function Page({ params }: Props) {
  const { deviceId } = await params;
  const model = getBoardModel(deviceId) ?? notFound();
  const dims = DIMENSION_SOURCES[deviceId];
  return <HardwarePage title={`${model.name} の 3D モデル`} intro={intro}>
    <div><ExplodedViewerLazy model={model} steps={modelStepsForDevice(deviceId)} /></div>
    {dims && <section className={styles.section}><h2>モデルの外形寸法</h2>
      <table className={styles.table}><thead><tr><th>方向</th><th>寸法</th><th>参照元</th></tr></thead>
        <tbody>{(["w","h","t"] as const).map(key => <tr key={key}><th scope="row">{{w:"幅",h:"高さ",t:"厚さ"}[key]}</th><td>{dims[key].value} mm {dims[key].approx && "（推定）"}</td>
          <td><a href={dims[key].url}>寸法資料（英語）</a></td></tr>)}</tbody></table></section>}
    <HardwareLink href={`/ja/devices/${deviceId}#reviews`}>ユーザーの評価</HardwareLink>
    <HardwareLink href={`/ja/build/${deviceId}`}>この機種の製作計画を見る</HardwareLink>
  </HardwarePage>;
}
