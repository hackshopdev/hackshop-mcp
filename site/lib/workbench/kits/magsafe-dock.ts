import data from "../data/magsafe-dock.json";
import type { Kit, Vec3 } from "../types";
import { COLOR, foundryKit, numbered } from "./shared";

/** Two loose turns inside the base to take up the metre of lead. */
const coil: Vec3[] = Array.from({ length: 15 }, (_, i): Vec3 => {
  const a = Math.PI / 2 - (i / 14) * Math.PI * 3;
  const r = 27 - i * 0.35;
  return [r * Math.cos(a), 8 + (i / 14) * 2.4, -8 + r * Math.sin(a)];
});

export const dock: Kit = {
  ...foundryKit(data),
  name: "MagSafe Desk Dock",
  short: "MagSafe Dock",
  tagline: "Phone at eye level, a metre of cable out of sight.",
  summary: "Holds Apple's own MagSafe charger at 18°, with a pocket for AirPods in front. The spare lead coils up inside the base.",
  proof: "Digital prototype. The CAD was checked for collisions, wall thickness and tipping, but it has not been built.",
  modules: [
    {
      id: "puck", name: "Apple MagSafe charger", short: "MagSafe puck", parts: ["E_puck"], look: [0.7, 0.3, 1],
      text: "A finished charger with its own USB-C lead. You don't open it or solder to it.",
      pins: [{ id: "LEAD", label: "Fixed lead", volts: "5 to 15 V", role: "power", at: [0, 76.4, -5], part: "E_puck", note: "The lead is moulded into the puck." }],
    },
    {
      id: "buds", name: "AirPods Pro case", short: "AirPods lead", parts: ["X_airpods"], look: [0.6, 0.5, 1],
      text: "Optional. A second USB-C lead, which isn't in the parts list, comes up through the pocket floor and charges the case.",
      pins: [{ id: "PORT", label: "USB-C port", volts: "5 V", role: "power", at: [0, 6.4, 40], part: "X_airpods" }],
    },
    {
      id: "adapter", name: "USB-C power adapter", short: "USB-C adapter", parts: [], look: [0.7, 0.6, -1],
      text: "Bring your own; it isn't in the parts list. For full MagSafe speed, Apple asks for 30 W (15 V, 2 A) or more, so pick a two-port model that still gives 30 W on one port with both in use. A smaller one charges slower.",
      pins: [
        { id: "C1", label: "USB-C port 1", volts: "5 to 15 V", role: "power", at: [-7, 14, -82], part: null, note: "The adapter and charger agree on the voltage." },
        { id: "C2", label: "USB-C port 2", volts: "5 V", role: "power", at: [7, 14, -82], part: null },
      ],
    },
  ],
  wiringNote: "This kit has no soldering. The two leads show where the cables run; the routes inside the base are a suggestion.",
  wires: numbered([
    { id: "phone-lead", name: "Phone charger lead", from: "adapter.C1", to: "puck.LEAD", signal: "USB-C", volts: "5 V to start, up to 15 V once agreed", color: COLOR.white, kind: "cable", lengthMm: 1000, flow: "forward", step: 3, via: [[-6.5, 12.5, -70], [-5, 9, -61], [-3, 9.4, -54], [-14, 10.2, -38], ...coil.toReversed(), [0, 12, 20], [0, 21, 20.5], [0, 32, 13.4], [0, 54, 6]], instruction: "Run the puck's lead down the front groove, through the deck slot, twice around the base and out of the rear notch.", warning: "Measure your puck before you print. Apple doesn't publish its size." },
    { id: "buds-lead", name: "AirPods lead", from: "adapter.C2", to: "buds.PORT", signal: "USB-C", volts: "5 V", color: COLOR.orange, kind: "cable", lengthMm: 1000, flow: "forward", step: 4, via: [[6.5, 12.5, -70], [5, 9, -61], [3, 9.4, -54], [20, 9, -44], [33, 8, -14], [30, 7.6, 14], [12, 7, 32]], instruction: "Feed a second USB-C lead in through the rear notch and up through the pocket floor." },
  ]),
  callouts: [
    { n: 1, part: "X_phone", at: [27, 160, -28], title: "iPhone 17", text: "Shown for size. Larger phones sit higher and make it easier to tip." },
    { n: 2, part: "E_puck", at: [-26, 104, -12], title: "MagSafe puck", text: "Pressed into the pocket on foam tape." },
    { n: 3, part: "P2_arm", at: [-31, 104, -22], title: "Charger arm", text: "The groove down the front hides the lead." },
    { n: 4, part: "X_airpods", title: "AirPods pocket", text: "Sized for the AirPods Pro case." },
    { n: 5, part: "P1_base", at: [-30, 20, 46], title: "Hollow base", text: "Room for about a metre of 3 mm lead." },
    { n: 6, part: "P3_cover", title: "Cable cover", text: "Closes the base with four M3 x 8 screws." },
    { n: 7, part: "FEET_0", title: "Rubber feet", text: "Stop it sliding when you pull the phone off." },
  ],
};
