"use client";

import { useState } from "react";
import { imageSrc, imageSrcSet } from "@/lib/image-resize";
import ui from "./ui.module.css";

// Widths offered to the browser. Tiles render at ~280-450 CSS px, so 480 covers
// 1x screens and 960 covers 2x without fetching the vendor's original.
const TILE_WIDTHS = [320, 480, 640, 960] as const;
const DEFAULT_SIZES = "(max-width: 640px) 92vw, 480px";

export function ProductTile({
  deviceId,
  name,
  priority = false,
  hasPhoto = true,
  className,
  alt,
  sizes = DEFAULT_SIZES,
}: {
  deviceId: string;
  name: string;
  /** Above-the-fold / LCP tile: load eagerly at high fetch priority. */
  priority?: boolean;
  hasPhoto?: boolean;
  className?: string;
  /** Defaults to "<name> board". */
  alt?: string;
  /** `sizes` attribute for the srcset; defaults to a ~480px tile. */
  sizes?: string;
}) {
  const [failed, setFailed] = useState(!hasPhoto);
  return (
    <div className={`${ui.tile} ${className ?? ""}`}>
      {failed ? (
        <span className={ui.tilePlaceholder}>{name}</span>
      ) : (
        <img
          src={imageSrc(deviceId, 640)}
          srcSet={imageSrcSet(deviceId, TILE_WIDTHS)}
          sizes={sizes}
          alt={alt ?? `${name} board`}
          width={640}
          height={480}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
