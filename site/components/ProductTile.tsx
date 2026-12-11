"use client";

import { useState } from "react";
import { imageSrc, imageSrcSet } from "@/lib/image-resize";
import { originalTile, tileHasPhoto } from "@/lib/tile-media";
import ui from "./ui.module.css";

const TILE_WIDTHS = [320, 480, 640, 960] as const;
type Props = {
  deviceId: string;
  name: string;
  priority?: boolean;
  hasPhoto?: boolean;
  className?: string;
  alt?: string;
  sizes?: string;
};

export function ProductTile(props: Props) {
  return <TileArtwork key={props.deviceId} {...props} />;
}

function TileArtwork({ deviceId, name, priority = false, hasPhoto = true, className, alt,
  sizes = "(max-width: 640px) 92vw, 480px" }: Props) {
  const [failed, setFailed] = useState<"render" | "photo" | null>(null);
  const original = failed === null ? originalTile(deviceId) : undefined;
  const photo = hasPhoto && tileHasPhoto(deviceId) && failed !== "photo";
  return <div className={ui.tile + (className ? " " + className : "")}>
    {original || photo ? <img
      key={original ? "render" : "photo"}
      className={original ? ui.originalArtwork : undefined}
      src={original?.src ?? imageSrc(deviceId, 640)}
      srcSet={original ? original.srcSet : imageSrcSet(deviceId, TILE_WIDTHS)}
      sizes={sizes} alt={alt ?? name}
      width={original?.width ?? 640} height={original?.height ?? 480}
      loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined}
      decoding="async" onError={() => setFailed(original ? "render" : "photo")}
    /> : <span className={ui.tilePlaceholder}>{name}</span>}
  </div>;
}
