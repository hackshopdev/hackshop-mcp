import { ProductTile } from "../ProductTile";
import ui from "../ui.module.css";

export function GalleryDeviceCover({ deviceId, name, ja = false }: { deviceId: string; name: string; ja?: boolean }) {
  return <a className={ui.galleryCover} href={(ja ? "/ja" : "") + "/gallery#view=" + deviceId}>
    <ProductTile deviceId={deviceId} name={name} alt="" sizes="96px" />
    <span>{ja ? "ギャラリーで外観を見る" : "Inspect the hardware in the gallery"} ↗</span>
  </a>;
}
