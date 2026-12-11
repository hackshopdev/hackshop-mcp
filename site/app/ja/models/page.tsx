import { ProductTile } from "@/components/ProductTile";
import { hasImage } from "@/lib/image-sources";
import Link from "next/link";
import { HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { BOARD_MODELS } from "@/lib/models/boards";
import { japaneseMetadata } from "@/lib/japanese/metadata";

const title = "ボードを 3D で見る";
const intro = "機種を選ぶと、モデルを回転させて部品の配置を確認できます。外形寸法の出典と推定値は機種別ページに掲載しています。";
export const metadata = japaneseMetadata("/models", title, intro);
export default function Page() {
  return <HardwarePage title={title} intro={intro}><div className={styles.grid}>{BOARD_MODELS.map(m =>
    <Link key={m.deviceId} className={styles.card} href={`/ja/models/${m.deviceId}`}><ProductTile deviceId={m.deviceId} name={m.name} alt="" hasPhoto={hasImage(m.deviceId)} /><h2>{m.name}</h2><p>モデルの部品数 {m.parts.length}</p></Link>)}</div></HardwarePage>;
}
