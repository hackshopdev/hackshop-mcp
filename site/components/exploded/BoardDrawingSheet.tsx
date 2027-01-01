import { useId, useMemo, type Ref } from "react";
import { drawingParts, projectDrawing, type DrawingPose } from "@/lib/models/drawing";
import type { BoardModel } from "@/lib/models/types";
import { formatOuter } from "./labels";
import { modelPartName } from "./part-names";

const ink = "#172d42";
const muted = "#465e75";
const blue = "#194ea5";
const rust = "#b84106";
const pad = (index: number) => String(index + 1).padStart(2, "0");

/** All colors, labels and dimensions live in the SVG itself. Neither export
 * depends on external styles, hosted fonts, images, scripts or WebGL. */
export function BoardDrawingSheet({
  model,
  pose,
  ja,
  sheetRef,
}: {
  model: BoardModel;
  pose: DrawingPose;
  ja: boolean;
  sheetRef?: Ref<SVGSVGElement>;
}) {
  const pattern = `grid-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const parts = drawingParts(model);
  const { camera, turn, spacing, selectedId } = pose;
  const { layers, pins } = useMemo(
    () => projectDrawing(model, { camera, turn, spacing, selectedId: null }),
    [model, camera, turn, spacing],
  );
  const selected = layers.find(({ part }) => part.id === selectedId);
  const step = Math.min(38, 520 / parts.length);
  const title = ja ? `${model.name} の部品構成図` : `${model.name} component drawing`;
  const note = ja
    ? "＊ 印の寸法や位置は推定です。説明用の概略図のため、製作や分解には使用しないでください。"
    : "* Estimated size or position. Illustration only. Do not use for fabrication or disassembly.";

  return (
    <svg
      ref={sheetRef}
      xmlns="http://www.w3.org/2000/svg"
      width="1080"
      height="768"
      viewBox="0 0 1080 768"
      fontFamily="Arial, Helvetica, 'Hiragino Sans', 'Noto Sans JP', sans-serif"
      fill={ink}
      lang={ja ? "ja" : "en"}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <desc>{note} hackshop.dev/{ja ? "ja/" : ""}models/{model.deviceId}</desc>
      <defs>
        <pattern id={pattern} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.84" fill="#c9d5df" />
        </pattern>
      </defs>
      <rect width="1080" height="768" fill="#fff" />
      <rect x="24" y="105" width="618" height="584" rx="12" fill="#f5f8fc" />
      <rect x="24" y="105" width="618" height="584" rx="12" fill={`url(#${pattern})`} />
      <g fontWeight="700">
        <text x="28" y="38" fontSize="14" fill={blue} letterSpacing="1.6">
          {ja ? "HACKSHOP   /   部品構成図" : "HACKSHOP   /   ASSEMBLY STUDY"}
        </text>
        <text x="27" y="78" fontSize="26">{model.name}</text>
        <text x="1051" y="38" fontSize="15" fill={muted} textAnchor="end">{formatOuter(model, ja)}</text>
        <text x="1051" y="77" fontSize="15" fill={muted} textAnchor="end" fontWeight="500">
          {ja ? `回転 ${turn}°   /   分解度 ${spacing}%` : `Rotation ${turn}°   /   Spacing ${spacing}%`}
        </text>
      </g>

      <g strokeLinecap="round" strokeLinejoin="round" fillRule="evenodd">
        {layers.map(({ part, hull, face, edges, details, holes }) => {
          const active = part.id === selectedId;
          return (
            <g key={part.id} data-part={part.id} stroke={active ? rust : ink} strokeWidth={active ? 2.3 : 1.5}
              fillRule={part.shape === "tube" ? "nonzero" : undefined}>
              <title>{modelPartName(part, ja)}</title>
              <path d={hull + holes} fill={active ? "#ffad75" : "#c8d8e7"} />
              <path d={face + holes} fill={active ? "#ffe4cf" : part.kind === "pcb" ? "#dce9fa" : "#fff"} />
              {edges && <path d={edges} strokeWidth="1" />}
              {details && <path d={details} fill="none" strokeWidth="1.1" />}
            </g>
          );
        })}
        {!selected && layers.filter((layer) => layer.hidden).map(({ part, hull }) => (
          <path key={part.id} d={hull} stroke={muted} strokeDasharray="4 3" fill="none" pointerEvents="none" />
        ))}
        {selected && (
          <path d={selected.hull} stroke={rust} strokeWidth="2" strokeDasharray="5 4" fill="none" pointerEvents="none" />
        )}
      </g>

      {/* Draw the active leader last, so even occluded parts can be located. */}
      {pins.slice().sort((a, b) => Number(a.part.id === selectedId) - Number(b.part.id === selectedId))
        .map(({ part, center, index, x, y, line, hidden }) => {
          const active = part.id === selectedId;
          const color = active ? rust : blue;
          return (
            <g
              key={part.id} data-part={part.id}
              opacity={!selected || active ? 1 : 0.45}
              strokeLinejoin="round"
            >
              <g pointerEvents="none">
                <path d={line} stroke="white" fill="none" strokeWidth={active ? 5 : 3.5} />
                <path d={line} stroke={color} fill="none" strokeWidth={active ? 2.6 : 1.4} strokeDasharray={hidden ? "5 4" : undefined} />
                <circle cx={center[0]} cy={center[1]} r={active ? 5 : 3} fill={color} stroke="white" strokeWidth="1.4" />
              </g>
              <circle cx={x} cy={y} r="20" fill={active ? rust : "#fff"} stroke={color} strokeWidth="1.65" />
              <text x={x} y={y + 6.5} fontSize="18" fontWeight="700" textAnchor="middle" fill={active ? "#fff" : color}>
                {pad(index)}
              </text>
            </g>
          );
        })}
      <text x="675" y="128" fontSize="14" fontWeight="700" fill={blue} letterSpacing="1.4">
        {ja ? `部品一覧   /   ${parts.length}` : `PART INDEX   /   ${parts.length}`}
      </text>
      {parts.map((part, i) => {
        const y = 162 + i * step;
        const active = part.id === selectedId;
        const name = modelPartName(part, ja) + (part.approx ? (ja ? " ＊" : " *") : "");
        const length = Array.from(name).reduce((n, char) => n + (char.charCodeAt(0) > 127 ? 1 : 0.55), 0);
        return (
          <g data-part={part.id} key={part.id}>
            <rect x="663" y={y - step * 0.5 - 5} width="391" height={step - 1} rx="5"
              fill={active ? "#fff0e3" : i % 2 ? "#f5f8fc" : "#fff"} />
            <text x="675" y={y} fontSize="14" fontWeight="700" fill={active ? rust : blue}>{pad(i)}</text>
            <text x="712" y={y} fontSize={Math.min(16, 330 / length)} fontWeight={active ? "700" : "500"} fill={active ? rust : ink}>
              {name}
            </text>
          </g>
        );
      })}
      <path d="M26 709H1052" stroke="#b6c6d6" />
      <text x="28" y="740" fontSize="14" fill={muted}>{note}</text>
      {layers.some((layer) => layer.hidden) && (
        <text x="906" y="740" fontSize="14" textAnchor="end" fill={muted}>
          {ja ? "破線は隠れた部品" : "Dashed lines mark hidden parts."}
        </text>
      )}
      <text x="1051" y="740" fontSize="17" fontWeight="700" textAnchor="end">hackshop.dev</text>
    </svg>
  );
}
