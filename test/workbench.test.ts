import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { bomLines, buildCost, partGrams, printEstimate, PRINTERS } from "../site/lib/workbench/cost";
import { groundLift, partProgress } from "../site/lib/workbench/explode";
import { KITS, kitBySlug } from "../site/lib/workbench";
import { connection, hasMoved, nearestPin, xiaoPads } from "../site/lib/workbench/pins";

const site = path.resolve(import.meta.dirname, "../site");

interface Node { id: string; part: string; kind: string; step: number; bom: string; explode: number[]; lo: number[]; hi: number[] }
function model(slug: string): Node[] {
  const file = fs.readFileSync(path.join(site, "public/workbench", slug, "kit.glb"));
  const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  return json.nodes.map((node: any) => {
    const accessor = json.accessors[json.meshes[node.mesh].primitives[0].attributes.POSITION];
    const at = (v: number[]) => v.map((x, k) => (node.translation[k] + (x / 32767) * node.scale[k]) * 1000);
    return { ...node.extras, lo: at(accessor.min), hi: at(accessor.max) };
  });
}

describe("print and parts cost", () => {
  const kippo = kitBySlug("kippo-a03")!;

  it("reproduces the CAD mass receipts at 20% infill", () => {
    const receipts: Record<string, number> = {
      P1_cup: 60.5, P2_deck: 18.7, P3_head: 70.5, P4_bezel: 8.7, P5_lid: 15.6,
    };
    for (const part of kippo.printed) expect(partGrams(part, 20, kippo.skinMm), part.id).toBeCloseTo(receipts[part.id], 0);
  });

  it("agrees with the PrusaSlicer weight of the voice assistant plinth", () => {
    const voice = kitBySlug("voice-assistant")!;
    expect(partGrams(voice.printed[0], 20, voice.skinMm)).toBeCloseTo(32.59, 0);
  });

  it("uses more plastic and time as infill rises, and never more than solid", () => {
    const at = (infill: number) => printEstimate(kippo, infill, PRINTERS[0]);
    expect(at(40).grams).toBeGreaterThan(at(10).grams);
    expect(at(40).minutes).toBeGreaterThan(at(10).minutes);
    const solid = kippo.printed.reduce((sum, part) => sum + part.volumeMm3 * 1.24e-3, 0);
    expect(at(100).grams).toBeCloseTo(solid, 3);
  });

  it("separates what you pay at checkout from what the build uses up", () => {
    const cost = buildCost(kippo, { owned: new Set(), infill: 20, perKg: 20, printer: PRINTERS[0] });
    const screws = cost.lines.find((line) => line.sku === "Pololu 1077")!;
    expect(screws.checkout).toBeCloseTo(3.31);
    expect(screws.used).toBeCloseTo((3.31 * 8) / 25);
    expect(cost.used).toBeLessThan(cost.checkout);
    expect(cost.filament.used).toBeCloseTo((cost.print.grams / 1000) * 20);
    expect(cost.filament.checkout).toBe(20);
  });

  it("drops a line you already own from both totals, but keeps it on the list", () => {
    const options = { infill: 20, perKg: 20, printer: PRINTERS[0] };
    const all = buildCost(kippo, { ...options, owned: new Set<string>() });
    const some = buildCost(kippo, { ...options, owned: new Set(["Pololu 2818", "filament"]) });
    expect(all.checkout - some.checkout).toBeCloseTo(8.4 + 20);
    expect(some.lines).toHaveLength(all.lines.length);
    expect(some.lines.find((line) => line.sku === "Pololu 2818")!.owned).toBe(true);
  });

  it("counts lines without a published price instead of pricing them at zero", () => {
    const options = { owned: new Set<string>(), infill: 20, perKg: 20, printer: PRINTERS[0] };
    const unpriced = { ...kippo, bom: kippo.bom.map((line, index) => (index === 0 ? { ...line, price: null } : line)) };
    expect(buildCost(unpriced, options).unpriced).toBe(kippo.bom.filter((line) => line.price === null).length + 1);
    expect(buildCost(unpriced, { ...options, owned: new Set(kippo.bom.map((line) => line.sku)) }).unpriced).toBe(0);
    expect(bomLines(unpriced, new Set())[0]!.checkout).toBeNull();
  });
});

describe("exploded view", () => {
  it("is closed at 0, fully open at 1, and never runs backwards", () => {
    for (let step = 1; step <= 8; step++) {
      expect(partProgress(0, step, 8)).toBe(0);
      expect(partProgress(1, step, 8)).toBe(1);
      let last = 0;
      for (let t = 0; t <= 1.0001; t += 0.05) {
        const now = partProgress(Math.min(t, 1), step, 8);
        expect(now).toBeGreaterThanOrEqual(last);
        last = now;
      }
    }
  });

  it("takes the last assembly step off first", () => {
    expect(partProgress(0.3, 8, 8)).toBeGreaterThan(partProgress(0.3, 4, 8));
    expect(partProgress(0.3, 4, 8)).toBeGreaterThanOrEqual(partProgress(0.3, 1, 8));
  });

  it("lifts the assembly so nothing sinks through the mat", () => {
    const parts = [{ bottom: 0, dy: 0 }, { bottom: -2, dy: -60 }, { bottom: 20, dy: 90 }];
    expect(groundLift(parts)).toBe(62);
    expect(groundLift([{ bottom: 4, dy: 10 }])).toBe(-14);
  });
});

describe("XIAO pads", () => {
  it("puts D0 top left and 5V top right with USB up and the parts facing you", () => {
    const pads = xiaoPads([0, 0, 0], [0, 1, 0], [0, 0, 1]);
    expect(pads.D0).toEqual([-7.62, 7.62, 0]);
    expect(pads.D6).toEqual([-7.62, -7.62, 0]);
    expect(pads["5V"]).toEqual([7.62, 7.62, 0]);
    expect(pads.GND).toEqual([7.62, 5.08, 0]);
    expect(pads["3V3"]).toEqual([7.62, 2.54, 0]);
    expect(pads.D10).toEqual([7.62, 0, 0]);
    expect(pads.D7).toEqual([7.62, -7.62, 0]);
  });
});

describe("pin picking", () => {
  it("returns the closest pin inside the radius, preferring the front one on a tie", () => {
    const pins = [{ id: "a", x: 10, y: 10, depth: 5 }, { id: "b", x: 14, y: 10, depth: 1 }, { id: "c", x: 90, y: 90, depth: 1 }];
    expect(nearestPin(pins, 11, 10, 12)).toBe("a");
    expect(nearestPin(pins, 50, 50, 12)).toBeNull();
    expect(nearestPin([{ id: "back", x: 5, y: 5, depth: 9 }, { id: "front", x: 5, y: 5, depth: 2 }], 5, 5, 12)).toBe("front");
  });
});

describe("hovering a wire", () => {
  it("ignores a row that slides under a pointer that hasn't moved since the press", () => {
    expect(hasMoved({ x: 200, y: 400 }, { x: 200, y: 400 })).toBe(false);
    expect(hasMoved({ x: 200, y: 400 }, { x: 203, y: 398 })).toBe(false);
    expect(hasMoved({ x: 200, y: 400 }, { x: 200, y: 412 })).toBe(true);
    expect(hasMoved(null, { x: 0, y: 0 })).toBe(true);
  });
});

describe("the five kits", () => {
  it("covers the requested builds, in order", () => {
    expect(KITS.map((kit) => kit.slug)).toEqual(["kippo-a03", "voice-assistant", "co2-pod", "macro-pad", "magsafe-dock"]);
  });

  it("links only to available local guides and never promises retired downloads", () => {
    for (const kit of KITS) {
      expect(kit.guide.href).toMatch(/^\/guides/);
      expect(kit.files.every(file => file.url.startsWith("/"))).toBe(true);
      if (kit.slug !== "voice-assistant") expect(kit.files).toEqual([]);
    }
  });

  for (const kit of KITS) describe(kit.slug, () => {
    const nodes = model(kit.slug);
    const parts = new Map<string, Node[]>();
    for (const node of nodes) parts.set(node.part, [...(parts.get(node.part) ?? []), node]);
    const pins = kit.modules.flatMap((module) => module.pins.map((pin) => ({ ...pin, module: module.id })));

    it("anchors every pin on the part it belongs to", () => {
      for (const pin of pins) {
        if (pin.part === null) continue; // off-model: the supply on the bench
        const own = parts.get(pin.part);
        expect(own, `${pin.module}.${pin.id} -> ${pin.part}`).toBeDefined();
        const gap = Math.min(...own!.map((node) => Math.hypot(...[0, 1, 2].map((k) => Math.max(node.lo[k] - pin.at[k], 0, pin.at[k] - node.hi[k])))));
        expect(gap, `${pin.module}.${pin.id} floats off ${pin.part}`).toBeLessThan(4);
      }
    });

    it("joins real pins, with a colour, a voltage and an instruction for every wire", () => {
      expect(kit.wires.length).toBeGreaterThan(0);
      for (const wire of kit.wires) {
        const { from, to } = connection(kit, wire);
        expect(from.pin.id && to.pin.id, wire.id).toBeTruthy();
        expect(wire.color, wire.id).toMatch(/^#[0-9a-f]{6}$/);
        expect(wire.volts.length, wire.id).toBeGreaterThan(1);
        expect(wire.instruction.length, wire.id).toBeGreaterThan(15);
      }
      expect(new Set(kit.wires.map((wire) => wire.id)).size).toBe(kit.wires.length);
      expect(kit.wires.map((wire) => wire.order)).toEqual(kit.wires.map((_, i) => i + 1));
    });

    it("never puts two signals on one controller pin", () => {
      const used = new Map<string, string>();
      for (const wire of kit.wires) for (const end of [wire.from, wire.to]) {
        if (!/^xiao\.D\d+$/.test(end)) continue;
        expect(used.get(end), `${end} is used twice`).toBeUndefined();
        used.set(end, wire.id);
      }
    });

    it("ties each callout and module to a part in the model", () => {
      for (const callout of kit.callouts) expect(parts.has(callout.part), callout.part).toBe(true);
      for (const module of kit.modules) for (const id of module.parts) expect(parts.has(id), `${module.id}: ${id}`).toBe(true);
      expect(kit.callouts.map((callout) => callout.n)).toEqual(kit.callouts.map((_, i) => i + 1));
      expect(kit.callouts.length).toBeLessThanOrEqual(8);
    });

    it("lists every bought part in the shop list", () => {
      const codes = new Set(kit.bom.flatMap((line) => line.codes));
      for (const node of nodes) if (node.kind === "bought") expect(codes.has(node.bom), `${node.id}: ${node.bom}`).toBe(true);
      for (const line of kit.bom) expect(line.checked).toMatch(/^2026-\d\d-\d\d$/);
    });

    it("measures each printed part and says it hasn't been built", () => {
      expect(kit.printed.length).toBeGreaterThan(0);
      for (const part of kit.printed) {
        expect(parts.has(part.id)).toBe(true);
        expect(Math.hypot(...part.axis)).toBeCloseTo(1, 3);
      }
      expect(kit.proof).toMatch(/not (been )?(physically )?built|hasn't been built/i);
      expect(kit.files.map((file) => file.kind)).toEqual(kit.slug === "voice-assistant" ? ["STL", "STEP", "PDF"] : []);
    });
  });
});

describe("wiring that would do damage if it were wrong", () => {
  const ends = (slug: string, id: string) => {
    const wire = kitBySlug(slug)!.wires.find((item) => item.id === id)!;
    return [wire.from, wire.to];
  };

  it("matches the Kippo A03 wiring table", () => {
    expect(ends("kippo-a03", "servo-signal")).toEqual(["xiao.D1", "servo.SIG"]);
    expect(ends("kippo-a03", "oled-din")).toEqual(["xiao.D10", "oled.DIN"]);
    expect(ends("kippo-a03", "oled-clk")).toEqual(["xiao.D8", "oled.CLK"]);
    expect(ends("kippo-a03", "oled-cs")).toEqual(["xiao.D3", "oled.CS"]);
    expect(ends("kippo-a03", "oled-dc")).toEqual(["xiao.D4", "oled.DC"]);
    expect(ends("kippo-a03", "oled-rst")).toEqual(["xiao.D5", "oled.RST"]);
    expect(ends("kippo-a03", "touch")).toEqual(["foil.PAD", "xiao.D0"]);
    expect(kitBySlug("kippo-a03")!.wires).toHaveLength(15);
  });

  it("feeds the servo from the 5 V supply, never from the board's 3V3 pin", () => {
    const servo = kitBySlug("kippo-a03")!.wires.filter((wire) => wire.to === "servo.V+" || wire.from === "servo.V+");
    expect(servo).toHaveLength(1);
    expect(servo[0].from).toBe("splice-pos.OUT");
    expect(servo[0].volts).toBe("5 V");
  });

  it("chains the CO2 pod's two I2C boards to the XIAO's bus pins at 3.3 V", () => {
    expect(ends("co2-pod", "bus-sda")).toEqual(["xiao.D4", "oled.SDA"]);
    expect(ends("co2-pod", "bus-scl")).toEqual(["xiao.D5", "oled.SCL"]);
    expect(ends("co2-pod", "bus-vcc")).toEqual(["xiao.3V3", "oled.VIN"]);
    expect(kitBySlug("co2-pod")!.wires).toHaveLength(8);
  });

  it("gives each macro pad key its own pin and a shared ground", () => {
    expect([0, 1, 2, 3].map((n) => ends("macro-pad", "key-" + (n + 1)))).toEqual([0, 1, 2, 3].map((n) => ["xiao.D" + n, `sw${n + 1}.A`]));
    expect(kitBySlug("macro-pad")!.wires.filter((wire) => wire.signal === "Ground")).toHaveLength(4);
  });

  it("marks the voice board's links as copper tracks you don't solder", () => {
    const voice = kitBySlug("voice-assistant")!;
    expect(voice.wires.filter((wire) => wire.kind === "track").every((wire) => /already|on the board/i.test(wire.instruction))).toBe(true);
    expect(ends("voice-assistant", "i2s-bclk")).toEqual(["xiao.D9", "xmos.BCLK"]);
    expect(voice.wires.filter((wire) => wire.kind === "cable").map((wire) => wire.id)).toEqual(["speaker-pos", "speaker-neg", "antenna"]);
  });
});
