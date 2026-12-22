import React from "react";
import styles from "./tool-picture.module.css";

/** The picture for a /tools card. Decorative: the card's heading names the tool. */
export function ToolPicture({ slug, spaced = false }: { slug: string; spaced?: boolean }) {
  return (
    <img
      className={spaced ? `${styles.picture} ${styles.spaced}` : styles.picture}
      src={`/tools/${slug}-960.webp`}
      alt=""
      width={960}
      height={720}
      loading="lazy"
      decoding="async"
    />
  );
}

/** Says what the card pictures are. Three of them show Seeed's own board model, whose licence asks for a credit. */
export function ToolPictureNote({ lang = "en" }: { lang?: "en" | "ja" }) {
  const licence = <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>;
  return lang === "ja" ? (
    <p className={styles.note}>写真に見える画像はコンピューターで作成したイメージです。reSpeaker Lite と XIAO のモデル：Seeed Studio（{licence}）</p>
  ) : (
    <p className={styles.note}>Pictures are computer-generated concept images. reSpeaker Lite and XIAO models: Seeed Studio, {licence}.</p>
  );
}
