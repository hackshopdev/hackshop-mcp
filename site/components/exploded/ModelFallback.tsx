import type { BoardModel } from "@/lib/models/types";
import styles from "./exploded.module.css";
import { BoardDrawingButton } from "./BoardDrawingButton";
import { modelPartName } from "./part-names";
import { JA_KIND_LABELS, JA_MODEL_NOTE, KIND_LABELS, MODEL_NOTE, formatOuter } from "./labels";

/**
 * Shown when WebGL is not available: the board photo (or, when given, its
 * studio render) and the parts list.
 */
export function ModelFallback({
  model,
  reason,
  ja = false,
  allowDrawing = true,
  image,
}: {
  model: BoardModel;
  ja?: boolean;
  allowDrawing?: boolean;
  reason?: string;
  image?: { src: string; width: number; height: number; alt: string };
}) {
  return (
    <div className={styles.fallback} data-testid="model-fallback" lang={ja ? "ja" : undefined}>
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
              alt={ja ? `${model.name} の写真` : `${model.name} photo`}
              width={640}
              height={480}
              loading="lazy"
              decoding="async"
            />
          </div>
        )}
        <p className={styles.note}>
          {ja ? `このブラウザーでは WebGL を利用できないため、画像と部品一覧を表示しています。外形寸法：${formatOuter(model, true)}。${JA_MODEL_NOTE}` : <>The 3D view needs WebGL, which is not available in this browser{reason ? ` (${reason})` : ""}. Outer size:{" "}
          {formatOuter(model)}. {MODEL_NOTE}</>}
        </p>
        {allowDrawing && <BoardDrawingButton model={model} ja={ja} />}
      </div>
      <ul className={styles.fallbackList}>
        {model.parts.map((part) => (
          <li key={part.id}>
            <strong>
              {modelPartName(part.name, ja)} <span>· {(ja ? JA_KIND_LABELS : KIND_LABELS)[part.kind]}</span>
            </strong>
            <span lang={ja && !part.lessonJa ? "en" : undefined}>{ja && part.lessonJa ? part.lessonJa : part.lesson}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
