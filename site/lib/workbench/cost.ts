import type { BomLine, Kit, PrintedPart } from "./types";

/** PLA, grams per cubic millimetre. */
const PLA = 1.24e-3;
const LAYER_MM = 0.2;

export interface Printer {
  id: string;
  name: string;
  /** Average plastic laid down over a whole print, mm³ per second, with travel and slow walls included. */
  flow: number;
  /** Time lost at every layer change, seconds. */
  layerSeconds: number;
}

export const PRINTERS: readonly Printer[] = [
  { id: "fast", name: "Fast enclosed printer", flow: 9, layerSeconds: 4 },
  { id: "standard", name: "Standard bed-slinger", flow: 4.5, layerSeconds: 8 },
];

/** Millimetres cubed of plastic: a solid skin plus sparse infill, never more than the part itself. */
function plastic(part: PrintedPart, infill: number, skinMm: number): number {
  const skin = Math.min(part.volumeMm3, part.areaMm2 * skinMm);
  return skin + (infill / 100) * (part.volumeMm3 - skin);
}

export function partGrams(part: PrintedPart, infill: number, skinMm: number): number {
  return plastic(part, infill, skinMm) * PLA;
}

export function printEstimate(kit: Pick<Kit, "printed" | "skinMm">, infill: number, printer: Printer) {
  const parts = kit.printed.map((part) => {
    const volume = plastic(part, infill, kit.skinMm);
    const minutes = (volume / printer.flow + (part.bedMm[2] / LAYER_MM) * printer.layerSeconds) / 60;
    return { id: part.id, name: part.name, grams: volume * PLA, minutes };
  });
  return {
    parts,
    grams: parts.reduce((sum, part) => sum + part.grams, 0),
    minutes: parts.reduce((sum, part) => sum + part.minutes, 0),
  };
}

export interface CostLine extends BomLine {
  owned: boolean;
  /** Price of the pack you have to buy, or null when it isn't published. */
  checkout: number | null;
  /** Share of the pack this build uses, or null when it isn't published. */
  used: number | null;
}

export function bomLines(kit: Pick<Kit, "bom">, owned: ReadonlySet<string>): CostLine[] {
  return kit.bom.map((line) => {
    const packs = Math.ceil(line.need / line.pack);
    return {
      ...line,
      owned: owned.has(line.sku),
      checkout: line.price === null ? null : line.price * packs,
      used: line.price === null ? null : (line.price * line.need) / line.pack,
    };
  });
}

export interface CostOptions {
  /** SKUs you already have, plus "filament". */
  owned: ReadonlySet<string>;
  infill: number;
  perKg: number;
  printer: Printer;
}

export function buildCost(kit: Kit, { owned, infill, perKg, printer }: CostOptions) {
  const print = printEstimate(kit, infill, printer);
  const lines = bomLines(kit, owned);
  const filament = {
    owned: owned.has("filament"),
    used: (print.grams / 1000) * perKg,
    checkout: Math.ceil(print.grams / 1000) * perKg,
  };
  const total = (key: "checkout" | "used") =>
    lines.reduce((sum, line) => sum + (line.owned ? 0 : line[key] ?? 0), filament.owned ? 0 : filament[key]);
  return {
    print, lines, filament,
    checkout: total("checkout"),
    used: total("used"),
    unpriced: lines.filter((line) => !line.owned && line.price === null).length,
  };
}

export function formatMinutes(minutes: number): string {
  const rounded = Math.round(minutes / 5) * 5;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return hours ? `${hours} h${rest ? ` ${rest} min` : ""}` : `${rest} min`;
}

export const usd = (value: number) => `$${value.toFixed(2)}`;
