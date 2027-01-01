import { directoryDevice } from "@/lib/directory";
import { ModelTile } from "@/components/renders/ModelTile";
import Link from "next/link";
import { HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { EXPLODED_MODELS } from "@/lib/models/boards";
import { japaneseMetadata } from "@/lib/japanese/metadata";

const title = "機器の中身を 3D で見る";
const intro = `${EXPLODED_MODELS.length} 機種の 3D モデルを回転・分解して、部品の配置を確認できます。部品番号付きの線画を SVG・PNG 形式で保存できます。内部配置は概略です。機種別ページで外形寸法の出典を確認できます。`;
export const metadata = japaneseMetadata("/models", title, intro);
export default function Page() {
  return <HardwarePage cover="models" title={title} intro={intro}><div className={styles.grid}>{EXPLODED_MODELS.map(m =>
    <Link key={m.deviceId} className={styles.card} href={`/ja/models/${m.deviceId}`}><ModelTile deviceId={m.deviceId} name={m.name} illustration={directoryDevice(m.deviceId)?.support === "reference" ? "/directory-art/" + m.deviceId + ".svg" : undefined} /><h2>{m.name}</h2><p>モデルの部品数 {m.parts.length}</p></Link>)}</div></HardwarePage>;
}
