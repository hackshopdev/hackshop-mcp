import { getBoardRender } from "@/lib/renders";
import { hasImage } from "@/lib/image-sources";
import { ProductTile } from "../ProductTile";
import ui from "../ui.module.css";
import { EagerImage } from "@/components/renders/EagerImage";

export function ModelTile({ deviceId, name, priority = false }: { deviceId: string; name: string; priority?: boolean }) {
  const render = getBoardRender(deviceId);
  const image = render?.poster ?? render?.hero;
  if (!image) return <ProductTile priority={priority} deviceId={deviceId} name={name} alt="" hasPhoto={hasImage(deviceId)} />;
  return <div className={ui.modelTile}>
    <EagerImage src={image.src} width={image.width} height={image.height} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />
  </div>;
}
