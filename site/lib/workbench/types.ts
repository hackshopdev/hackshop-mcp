/** Millimetres in the model's own frame: x right, y up, z towards the viewer. */
export type Vec3 = readonly [number, number, number];

export type PinRole = "power" | "ground" | "signal" | "data" | "free";

export interface Pin {
  id: string;
  label: string;
  /** Chip-side name, such as GPIO2. */
  gpio?: string;
  volts: string;
  role: PinRole;
  at: Vec3;
  /** The part this pin moves with in the exploded view. null = on the bench, outside the model. */
  part: string | null;
  note?: string;
}

export interface Module {
  id: string;
  name: string;
  /** Chip label. */
  short: string;
  text: string;
  /** Model parts to light up when the module is selected. */
  parts: string[];
  pins: Pin[];
  /** Direction to look from when the module is selected. */
  look: Vec3;
}

export type WireSignal = "Power" | "Ground" | "Signal" | "I2C data" | "I2C clock" | "SPI" | "I2S audio" | "USB-C" | "Speaker" | "Radio";

export interface Wire {
  id: string;
  order: number;
  name: string;
  /** "module.pin" */
  from: string;
  to: string;
  signal: WireSignal;
  volts: string;
  /** Insulation colour. */
  color: string;
  /** Colour of the light when the insulation is too dark to glow. */
  glow?: string;
  /** jumper: one lead you solder. cable: a ready-made lead. track: copper already on the board. */
  kind: "jumper" | "cable" | "track";
  gauge?: string;
  lengthMm?: number;
  /** Which way current or data runs along from -> to. */
  flow: "forward" | "back" | "both";
  via: Vec3[];
  /** Assembly step in which you make this connection. */
  step: number;
  instruction: string;
  warning?: string;
  /** Component soldered into the lead. */
  inline?: { kind: "diode"; name: string; at: Vec3 };
}

export interface Callout {
  n: number;
  part: string;
  /** Where the marker points, when the middle of the part is a bad spot. */
  at?: Vec3;
  title: string;
  text: string;
}

export interface PrintedPart {
  id: string;
  name: string;
  areaMm2: number;
  volumeMm3: number;
  bedMm: Vec3;
  supports: string;
  axis: Vec3;
}

export interface BomLine {
  sku: string;
  name: string;
  use: string;
  need: number;
  pack: number;
  /** US dollars for one pack, or null when the seller doesn't publish one. */
  price: number | null;
  url: string;
  checked: string;
  codes: string[];
}

export interface Step { title: string; text: string; check?: string }

export interface KitFile { kind: "STL" | "STEP" | "PDF"; label: string; url: string }

export interface Kit {
  slug: string;
  name: string;
  short: string;
  tagline: string;
  summary: string;
  proof: string;
  facts: Record<string, string>;
  steps: Step[];
  limits: string[];
  printNotes: string[];
  printed: PrintedPart[];
  /** Solid plastic counted from each surface, in mm: walls, floors and roofs. */
  skinMm: number;
  bom: BomLine[];
  modules: Module[];
  wires: Wire[];
  wiringNote: string;
  callouts: Callout[];
  files: KitFile[];
  guide: { label: string; href: string };
  source: string;
}
