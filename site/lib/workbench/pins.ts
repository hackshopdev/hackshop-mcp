import type { Kit, Module, Pin, Vec3, Wire } from "./types";

const LEFT = ["D0", "D1", "D2", "D3", "D4", "D5", "D6"] as const;
const RIGHT = ["5V", "GND", "3V3", "D10", "D9", "D8", "D7"] as const;
export type XiaoPad = (typeof LEFT)[number] | (typeof RIGHT)[number];

/**
 * Pad centres of a Seeed XIAO. `usb` points at the USB-C socket and `face` out of
 * the component side: with USB up and the parts facing you, D0 is top left and
 * 5V top right.
 */
export function xiaoPads(centre: Vec3, usb: Vec3, face: Vec3, halfWidth = 7.62): Record<XiaoPad, Vec3> {
  const right = [
    usb[1] * face[2] - usb[2] * face[1],
    usb[2] * face[0] - usb[0] * face[2],
    usb[0] * face[1] - usb[1] * face[0],
  ];
  const place = (side: number, row: number): Vec3 => {
    const at = [0, 1, 2].map((k) => {
      const value = centre[k] + side * halfWidth * right[k] + (7.62 - 2.54 * row) * usb[k];
      return Math.round(value * 1000) / 1000 + 0;
    });
    return [at[0], at[1], at[2]];
  };
  const pads = {} as Record<XiaoPad, Vec3>;
  LEFT.forEach((name, row) => { pads[name] = place(-1, row); });
  RIGHT.forEach((name, row) => { pads[name] = place(1, row); });
  return pads;
}

/** Chip-side names. From Seeed's pinout pages for each board. */
const GPIO: Record<"S3" | "C3", Partial<Record<XiaoPad, string>>> = {
  S3: { D0: "GPIO1", D1: "GPIO2", D2: "GPIO3", D3: "GPIO4", D4: "GPIO5", D5: "GPIO6", D6: "GPIO43", D7: "GPIO44", D8: "GPIO7", D9: "GPIO8", D10: "GPIO9" },
  C3: { D0: "GPIO2", D1: "GPIO3", D2: "GPIO4", D3: "GPIO5", D4: "GPIO6", D5: "GPIO7", D6: "GPIO21", D7: "GPIO20", D8: "GPIO8", D9: "GPIO9", D10: "GPIO10" },
};

const SPECIAL: Partial<Record<XiaoPad, string>> = { D4: "SDA", D5: "SCL", D6: "TX", D7: "RX", D8: "SCK", D9: "MISO", D10: "MOSI" };

/** All fourteen XIAO pins, so the unused ones can be read too. `used` names what a kit puts on a pin. */
export function xiaoPins(chip: "S3" | "C3", pads: Record<XiaoPad, Vec3>, part: string, used: Partial<Record<XiaoPad, string>>): Pin[] {
  return ([...LEFT, ...RIGHT] as XiaoPad[]).map((id) => {
    const gpio = GPIO[chip][id];
    const role: Pin["role"] = id === "GND" ? "ground" : id === "5V" || id === "3V3" ? "power" : used[id] ? "signal" : "free";
    return {
      id, part, at: pads[id], role, gpio,
      label: SPECIAL[id] ? `${id} · ${SPECIAL[id]}` : id,
      volts: id === "GND" ? "0 V" : id === "5V" ? "5 V" : id === "3V3" ? "3.3 V" : "3.3 V logic",
      note: used[id] ?? (role === "free" ? "Free in this build." : undefined),
    };
  });
}

export function findPin(kit: Pick<Kit, "modules">, end: string): { module: Module; pin: Pin } {
  const dot = end.indexOf(".");
  const board = kit.modules.find((item) => item.id === end.slice(0, dot));
  const pin = board?.pins.find((item) => item.id === end.slice(dot + 1));
  if (!board || !pin) throw new Error(`No pin ${end}`);
  return { module: board, pin };
}

export function connection(kit: Pick<Kit, "modules">, wire: Wire) {
  return { from: findPin(kit, wire.from), to: findPin(kit, wire.to) };
}

export interface ScreenPin { id: string; x: number; y: number; depth: number }

/** The pin nearest the pointer. Pins within 1 px of each other count as a tie, won by the one in front. */
export function nearestPin(pins: Iterable<ScreenPin>, x: number, y: number, radius: number): string | null {
  let best: ScreenPin | null = null;
  let bestGap = radius;
  for (const pin of pins) {
    const gap = Math.hypot(pin.x - x, pin.y - y);
    if (gap > radius) continue;
    if (!best || gap < bestGap - 1 || (Math.abs(gap - bestGap) <= 1 && pin.depth < best.depth)) {
      best = pin;
      bestGap = gap;
    }
  }
  return best?.id ?? null;
}

export interface Point { x: number; y: number }

/** Picking a wire resizes its card, so rows can slide under a still pointer. Only a real move counts as hovering. */
export const hasMoved = (from: Point | null, to: Point, slack = 6) => !from || Math.hypot(to.x - from.x, to.y - from.y) > slack;
