import { getBoardRender } from "@/lib/renders";
import { hasImage } from "@/lib/image-sources";
import { ProductTile } from "../ProductTile";
import ui from "../ui.module.css";
import { EagerImage } from "@/components/renders/EagerImage";

export function ModelTile({ deviceId, name, priority = false, illustration }: { deviceId: string; name: string; priority?: boolean; illustration?: string }) {
  if (illustration) return <div className={ui.modelTile}>
    <EagerImage src={illustration} width={640} height={480} alt="" loading={priority ? "eager" : "lazy"} decoding="async" />
  </div>;
  const render = getBoardRender(deviceId);
  const image = render?.poster ?? render?.hero;
  if (!image) return <ProductTile priority={priority} deviceId={deviceId} name={name} alt="" hasPhoto={hasImage(deviceId)} />;
  return <div className={ui.modelTile}>
    <EagerImage src={image.src} width={image.width} height={image.height} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />
  </div>;
}
