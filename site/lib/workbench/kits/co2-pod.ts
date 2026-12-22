import data from "../data/co2-pod.json";
import { xiaoPads, xiaoPins } from "../pins";
import type { Kit, Pin, Vec3 } from "../types";
import { COLOR, foundryKit, GROUND_GLOW, numbered, spread } from "./shared";

// The case leans back by 10 degrees and takes the boards with it.
const S = Math.sin(Math.PI / 18);
const C = Math.cos(Math.PI / 18);
const pads = xiaoPads([0, 7.5, -10.35], [0, -S, -C], [0, C, -S]);

const BUS = ["GND", "VIN", "SDA", "SCL"] as const;
/** The four contacts of a STEMMA QT socket, top to bottom, 1 mm apart. */
const socket = (centre: Vec3, n: number): Vec3 => {
  const up = -spread(n, 4, 1);
  return [centre[0], centre[1] + up * C, centre[2] - up * S];
};
const busPins = (centre: Vec3, part: string, suffix = ""): Pin[] => BUS.map((id, n) => ({
  id: id + suffix, label: id === "VIN" ? "VIN" : id, part, at: socket(centre, n),
  volts: id === "GND" ? "0 V" : id === "VIN" ? "3.3 V" : "3.3 V logic",
  role: id === "GND" ? "ground" : id === "VIN" ? "power" : "data",
}));
const chain = (n: number): Vec3[] => { const d = spread(n, 4, 1.1); return [[17 + d * 0.4, 38 - d, -24], [19 + d * 0.3, 41 - d, -9], [17 + d * 0.4, 42 - d, 4]]; };
const down = (n: number): Vec3[] => { const d = spread(n, 4, 1.1); return [[-17 + d * 0.4, 41 - d, 3], [-19 + d, 28, 0], [-17 + d * 1.6, 17, -2]]; };
const qt = { kind: "cable" as const, gauge: "28 AWG", lengthMm: 50, step: 4 };
const lead = { kind: "cable" as const, gauge: "26 AWG", lengthMm: 150, step: 4 };

export const co2: Kit = {
  ...foundryKit(data),
  name: "CO2 Gauge Pod",
  short: "CO2 Pod",
  tagline: "Shows when it's time to open a window.",
  summary: "A Sensirion SCD-41 measures real CO2, not an estimate from other gases. The number shows on a small OLED, and one cable chain carries everything.",
  proof: "Digital prototype. The CAD was checked for collisions, wall thickness and tipping, but it has not been built.",
  modules: [
    {
      id: "xiao", name: "XIAO ESP32C3", short: "XIAO ESP32C3", parts: ["E_xiao_pcb", "E_xiao_usb", "E_xiao_can"], look: [0.4, 1, 0.35],
      text: "The controller. It reads the sensor and draws the display over the same two I2C wires.",
      pins: xiaoPins("C3", pads, "E_xiao_pcb", { D4: "I2C data for both boards.", D5: "I2C clock for both boards." }),
    },
    {
      id: "scd", name: "Sensirion SCD-41 CO2 sensor", short: "SCD-41 CO2", parts: ["E_scd_pcb", "E_scd_cell"], look: [0.5, 0.35, -1],
      text: "Photoacoustic: it flashes infrared light and listens for the CO2 warming up. I2C address 0x62. It faces the slots in the back.",
      pins: busPins([10.4, 37.5, -23.9], "E_scd_pcb"),
    },
    {
      id: "oled", name: "0.96 in OLED, 128 x 64", short: "OLED", parts: ["E_oled_pcb", "E_oled_glass"], look: [-0.45, 0.3, 1],
      text: "The gauge face. I2C address 0x3D. Its second socket passes the bus on to the sensor.",
      pins: [...busPins([-11.6, 42.1, 7.6], "E_oled_pcb"), ...busPins([11.6, 42.1, 7.6], "E_oled_pcb", "2")],
    },
  ],
  wiringNote: "STEMMA QT cables have the same four colours every time: black ground, red power, blue data, yellow clock. Cable routes and socket positions are approximate.",
  wires: numbered([
    { id: "qt-gnd", name: "Sensor ground", from: "oled.GND2", to: "scd.GND", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, ...qt, flow: "back", via: chain(0).toReversed(), instruction: "Plug the 50 mm STEMMA QT cable from the display into the sensor. Black is ground." },
    { id: "qt-vcc", name: "Sensor power", from: "oled.VIN2", to: "scd.VIN", signal: "Power", volts: "3.3 V", color: COLOR.red, ...qt, flow: "forward", via: chain(1).toReversed(), instruction: "Same plug. Red carries 3.3 V on to the sensor." },
    { id: "qt-sda", name: "Sensor data", from: "oled.SDA2", to: "scd.SDA", signal: "I2C data", volts: "3.3 V logic", color: COLOR.blue, ...qt, flow: "both", via: chain(2).toReversed(), instruction: "Same plug. Blue carries CO2, temperature and humidity readings back." },
    { id: "qt-scl", name: "Sensor clock", from: "oled.SCL2", to: "scd.SCL", signal: "I2C clock", volts: "3.3 V logic", color: COLOR.yellow, ...qt, flow: "forward", via: chain(3).toReversed(), instruction: "Same plug. Yellow is the clock that times each bit." },
    { id: "bus-gnd", name: "Bus ground", from: "xiao.GND", to: "oled.GND", signal: "Ground", volts: "0 V", color: COLOR.black, glow: GROUND_GLOW, ...lead, flow: "back", via: [[4, 13, -13], ...down(0).toReversed()], instruction: "Plug the 150 mm cable into the display. Solder its black lead to pad GND." },
    { id: "bus-vcc", name: "Bus power", from: "xiao.3V3", to: "oled.VIN", signal: "Power", volts: "3.3 V", color: COLOR.red, ...lead, flow: "forward", via: [[3, 14, -10], ...down(1).toReversed()], instruction: "Solder the red lead to pad 3V3.", warning: "Use 3V3, not 5V. The XIAO's data pins are 3.3 V only." },
    { id: "bus-sda", name: "Bus data", from: "xiao.D4", to: "oled.SDA", signal: "I2C data", volts: "3.3 V logic", color: COLOR.blue, ...lead, flow: "both", via: [[-13, 9.5, -7], ...down(2).toReversed()], instruction: "Solder the blue lead to pad D4." },
    { id: "bus-scl", name: "Bus clock", from: "xiao.D5", to: "oled.SCL", signal: "I2C clock", volts: "3.3 V logic", color: COLOR.yellow, ...lead, flow: "forward", via: [[-12, 9.5, -4], ...down(3).toReversed()], instruction: "Solder the yellow lead to pad D5." },
  ]),
  callouts: [
    { n: 1, part: "P1_body", at: [0, 14, 19.4], title: "Front body", text: "Leans back 10° so you can read it from your chair." },
    { n: 2, part: "E_oled_glass", at: [12, 34.6, 12.8], title: "OLED face", text: "Four M2 x 10 screws hold it against printed posts." },
    { n: 3, part: "INS_back0", title: "Heat-set inserts", text: "Brass threads, so you can open the case again and again." },
    { n: 4, part: "E_xiao_can", title: "XIAO ESP32C3", text: "Sits on foam at the height of the USB-C opening." },
    { n: 5, part: "E_scd_pcb", title: "SCD-41 sensor", text: "Faces the vents, away from the controller's heat." },
    { n: 6, part: "P2_back", title: "Vented back", text: "The slots let room air reach the sensor." },
    { n: 7, part: "P3_wedge", title: "Tilt foot", text: "The heaviest print here. It keeps the pod from tipping." },
  ],
};
