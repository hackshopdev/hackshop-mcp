import ui from "@/components/ui.module.css";
import type { BoardRender } from "@/lib/renders";
import { renderCredit } from "@/lib/render-credits";
import styles from "./renders.module.css";
import { VendorPhotoThumb } from "./VendorPhotoThumb";
import { EagerImage } from "@/components/renders/EagerImage";

/**
 * Board page hero with the studio render (the LCP image), keeping the vendor
 * photo one tap away in the corner. Same 4:3 tile box as ProductTile, so the
 * layout does not move. Server component.
 */
export function RenderHero({
  render,
  deviceId,
  name,
  alt,
  hasVendorPhoto,
  className,
}: {
  render: BoardRender;
  deviceId: string;
  name: string;
  alt: string;
  hasVendorPhoto: boolean;
  className?: string;
}) {
  // Hero only (no srcset with the poster): the poster may be framed differently.
  const { hero } = render;
  const credit = renderCredit(deviceId);
  return (
    <div className={`${ui.tile} ${styles.renderTile} ${className ?? ""}`} data-testid="board-render-hero">
      <EagerImage
        className={styles.renderImg}
        src={hero.src}
        alt={alt}
        width={hero.width}
        height={hero.height}
        loading="eager"
        fetchPriority="high"
        decoding="async"
      />
      {credit ? <a className={styles.credit} href={credit.href} rel="license noopener">{credit.text.en}</a> : null}
      {hasVendorPhoto ? <VendorPhotoThumb key={deviceId} deviceId={deviceId} name={name} /> : null}
    </div>
  );
}
