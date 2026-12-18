import { DIAGRAM, layoutDiagram, shorten } from "@/lib/kits/diagram";
import type { KitConnection, KitPart } from "@/lib/kits/types";
import styles from "./kits.module.css";

// Server-rendered SVG of a kit's connections: boxes are parts (dashed for
// things outside the kit, like wifi), lines are connections labelled with
// how they connect. No client script.

export function KitDiagram({
  parts,
  connections,
  title,
}: {
  parts: ReadonlyArray<KitPart>;
  connections: ReadonlyArray<KitConnection>;
  title: string;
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
        <title id={labelId}>{`How the parts of ${title} connect`}</title>
        <defs>
          <marker id="kit-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#8f9a8f" />
          </marker>
        </defs>
        <g data-kit-edges="">
          {layout.edges.map((edge, index) => (
            <path
              key={`edge-${index}`}
              d={edge.path}
              fill="none"
              stroke="#8f9a8f"
              strokeWidth={1.6}
              markerEnd="url(#kit-arrow)"
              data-kit-edge={`${edge.from}->${edge.to}`}
            >
              <title>{`${edge.from} to ${edge.to}${edge.via ? ` via ${edge.via}` : ""}`}</title>
            </path>
          ))}
        </g>
        <g data-kit-nodes="">
          {layout.nodes.map((node) => {
            const firstY = node.y + nodeHeight / 2 - ((node.lines.length - 1) * lineHeight) / 2;
            return (
              <g key={node.id} data-kit-node={node.id}>
                <title>{node.label}</title>
                <rect
                  x={node.x}
                  y={node.y}
                  width={nodeWidth}
                  height={nodeHeight}
                  rx={10}
                  fill={node.isPart ? "#20271f" : "#0f120f"}
                  stroke={node.isPart ? "#ff7a00" : "#6f7a6f"}
                  strokeWidth={node.isPart ? 1.4 : 1.2}
                  strokeDasharray={node.isPart ? undefined : "5 4"}
                />
                {node.lines.map((line, index) => (
                  <text
                    key={index}
                    x={node.x + nodeWidth / 2}
                    y={firstY + index * lineHeight}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={13.5}
                    fontWeight={node.isPart ? 700 : 500}
                    fill={node.isPart ? "#f4f4f2" : "#afb8af"}
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </g>
        <g data-kit-labels="">
          {layout.edges.map((edge, index) => {
            if (!edge.via) return null;
            const text = shorten(edge.via, DIAGRAM.viaMaxChars);
            const width = Math.max(28, text.length * 6.6 + 12);
            return (
              <g key={`label-${index}`}>
                <rect
                  x={edge.labelX - width / 2}
                  y={edge.labelY - 10}
                  width={width}
                  height={20}
                  rx={6}
                  fill="#0b0e0c"
                  stroke="#343d34"
                />
                <text
                  x={edge.labelX}
                  y={edge.labelY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={11.5}
                  fill="#d6d6d2"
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
