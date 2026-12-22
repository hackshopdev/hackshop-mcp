import { ProductTile } from "../ProductTile";
import ui from "../ui.module.css";

/** Link to a device in the gallery: a small thumbnail, or a full picture on the device's own build page. */
export function GalleryDeviceCover({ deviceId, name, ja = false, large = false }: { deviceId: string; name: string; ja?: boolean; large?: boolean }) {
  return <a className={large ? `${ui.galleryCover} ${ui.galleryCoverLarge}` : ui.galleryCover} href={(ja ? "/ja" : "") + "/gallery#view=" + deviceId}>
    <ProductTile deviceId={deviceId} name={name} priority={large} alt={large ? (ja ? `${name}の画像` : `Picture of the ${name}`) : ""}
      sizes={large ? "(max-width: 640px) 92vw, 460px" : "96px"} />
    <span>{ja ? "ギャラリーで外観を見る" : "Inspect the hardware in the gallery"} ↗</span>
  </a>;
}
