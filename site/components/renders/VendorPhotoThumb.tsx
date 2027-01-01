"use client";

import { useState } from "react";
import { imageSrc } from "@/lib/image-resize";
import styles from "./renders.module.css";

/** Small "Vendor photo" link pinned to a render tile; hides itself if the photo fails. */
export function VendorPhotoThumb({ deviceId, name }: { deviceId: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <a
      className={styles.vendorThumb}
      href={imageSrc(deviceId, 960)}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open the vendor photo of the ${name}`}
    >
      <img
        src={imageSrc(deviceId, 320)}
        alt={`${name} vendor photo`}
        width={320}
        height={240}
        loading="lazy"
        decoding="async"
        ref={(image) => {
          // A cached failure can finish before React attaches onError.
          if (image?.complete && !image.naturalWidth) setFailed(true);
        }}
        onError={() => setFailed(true)}
      />
      <span aria-hidden="true">Vendor photo</span>
    </a>
  );
}
