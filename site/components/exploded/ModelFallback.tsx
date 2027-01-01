import { NAMED_EXTERIORS } from "@/lib/directory-illustrations";
import type { BoardModel } from "@/lib/models/types";
import styles from "./exploded.module.css";
import { BoardDrawingButton } from "./BoardDrawingButton";
import { modelPartName } from "./part-names";
import { JA_KIND_LABELS, JA_MODEL_NOTE, KIND_LABELS, MODEL_NOTE, formatOuter } from "./labels";

/**
 * The directory assets remain available without WebGL or a remote photo.
 * Recipe pages may supply their own poster.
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
  const illustrated = NAMED_EXTERIORS.includes(model.deviceId);
  const poster = image ?? {
    src: illustrated ? `/directory-art/${model.deviceId}.svg` : `/renders/${model.deviceId}/poster.webp`,
    alt: ja ? `${model.name} の外観イラスト` : `Illustration of ${model.name}`,
    width: 640, height: 480,
  };
  return (
    <div className={styles.fallback} data-testid="model-fallback" lang={ja ? "ja" : undefined}>
      <div>
        <div className={styles.fallbackPhoto} style={illustrated && !image ? undefined : { background: "#141518" }}>
          <img
            src={poster.src}
            alt={poster.alt}
            width={poster.width}
            height={poster.height}
            loading="lazy"
            decoding="async"
            style={image ? { padding: 0, objectFit: "cover" } : undefined}
          />
        </div>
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
              {modelPartName(part, ja)} <span>· {(ja ? JA_KIND_LABELS : KIND_LABELS)[part.kind]}</span>
            </strong>
            <span lang={ja && !part.lessonJa ? "en" : undefined}>{ja && part.lessonJa ? part.lessonJa : part.lesson}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
