import type { ReactNode } from "react";
import { DIAGRAM, layoutDiagram, shorten, type DiagramIcon } from "@/lib/kits/diagram";
import type { KitConnection, KitPart } from "@/lib/kits/types";
import { diagramLinksJa, diagramNodesJa } from "@/lib/kits/japanese";
import styles from "./kits.module.css";

// Server-rendered SVG of a kit's connections: cards are parts (dashed for
// things outside the kit, like wifi), lines are connections labelled with
// how they connect. No client script.

/** 24 x 24 line drawings, stroked in the current colour. */
const ICONS: Record<DiagramIcon, ReactNode> = {
  board: (
    <>
      <rect x="6.5" y="4" width="11" height="16" rx="1.6" />
      <rect x="9.3" y="7" width="5.4" height="5.4" rx="0.8" />
      <path d="M4 7.5h2.5M4 12h2.5M4 16.5h2.5M17.5 7.5H20M17.5 12H20M17.5 16.5H20M10.4 20v-2.6h3.2V20" />
    </>
  ),
  computer: <><rect x="5" y="5" width="14" height="10" rx="1.4" /><path d="M2.8 18.6h18.4" /></>,
  display: <><rect x="3.5" y="5" width="17" height="12" rx="1.8" /><path d="M7 9h6M7 12.4h9M12 17v2.6M8.8 19.6h6.4" /></>,
  sensor: <><path d="M8 3.8h8v7.4H8zM9.6 11.2v9M14.4 11.2v9" /><path d="M10.6 7.5h2.8" /></>,
  camera: <><rect x="4" y="6.6" width="16" height="12" rx="2" /><circle cx="12" cy="12.6" r="3.4" /><path d="M8.6 6.6l1.2-2h4.4l1.2 2" /></>,
  light: <><path d="M8.2 11.6a3.8 3.8 0 0 1 7.6 0v3.6H8.2zM6.8 15.2h10.4M10.4 15.2v5M13.6 15.2v4" /><path d="M12 3v1.8M5.6 6l1.3 1.2M18.4 6l-1.3 1.2" /></>,
  speaker: <><rect x="6" y="3.6" width="12" height="16.8" rx="2" /><circle cx="12" cy="14" r="3.4" /><circle cx="12" cy="7.4" r="1.2" /></>,
  microphone: <><rect x="9.2" y="3.4" width="5.6" height="10.4" rx="2.8" /><path d="M6.4 11.4a5.6 5.6 0 0 0 11.2 0M12 17v3.4M9 20.4h6" /></>,
  button: <><rect x="4.5" y="9.4" width="15" height="10" rx="2" /><path d="M8.6 9.4V7.6a1.6 1.6 0 0 1 1.6-1.6h3.6a1.6 1.6 0 0 1 1.6 1.6v1.8" /></>,
  motor: <><rect x="4" y="7.4" width="11.4" height="9.2" rx="1.6" /><path d="M15.4 10.4h2.2v3.2h-2.2M17.6 12h3M7.4 7.4v9.2" /></>,
  battery: <><rect x="3.6" y="7.6" width="15" height="8.8" rx="1.8" /><path d="M20.6 10.4v3.2M7 10.6v2.8M10 10.6v2.8M13 10.6v2.8" /></>,
  power: <><path d="M8.6 3.6V8M15.4 3.6V8M6.4 8h11.2v3.4a5.6 5.6 0 0 1-11.2 0zM12 17v3.6" /></>,
  cable: <><rect x="3.4" y="4.6" width="5" height="7" rx="1.2" /><rect x="15.6" y="12.4" width="5" height="7" rx="1.2" /><path d="M5.9 11.6v3.2a3.6 3.6 0 0 0 3.6 3.6 3 3 0 0 0 3-3V9a3 3 0 0 1 3-3 2.6 2.6 0 0 1 2.6 2.6v3.8" /></>,
  network: <><path d="M3.6 9.6a12 12 0 0 1 16.8 0M6.6 12.8a7.7 7.7 0 0 1 10.8 0M9.5 16a3.5 3.5 0 0 1 5 0" /><circle cx="12" cy="18.8" r="0.7" /></>,
  cloud: <path d="M7.4 18.4a4 4 0 0 1-.5-8 5.4 5.4 0 0 1 10.4-.9 4.5 4.5 0 0 1-.5 8.9z" />,
  phone: <><rect x="7" y="3.4" width="10" height="17.2" rx="2" /><path d="M10.8 17.8h2.4" /></>,
  part: <><path d="M12 3.8l7.4 4.1v8.2L12 20.2l-7.4-4.1V7.9z" /><path d="M4.6 7.9L12 12l7.4-4.1M12 12v8.2" /></>,
};

/** First and last point of a "Mx,y C... x,y" path. */
function edgeEnds(path: string): [[number, number], [number, number]] {
  const n = path.match(/-?[\d.]+/g)!.map(Number);
  return [[n[0]!, n[1]!], [n[n.length - 2]!, n[n.length - 1]!]];
}

export function KitDiagram({
  parts,
  connections,
  title,
  ja = false,
}: {
  parts: ReadonlyArray<KitPart>;
  connections: ReadonlyArray<KitConnection>;
  title: string;
  ja?: boolean;
}) {
  const layout = layoutDiagram(parts, connections);
  if (!layout) return null;
  const { nodeWidth, nodeHeight } = DIAGRAM;
  const labelId = "kit-diagram-title";
  const lineHeight = 16;
  return (
    <figure className={styles.diagram} style={{ margin: 0 }}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        width={layout.width}
        height={layout.height}
        role="img"
        aria-labelledby={labelId}
        data-kit-diagram=""
        fontFamily="system-ui, -apple-system, Segoe UI, sans-serif"
      >
        <title id={labelId}>{ja ? `${title}の接続図` : `How the parts of ${title} connect`}</title>
        <g data-kit-edges="">
          {layout.edges.map((edge, index) => (
            <path
              key={`edge-${index}`}
              d={edge.path}
              fill="none"
              stroke="#146b78"
              strokeWidth={2.4}
              strokeLinecap="round"
              data-kit-edge={`${edge.from}->${edge.to}`}
            >
              <title>{ja
                ? `${diagramNodesJa[edge.from] ?? edge.from} → ${diagramNodesJa[edge.to] ?? edge.to}${edge.via ? `（${diagramLinksJa[edge.via] ?? edge.via}）` : ""}`
                : `${edge.from} to ${edge.to}${edge.via ? ` via ${edge.via}` : ""}`}</title>
            </path>
          ))}
        </g>
        <g data-kit-nodes="">
          {layout.nodes.map((node) => {
            const lines = ja && diagramNodesJa[node.id] ? [diagramNodesJa[node.id]] : node.lines;
            const firstY = node.y + nodeHeight / 2 - ((lines.length - 1) * lineHeight) / 2;
            const tile = 40;
            const inset = (nodeHeight - tile) / 2;
            return (
              <g key={node.id} data-kit-node={node.id}>
                <title>{ja ? diagramNodesJa[node.id] ?? node.label : node.label}</title>
                {node.isPart ? (
                  <rect x={node.x} y={node.y + 2} width={nodeWidth} height={nodeHeight} rx={14} fill="#5d7067" opacity={0.35} />
                ) : null}
                <rect
                  x={node.x}
                  y={node.y}
                  width={nodeWidth}
                  height={nodeHeight}
                  rx={14}
                  fill={node.isPart ? "#fbfcfa" : "#c9d2cc"}
                  stroke={node.isPart ? "none" : "#4a5d54"}
                  strokeWidth={1.4}
                  strokeDasharray={node.isPart ? undefined : "5 4"}
                />
                {node.isPart ? (
                  <rect x={node.x + inset} y={node.y + inset} width={tile} height={tile} rx={9} fill="#12323a" />
                ) : null}
                <g
                  transform={`translate(${node.x + inset + 7} ${node.y + inset + 7}) scale(1.0833)`}
                  fill="none"
                  stroke={node.isPart ? "#9ad7bd" : "#12323a"}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {ICONS[node.icon]}
                </g>
                {lines.map((line, index) => (
                  <text
                    key={index}
                    x={node.x + inset + tile + 12}
                    y={firstY + index * lineHeight}
                    dominantBaseline="central"
                    fontSize={13.5}
                    fontWeight={node.isPart ? 650 : 550}
                    fill={node.isPart ? "#13231d" : "#263830"}
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </g>
        <g data-kit-ends="" fill="#fbfcfa" stroke="#146b78" strokeWidth={2.2}>
          {layout.edges.map((edge, index) => {
            const [start, end] = edgeEnds(edge.path);
            return (
              <g key={`ends-${index}`}>
                <circle cx={start[0]} cy={start[1]} r={4} />
                <circle cx={end[0]} cy={end[1]} r={4} fill="#146b78" />
              </g>
            );
          })}
        </g>
        <g data-kit-labels="">
          {layout.edges.map((edge, index) => {
            if (!edge.via) return null;
            const text = shorten(ja ? diagramLinksJa[edge.via] ?? edge.via : edge.via, DIAGRAM.viaMaxChars);
            const width = Math.max(28, text.replace(/[^\x00-\x7f]/g, "xx").length * 6.5 + 20);
            return (
              <g key={`label-${index}`}>
                <rect
                  x={edge.labelX - width / 2}
                  y={edge.labelY - 12}
                  width={width}
                  height={24}
                  rx={12}
                  fill="#12323a"
                />
                <text
                  x={edge.labelX}
                  y={edge.labelY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={11.5}
                  fontWeight={600}
                  fill="#f4efe6"
                >
                  {text}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </figure>
  );
}
