import { getBoardRender } from "@/lib/renders";
import { hasImage } from "@/lib/image-sources";
import { ProductTile } from "../ProductTile";
import ui from "../ui.module.css";

export function ModelTile({ deviceId, name }: { deviceId: string; name: string }) {
  const render = getBoardRender(deviceId);
  const image = render?.poster ?? render?.hero;
  if (!image) return <ProductTile deviceId={deviceId} name={name} alt="" hasPhoto={hasImage(deviceId)} />;
  return <div className={ui.modelTile}>
    <img src={image.src} width={image.width} height={image.height} alt="" loading="lazy" decoding="async" />
  </div>;
}
