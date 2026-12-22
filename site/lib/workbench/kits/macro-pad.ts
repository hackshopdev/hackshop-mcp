import data from "../data/macro-pad.json";
import { xiaoPads, xiaoPins } from "../pins";
import type { Kit, Module, Vec3 } from "../types";
import { COLOR, foundryKit, GROUND_GLOW, numbered } from "./shared";

const pads = xiaoPads([0, 5.2, -26.25], [0, 0, -1], [0, 1, 0]);
const KEYS: [number, number][] = [[-9.5, 20.6], [9.5, 20.6], [-9.5, 1.6], [9.5, 1.6]];
const PIN_Y = 14.6;

const switches = KEYS.map(([x, z], n): Module => ({
  id: `sw${n + 1}`, name: `Key ${n + 1}, tactile MX switch`, short: `Key ${n + 1}`, parts: [`E_switch${n}`, `E_cap${n}`], look: [x < 0 ? -0.7 : 0.7, 0.9, 0.8],
  text: "Pressing the key joins its two pins. It doesn't matter which one goes to ground.",
  pins: [
    { id: "A", label: "Pin 1", volts: "3.3 V logic", role: "signal", at: [x - 3.81, PIN_Y, z - 2.54], part: `E_switch${n}`, note: "Held at 3.3 V by the chip until you press the key." },
    { id: "B", label: "Pin 2", volts: "0 V", role: "ground", at: [x + 2.54, PIN_Y, z - 5.08], part: `E_switch${n}` },
  ],
}));

const COLORS = [COLOR.yellow, COLOR.blue, COLOR.green, COLOR.purple];
const ROUTES: Vec3[][] = [
  [[-14.5, 7, -30], [-17.5, 8, -8], [-17, 9.5, 12]],
  [[-13, 8, -28], [-12, 10, -12], [0, 9, 4], [3, 10, 14]],
  [[-12, 8, -26], [-14.5, 9, -14], [-14, 11, -6]],
  [[-11.5, 8.5, -24], [-6, 11, -12], [3, 11, -5]],
];
const wire = { kind: "jumper" as const, gauge: "28 AWG", step: 3 };

export const macroPad: Kit = {
  ...foundryKit(data),
  name: "Macro Pad",
  short: "Macro Pad",
  tagline: "Four real mechanical keys, one pin each.",
  summary: "Mute, push, deploy, undo. Every switch goes straight to its own pin, so there is no key matrix and no diodes to solder.",
  proof: "Digital prototype. The CAD was checked for collisions and wall thickness, but it has not been built.",
  modules: [
    {
      id: "xiao", name: "XIAO ESP32C3", short: "XIAO ESP32C3", parts: ["E_xiao_pcb", "E_xiao_usb", "E_xiao_can"], look: [0.35, 1, 0.3],
      text: "The controller. It sends key presses over Bluetooth, because this chip can't act as a USB keyboard.",
      pins: xiaoPins("C3", pads, "E_xiao_pcb", {
        D0: "Key 1. This is also a start-up pin, so don't hold key 1 while you plug in.", D1: "Key 2.", D2: "Key 3.", D3: "Key 4.",
      }),
    },
    ...switches,
  ],
  wiringNote: "The firmware must turn on the chip's internal pull-up for D0 to D3. Wire routes are drawn to fit the tray.",
  wires: numbered([
    ...KEYS.map((_, n) => ({
      ...wire, id: `key-${n + 1}`, name: `Key ${n + 1}`, from: `xiao.D${n}`, to: `sw${n + 1}.A`, signal: "Signal" as const, volts: "3.3 V logic", color: COLORS[n], lengthMm: [70, 65, 50, 50][n],
      flow: "forward" as const, via: ROUTES[n], instruction: `Solder pad D${n} to one pin of key ${n + 1}.`,
      ...(n === 0 ? { warning: "D0 is a start-up pin. Holding key 1 while you plug in can stop the board from starting." } : {}),
    })),
    { ...wire, id: "gnd-1", name: "Ground to key 4", from: "xiao.GND", to: "sw4.B", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, lengthMm: 50, flow: "back", via: [[13, 8, -28], [16, 10, -14]], instruction: "Solder pad GND to the other pin of key 4." },
    { ...wire, id: "gnd-2", name: "Ground, key 4 to 2", from: "sw4.B", to: "sw2.B", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, lengthMm: 30, flow: "back", via: [[16, 11, 5]], instruction: "Carry ground on from key 4 to key 2." },
    { ...wire, id: "gnd-3", name: "Ground, key 2 to 1", from: "sw2.B", to: "sw1.B", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, lengthMm: 30, flow: "back", via: [[2.5, 11, 13]], instruction: "Carry ground on from key 2 to key 1." },
    { ...wire, id: "gnd-4", name: "Ground, key 1 to 3", from: "sw1.B", to: "sw3.B", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, lengthMm: 30, flow: "back", via: [[-4.5, 11, 6]], instruction: "Finish the ground chain at key 3." },
  ]),
  callouts: [
    { n: 1, part: "E_cap0", title: "DSA keycaps", text: "Same height in every row, so any cap fits any key." },
    { n: 2, part: "E_switch1", title: "MX switches", text: "Clip into the plate. Swap in clicky or tactile ones if you like." },
    { n: 3, part: "P2_plate", title: "Switch plate", text: "14 mm cutouts on a 19.05 mm pitch. Print one first to test the grip." },
    { n: 4, part: "M3x8_plate2", title: "M3 x 8 screws", text: "Four of them, into brass inserts." },
    { n: 5, part: "E_xiao_pcb", title: "XIAO ESP32C3", text: "Sits between two rails with USB-C at the back." },
    { n: 6, part: "P1_tray", title: "Case tray", text: "Prints flat with no supports." },
  ],
};
