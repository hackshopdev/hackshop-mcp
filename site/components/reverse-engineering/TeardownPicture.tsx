import type { ReverseEngineeringExample } from "@/lib/core/reverse-engineering";
import { teardownPicture, teardownPictureNote } from "@/lib/teardown-picture";
import styles from "./teardown-picture.module.css";

/** The large picture at the top of a teardown page. */
export function TeardownPicture({ example, locale = "en" }: { example: ReverseEngineeringExample; locale?: "en" | "ja" }) {
  const picture = teardownPicture(example);
  if (!picture) return null;
  const ja = locale === "ja";
  return <figure className={styles.figure}>
    <img src={picture.src} srcSet={picture.srcSet} sizes="(max-width: 900px) 94vw, 440px"
      width={picture.width} height={picture.height} alt={ja ? `${example.device_name}の3Dレンダリング画像` : `3D render: ${example.device_name}`}
      fetchPriority="high" decoding="async" />
    <figcaption>{teardownPictureNote(example.id, locale)}</figcaption>
  </figure>;
}
