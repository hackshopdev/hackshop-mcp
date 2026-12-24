import data from "../data/kippo-a03.json";
import { xiaoPads, xiaoPins } from "../pins";
import type { Kit, Vec3 } from "../types";
import { COLOR, foundryKit, GROUND_GLOW, numbered, spread } from "./shared";

const pads = xiaoPads([0, 6, 16], [-1, 0, 0], [0, 1, 0]);
const OLED = ["VCC", "GND", "DIN", "CLK", "CS", "DC", "RST"] as const;
const oledAt = (n: number): Vec3 => [spread(n, 7, 2.54), 74, 28.2];
/** Up the rear slot of the cup, through the deck and head floor, forward to the display. */
const riser = (n: number): Vec3[] => {
  const x = spread(n, 7, 1.5);
  return [[x * 1.4, 10, -6], [x, 18, -19], [x, 42, -20], [x, 60, -20], [x * 1.2, 68, -6]];
};
const e3 = { kind: "jumper" as const, gauge: "28 AWG", lengthMm: 220, step: 7 };

export const kippo: Kit = {
  ...foundryKit(data),
  name: "Kippo A03",
  short: "Kippo",
  tagline: "A desk robot that keeps you focused for 25 minutes.",
  summary: "Tap Kippo's head to start a session. A servo turns the head, an OLED draws the eyes, and it looks back at you when it is time for a break.",
  proof: "Digital prototype. The CAD was checked for collisions, wall thickness and tipping, but it has not been built.",
  modules: [
    {
      id: "xiao", name: "XIAO ESP32S3", short: "XIAO ESP32S3", parts: ["E_xiao", "E_xiao_usb", "E_xiao_can"], look: [-0.35, 1, 0.55],
      text: "The controller. It draws the eyes, reads the touch pad and steers the servo.",
      pins: xiaoPins("S3", pads, "E_xiao", {
        D0: "Touch pad input.", D1: "Servo signal, 50 Hz pulses.", D3: "Display chip select.", D4: "Display data or command.",
        D5: "Display reset.", D8: "Display clock.", D10: "Display data in.",
      }),
    },
    {
      id: "servo", name: "FEETECH FS90 servo", short: "FS90 servo", parts: ["E_servo", "E_spline", "E_horn", "E_retainer"], look: [-0.9, 0.5, 0.7],
      text: "Turns the head. It runs from the 5 V supply, because a servo can pull more current than the board's 3.3 V pin can give.",
      pins: [
        { id: "GND", label: "Brown", volts: "0 V", role: "ground", at: [-5.9, 30.2, -1.6], part: "E_servo" },
        { id: "V+", label: "Red", volts: "5 V", role: "power", at: [-5.9, 30.2, 0], part: "E_servo" },
        { id: "SIG", label: "Orange", volts: "3.3 V logic", role: "signal", at: [-5.9, 30.2, 1.6], part: "E_servo", note: "50 Hz pulses set the angle." },
      ],
    },
    {
      id: "oled", name: "1.54 in white OLED, SSD1309", short: "OLED eyes", parts: ["E_oled_pcb", "E_oled_glass"], look: [0.5, 0.25, 1],
      text: "A 128 x 64 display on a four-wire SPI bus. The header position on the back is approximate.",
      pins: OLED.map((id, n) => ({
        id, label: id, at: oledAt(n), part: "E_oled_pcb",
        volts: id === "GND" ? "0 V" : id === "VCC" ? "3.3 V" : "3.3 V logic",
        role: id === "GND" ? "ground" as const : id === "VCC" ? "power" as const : "data" as const,
      })),
    },
    {
      id: "foil", name: "Copper touch foil", short: "Touch pad", parts: ["E_foil"], look: [0.35, 1, 0.6],
      text: "A square of copper foil under the lid. The controller senses your finger through the plastic.",
      pins: [{ id: "PAD", label: "Foil", volts: "3.3 V logic", role: "signal", at: [0, 118.3, -7], part: "E_foil" }],
    },
    {
      id: "splice-pos", name: "5 V splice", short: "5 V splice", parts: [], look: [0.5, 0.8, -1],
      text: "Where the supply's positive lead splits to the servo and the controller.",
      pins: [
        { id: "IN", label: "5 V in", volts: "5 V", role: "power", at: [13, 8, -23], part: "P1_cup" },
        { id: "OUT", label: "To servo", volts: "5 V", role: "power", at: [11.6, 8, -15], part: "P1_cup" },
        { id: "LOGIC", label: "To diode", volts: "5 V", role: "power", at: [14.4, 8, -15], part: "P1_cup" },
      ],
    },
    {
      id: "splice-neg", name: "Ground splice", short: "Ground splice", parts: [], look: [-0.5, 0.8, -1],
      text: "One shared ground. The servo signal only works if the servo and the controller share it.",
      pins: [
        { id: "IN", label: "Ground in", volts: "0 V", role: "ground", at: [-13, 8, -23], part: "P1_cup" },
        { id: "OUT", label: "To servo", volts: "0 V", role: "ground", at: [-11.6, 8, -15], part: "P1_cup" },
        { id: "LOGIC", label: "To XIAO", volts: "0 V", role: "ground", at: [-14.4, 8, -15], part: "P1_cup" },
      ],
    },
    {
      id: "jack", name: "2.1 mm DC jack", short: "5 V supply", parts: [], look: [0.6, 0.7, -1],
      text: "Takes the 5 V, 2 A adapter. It sits outside the cup, so the leads come in through the rear slot.",
      pins: [
        { id: "+", label: "+", volts: "5 V", role: "power", at: [2.5, 8.6, -61], part: null },
        { id: "-", label: "−", volts: "0 V", role: "ground", at: [-2.5, 8.6, -61], part: null },
      ],
    },
  ],
  wiringNote: "From the A03 wiring table. Lead routes are drawn to fit the slots in the case; none of this wiring has been tested on hardware.",
  wires: numbered([
    { id: "supply-pos", name: "Supply +", from: "jack.+", to: "splice-pos.IN", signal: "Power", volts: "5 V", color: COLOR.red, kind: "jumper", gauge: "20 AWG", lengthMm: 180, flow: "forward", step: 4, via: [[2.2, 14, -52], [1.8, 20, -41], [8, 13, -32]], instruction: "Run the jack's + terminal through the rear slot to the 5 V splice.", warning: "Check polarity with a meter before you plug anything in." },
    { id: "supply-neg", name: "Supply return", from: "jack.-", to: "splice-neg.IN", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, kind: "jumper", gauge: "20 AWG", lengthMm: 180, flow: "back", step: 4, via: [[-2.2, 14, -52], [-1.8, 20, -41], [-8, 13, -32]], instruction: "Run the jack's − terminal through the rear slot to the ground splice." },
    { id: "servo-pos", name: "Servo power", from: "splice-pos.OUT", to: "servo.V+", signal: "Power", volts: "5 V", color: COLOR.red, kind: "jumper", gauge: "20 AWG", lengthMm: 80, flow: "forward", step: 3, via: [[8, 14, -10], [-4, 20, -8], [-13, 26, -2]], instruction: "Join the servo's red lead to the 5 V splice.", warning: "Never feed the servo from the XIAO's 3V3 pin." },
    { id: "servo-neg", name: "Servo return", from: "splice-neg.OUT", to: "servo.GND", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, kind: "jumper", gauge: "20 AWG", lengthMm: 80, flow: "back", step: 3, via: [[-13, 14, -10], [-14, 24, -5]], instruction: "Join the servo's brown lead to the ground splice." },
    { id: "servo-signal", name: "Servo signal", from: "xiao.D1", to: "servo.SIG", signal: "Signal", volts: "3.3 V logic", color: COLOR.orange, kind: "jumper", gauge: "28 AWG", lengthMm: 100, flow: "forward", step: 3, via: [[-12, 12, 25], [-17, 22, 12], [-13, 29, 3]], instruction: "Solder the servo's orange lead to pad D1." },
    { id: "logic-pos", name: "Logic power", from: "splice-pos.LOGIC", to: "xiao.5V", signal: "Power", volts: "5 V, about 4.6 V after the diode", color: COLOR.red, kind: "jumper", gauge: "28 AWG", lengthMm: 80, flow: "forward", step: 4, via: [[17, 9, -8], [16, 9, 1], [4, 12, 4]], inline: { kind: "diode", name: "1N5819", at: [16.8, 9.2, -4] }, instruction: "Run the 5 V splice through a 1N5819 diode to pad 5V. The diode's stripe faces the XIAO.", warning: "Unplug USB before you connect the 5 V adapter." },
    { id: "logic-neg", name: "Logic ground", from: "splice-neg.LOGIC", to: "xiao.GND", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, kind: "jumper", gauge: "28 AWG", lengthMm: 80, flow: "back", step: 4, via: [[-16, 9, -7], [-13, 11, 3]], instruction: "Join pad GND to the ground splice." },
    { id: "oled-vcc", name: "Display power", from: "xiao.3V3", to: "oled.VCC", signal: "Power", volts: "3.3 V", color: COLOR.pink, ...e3, flow: "forward", via: riser(0), instruction: "Solder the lead from pad 3V3 to VCC on the display." },
    { id: "oled-gnd", name: "Display ground", from: "xiao.GND", to: "oled.GND", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, ...e3, flow: "back", via: riser(1), instruction: "Solder the lead from pad GND to GND on the display." },
    { id: "oled-din", name: "Display data", from: "xiao.D10", to: "oled.DIN", signal: "SPI", volts: "3.3 V logic", color: COLOR.blue, ...e3, flow: "forward", via: riser(2), instruction: "Solder the lead from pad D10 to DIN on the display." },
    { id: "oled-clk", name: "Display clock", from: "xiao.D8", to: "oled.CLK", signal: "SPI", volts: "3.3 V logic", color: COLOR.yellow, ...e3, flow: "forward", via: riser(3), instruction: "Solder the lead from pad D8 to CLK on the display." },
    { id: "oled-cs", name: "Display select", from: "xiao.D3", to: "oled.CS", signal: "SPI", volts: "3.3 V logic", color: COLOR.green, ...e3, flow: "forward", via: riser(4), instruction: "Solder the lead from pad D3 to CS on the display." },
    { id: "oled-dc", name: "Data / command", from: "xiao.D4", to: "oled.DC", signal: "SPI", volts: "3.3 V logic", color: COLOR.purple, ...e3, flow: "forward", via: riser(5), instruction: "Solder the lead from pad D4 to DC on the display." },
    { id: "oled-rst", name: "Display reset", from: "xiao.D5", to: "oled.RST", signal: "SPI", volts: "3.3 V logic", color: COLOR.white, ...e3, flow: "forward", via: riser(6), instruction: "Solder the lead from pad D5 to RST on the display." },
    { id: "touch", name: "Touch sense", from: "foil.PAD", to: "xiao.D0", signal: "Signal", volts: "3.3 V logic", color: COLOR.teal, kind: "jumper", gauge: "28 AWG", lengthMm: 235, flow: "forward", step: 8, via: [[-10, 112, -17], [-12, 80, -22], [-9, 60, -21], [-9, 42, -21], [-14, 20, -14], [-17, 10, 10], [-13, 8, 24]], instruction: "Solder the lead from pad D0 to the foil. Keep it clear of the servo leads." },
  ]),
  callouts: [
    { n: 1, part: "P5_lid", title: "Touch lid", text: "The foil sits in a recess under 1.6 mm of plastic, so nothing shows from above." },
    { n: 2, part: "E_foil", title: "Touch foil", text: "Copper tape works as a button. No moving parts to wear out." },
    { n: 3, part: "P3_head", title: "Head shell", text: "Prints upright. Supports only go under the front opening." },
    { n: 4, part: "E_oled_glass", at: [14.5, 84.5, 31.8], title: "OLED eyes", text: "128 x 64 pixels, held by four M2 x 8 screws into its own spacers." },
    { n: 5, part: "E_horn", title: "Servo horn", text: "Bolts under the head. Lock it with the centre screw after the servo is centred." },
    { n: 6, part: "E_servo", title: "FS90 servo", text: "Drops into the deck. Both tabs get a washer and an M2 x 10 screw." },
    { n: 7, part: "P2_deck", title: "Servo deck", text: "Ties the cup together and carries the head's weight." },
    { n: 8, part: "E_xiao_can", title: "XIAO ESP32S3", text: "Foam-taped to the floor, with USB-C reachable for flashing." },
  ],
};
