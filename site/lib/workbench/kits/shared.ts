import type { BomLine, Kit, PrintedPart, Step, Vec3, Wire } from "../types";

/** Insulation colours, the same in every kit so a colour always means the same thing. */
export const COLOR = {
  red: "#e5392f", black: "#2a2e2b", orange: "#ff8a1f", yellow: "#f4c81e", green: "#2fb457", blue: "#2f7df0",
  purple: "#9a5cf0", white: "#e9ece6", grey: "#98a29a", brown: "#8a5a34", pink: "#f0649b", teal: "#1fb8ad",
} as const;
export const GROUND_GLOW = "#dfe8e0";

interface Data {
  slug: string;
  facts: Record<string, string>;
  limits: string[];
  print_notes: string[];
  steps: { title: string; text: string; check?: string }[];
  printed: { id: string; name: string; area_mm2: number; volume_mm3: number; bed_mm: number[]; supports: string; axis: number[] }[];
  bom: (Omit<BomLine, "codes"> & { codes: string[] })[];
}

const vec = (v: number[]): Vec3 => [v[0], v[1], v[2]];

export function printedParts(parts: Data["printed"]): PrintedPart[] {
  return parts.map((part) => ({
    id: part.id, name: part.name, areaMm2: part.area_mm2, volumeMm3: part.volume_mm3, bedMm: vec(part.bed_mm), supports: part.supports, axis: vec(part.axis),
  }));
}

const FOUNDRY = "https://conjureanything.com/foundry";

/** The half of a Conjure Anything Foundry kit that comes from its published data file. */
export function foundryKit(data: Data) {
  const file = `${FOUNDRY}/${data.slug}/${data.slug}`;
  const files: Kit["files"] = [
    { kind: "STL", label: "Print files", url: `${file}-stl.zip` },
    { kind: "STEP", label: "Editable CAD", url: `${file}-step.zip` },
    { kind: "PDF", label: "Build guide", url: `${file}-build-guide.pdf` },
  ];
  return {
    slug: data.slug,
    facts: data.facts,
    limits: data.limits,
    printNotes: data.print_notes,
    steps: data.steps.map((step): Step => ({ title: step.title, text: step.text, check: step.check })),
    printed: printedParts(data.printed),
    skinMm: 1.2,
    bom: data.bom,
    files,
    guide: { label: "Kit page at Conjure Anything", href: `${FOUNDRY}/${data.slug}` },
    source: "Geometry: Conjure Anything Foundry. Bought parts are simplified to their real outside dimensions.",
  };
}

export const numbered = (wires: Omit<Wire, "order">[]): Wire[] => wires.map((wire, i) => ({ ...wire, order: i + 1 }));
export const spread = (n: number, count: number, pitch: number) => (n - (count - 1) / 2) * pitch;
