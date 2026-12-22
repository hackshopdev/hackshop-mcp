// Layered left-to-right layout for a kit's connections diagram. Pure and
// deterministic: the same kit always gives the same boxes and lines, so the
// SVG is drawn on the server with no client script.

import type { KitConnection, KitPart } from "./types";

export const DIAGRAM = {
  nodeWidth: 228,
  nodeHeight: 64,
  layerGap: 140,
  rowGap: 30,
  padding: 28,
  labelMaxChars: 19,
  viaMaxChars: 18,
} as const;

export type DiagramIcon =
  | "board" | "computer" | "display" | "sensor" | "camera" | "light" | "speaker" | "microphone" | "button"
  | "motor" | "battery" | "power" | "cable" | "network" | "cloud" | "phone" | "part";

/** First match wins, so specific things come before the general ones. */
const ICON_RULES: ReadonlyArray<[RegExp, DiagramIcon]> = [
  [/\b(wi-?fi|bluetooth|ble|router|network|zigbee|thread)\b/, "network"],
  [/\b(cloud|api|internet|server|muse|weather)\b/, "cloud"],
  [/\b(phone|iphone|android|tablet|ipad)\b/, "phone"],
  [/\b(camera|webcam)\b/, "camera"],
  [/\b(mic|mics|microphone)\b/, "microphone"],
  [/\b(speaker|buzzer|amplifier|amp|dac)\b/, "speaker"],
  [/\b(sensor|probe|imu|thermometer|moisture|pir|radar)\b/, "sensor"],
  [/\b(leds?|lamp|light|neopixel|bulb)\b/, "light"],
  [/\b(servo|motor|pump|relay|actuator)\b/, "motor"],
  [/\b(battery|lipo|cell)\b/, "battery"],
  [/\b(power|charger|adapter|psu|supply|outlet)\b/, "power"],
  [/\b(cable|wire|wires|lead)\b/, "cable"],
  [/\b(display|screen|lcd|oled|amoled|e-?paper|e-?ink|monitor|panel)\b/, "display"],
  [/\b(button|knob|encoder|switch|keypad|dial)\b/, "button"],
  [/\b(laptop|computer|mac|pc)\b/, "computer"],
  [/\b(board|esp32\S*|esp8266|xiao|arduino|raspberry|pi|pico|devkit|mcu|m5\S*|controller)\b/, "board"],
];

function iconFor(id: string, name: string): DiagramIcon {
  // The id is the author's own short word for the part, so it decides first.
  for (const text of [id, name]) {
    const words = text.toLowerCase().replace(/[_-]+/g, " ");
    for (const [pattern, icon] of ICON_RULES) if (pattern.test(words) || pattern.test(text.toLowerCase())) return icon;
  }
  return "part";
}

export interface DiagramNode {
  id: string;
  /** One or two lines of label text. */
  lines: string[];
  /** Full label for the <title> tooltip. */
  label: string;
  /** Which drawing stands for it. */
  icon: DiagramIcon;
  /** False for things outside the kit (wifi, cloud, phone). */
  isPart: boolean;
  layer: number;
  row: number;
  x: number;
  y: number;
}

export interface DiagramEdge {
  from: string;
  to: string;
  via: string | null;
  /** SVG path data. */
  path: string;
  labelX: number;
  labelY: number;
  /** True when the edge runs backwards or within a layer (drawn as a loop). */
  loop: boolean;
}

export interface DiagramLayout {
  width: number;
  height: number;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

function wrapLabel(label: string, max: number): string[] {
  const words = label.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= max) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    if (lines.length === 2) break;
  }
  if (lines.length < 2 && current) lines.push(current);
  const used = lines.join(" ").length;
  const out = lines.slice(0, 2).map((line) => (line.length > max ? `${line.slice(0, max - 1)}…` : line));
  if (used < label.trim().length && out.length > 0) {
    const last = out[out.length - 1]!;
    if (!last.endsWith("…")) out[out.length - 1] = `${last.length >= max ? last.slice(0, max - 1) : last}…`;
  }
  return out.length > 0 ? out : [label.slice(0, max)];
}

export function shorten(text: string, max: number): string {
  const clean = text.trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** Short display name for a part: drop the spec after the first comma. */
function partLabel(part: KitPart): string {
  return part.name.split(/,|\s\(|\s-\s/)[0]!.trim() || part.name;
}

export function layoutDiagram(parts: ReadonlyArray<KitPart>, connections: ReadonlyArray<KitConnection>): DiagramLayout | null {
  if (connections.length === 0) return null;
  const partById = new Map(parts.map((part) => [part.id, part]));

  // Nodes in order of first appearance, so ties always break the same way.
  const order: string[] = [];
  const seen = new Set<string>();
  for (const connection of connections) {
    for (const id of [connection.from, connection.to]) {
      if (!seen.has(id)) {
        seen.add(id);
        order.push(id);
      }
    }
  }
  const index = new Map(order.map((id, position) => [id, position]));
  const outgoing = new Map<string, string[]>(order.map((id) => [id, []]));
  for (const connection of connections) outgoing.get(connection.from)!.push(connection.to);

  // Drop back edges (found by DFS in appearance order) so the rest is a DAG.
  const state = new Map<string, 0 | 1 | 2>();
  const back = new Set<string>();
  const visit = (id: string) => {
    state.set(id, 1);
    for (const next of outgoing.get(id)!) {
      const mark = state.get(next) ?? 0;
      if (mark === 1) back.add(`${id}\u0000${next}`);
      else if (mark === 0) visit(next);
    }
    state.set(id, 2);
  };
  for (const id of order) if ((state.get(id) ?? 0) === 0) visit(id);

  // Longest path from the sources gives each node its column.
  const layer = new Map<string, number>(order.map((id) => [id, 0]));
  for (let pass = 0; pass < order.length; pass += 1) {
    let changed = false;
    for (const connection of connections) {
      if (back.has(`${connection.from}\u0000${connection.to}`) || connection.from === connection.to) continue;
      const want = layer.get(connection.from)! + 1;
      if (want > layer.get(connection.to)!) {
        layer.set(connection.to, want);
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Rows: appearance order, then one barycenter pass against the previous column.
  const layerCount = Math.max(...layer.values()) + 1;
  const columns: string[][] = Array.from({ length: layerCount }, () => []);
  for (const id of order) columns[layer.get(id)!]!.push(id);
  const rowOf = new Map<string, number>();
  columns[0]!.forEach((id, row) => rowOf.set(id, row));
  for (let column = 1; column < layerCount; column += 1) {
    const score = (id: string) => {
      const parents = connections
        .filter((connection) => connection.to === id && rowOf.has(connection.from) && layer.get(connection.from)! < column)
        .map((connection) => rowOf.get(connection.from)!);
      return parents.length > 0 ? parents.reduce((sum, row) => sum + row, 0) / parents.length : Number.POSITIVE_INFINITY;
    };
    columns[column]!.sort((a, b) => score(a) - score(b) || index.get(a)! - index.get(b)!);
    columns[column]!.forEach((id, row) => rowOf.set(id, row));
  }

  const { nodeWidth, nodeHeight, layerGap, rowGap, padding } = DIAGRAM;
  const tallest = Math.max(...columns.map((column) => column.length));
  const innerHeight = tallest * nodeHeight + (tallest - 1) * rowGap;
  const loopRoom = 36;
  const nodes: DiagramNode[] = [];
  const nodeById = new Map<string, DiagramNode>();
  columns.forEach((column, layerIndex) => {
    const columnHeight = column.length * nodeHeight + (column.length - 1) * rowGap;
    const top = padding + (innerHeight - columnHeight) / 2;
    column.forEach((id, row) => {
      const part = partById.get(id);
      const label = part ? partLabel(part) : id;
      const node: DiagramNode = {
        id,
        label: part ? part.name : id,
        lines: wrapLabel(label, DIAGRAM.labelMaxChars),
        icon: iconFor(id, part?.name ?? ""),
        isPart: Boolean(part),
        layer: layerIndex,
        row,
        x: padding + layerIndex * (nodeWidth + layerGap),
        y: top + row * (nodeHeight + rowGap),
      };
      nodes.push(node);
      nodeById.set(id, node);
    });
  });

  const height = padding * 2 + innerHeight + loopRoom;
  const bottom = padding + innerHeight;
  const edges: DiagramEdge[] = connections.map((connection, edgeIndex) => {
    const a = nodeById.get(connection.from)!;
    const b = nodeById.get(connection.to)!;
    const via = connection.via?.trim() ? connection.via.trim() : null;
    if (b.layer > a.layer) {
      const x1 = a.x + nodeWidth;
      const y1 = a.y + nodeHeight / 2;
      const x2 = b.x;
      const y2 = b.y + nodeHeight / 2;
      const bend = Math.max(40, (x2 - x1) / 2);
      // Label sits in the gap right after the source column, where nothing else is drawn.
      const labelX = x1 + Math.min(layerGap, x2 - x1) / 2;
      const t = (labelX - x1) / (x2 - x1);
      return {
        from: connection.from,
        to: connection.to,
        via,
        path: `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`,
        labelX,
        labelY: y1 + (y2 - y1) * (3 * t * t - 2 * t * t * t),
        loop: false,
      };
    }
    // Same column or backwards: loop under the boxes.
    const x1 = a.x + nodeWidth / 2;
    const x2 = b.x + nodeWidth / 2;
    const y1 = a.y + nodeHeight;
    const y2 = b.y + nodeHeight;
    const dip = bottom + 14 + (edgeIndex % 2) * 10;
    return {
      from: connection.from,
      to: connection.to,
      via,
      path: `M${x1},${y1} C${x1},${dip} ${x2},${dip} ${x2},${y2}`,
      labelX: (x1 + x2) / 2 + (x1 === x2 ? nodeWidth / 2 : 0),
      labelY: Math.min(height - 8, dip),
      loop: true,
    };
  });

  return {
    width: padding * 2 + layerCount * nodeWidth + (layerCount - 1) * layerGap,
    height,
    nodes,
    edges,
  };
}
