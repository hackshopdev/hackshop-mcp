import type { BoardModel } from "@/lib/models/types";
import styles from "./exploded.module.css";
import { KIND_LABELS, MODEL_NOTE, formatOuter } from "./labels";

/**
 * Shown when WebGL is not available: the board photo (or, when given, its
 * studio render) and the parts list.
 */
export function ModelFallback({
  model,
  reason,
  image,
}: {
  model: BoardModel;
  reason?: string;
  image?: { src: string; width: number; height: number; alt: string };
}) {
  return (
    <div className={styles.fallback} data-testid="model-fallback">
      <div>
        {image ? (
          <div className={styles.fallbackPhoto} style={{ background: "#141518" }}>
            <img
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              loading="lazy"
              decoding="async"
              style={{ padding: 0, objectFit: "cover" }}
            />
          </div>
        ) : (
          <div className={styles.fallbackPhoto}>
            <img
              src={`/api/img?slug=${encodeURIComponent(model.deviceId)}`}
              alt={`${model.name} photo`}
              width={640}
              height={480}
              loading="lazy"
              decoding="async"
            />
          </div>
        )}
        <p className={styles.note}>
          The 3D view needs WebGL, which is not available in this browser{reason ? ` (${reason})` : ""}. Outer size:{" "}
          {formatOuter(model)}. {MODEL_NOTE}
        </p>
      </div>
      <ul className={styles.fallbackList}>
        {model.parts.map((part) => (
          <li key={part.id}>
            <strong>
              {part.name} <span>· {KIND_LABELS[part.kind]}</span>
            </strong>
            <span>{part.lesson}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
