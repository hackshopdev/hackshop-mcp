import React from "react";
import styles from "./tool-picture.module.css";

/** The picture for a /tools card. Decorative: the card's heading names the tool. */
export function ToolPicture({ slug }: { slug: string }) {
  return (
    <img
      className={styles.picture}
      src={`/tools/${slug}-960.webp`}
      alt=""
      width={960}
      height={720}
      loading="lazy"
      decoding="async"
    />
  );
}
