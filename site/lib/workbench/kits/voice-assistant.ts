import data from "../data/voice-assistant.json";
import { xiaoPads, xiaoPins } from "../pins";
import type { Kit, Vec3 } from "../types";
import { COLOR, GROUND_GLOW, numbered, printedParts } from "./shared";

const SEEED = "https://www.seeedstudio.com";
const KIT = `${SEEED}/ReSpeaker-Lite-Voice-Assistant-Kit-Full-Kit-of-2-Mic-Array-pre-soldered-XIAO-ESP32S3-Mono-Enclosed-Speaker-and-Enclosure.html`;
const GUIDE = "/robot-guides/voice-assistant";

// The XIAO hangs upside down under the microphone board, USB-C towards +x.
const pads = xiaoPads([31.58, 89.7, 0], [1, 0, 0], [0, -1, 0], 8.35);

/** Contacts along the side of the audio chip that faces the XIAO. */
const AUDIO = ["RST", "SCL", "SDA", "DIN", "5V", "GND", "MCLK", "BCLK", "LRCLK", "DOUT"] as const;
const audioAt = (n: number): Vec3 => [9.8, 90.2, 0.6 - n * 0.7];
const track = { kind: "track" as const, step: 9 };
/** Tracks fan out from the pad row to the chip on the underside of the board. */
const fan = (n: number, x: number, side: 1 | -1): Vec3[] => [[x, 90.4, side * (6.6 - (n % 4) * 0.9)], [18 - (n % 4) * 1.1, 90.4, side * (6.6 - (n % 4) * 0.9)], [13 - (n % 4) * 0.4, 90.4, 0.6 - n * 0.7]];

export const voice: Kit = {
  slug: "voice-assistant",
  name: "Desktop Voice Assistant",
  short: "Voice Assistant",
  tagline: "Two microphones and a 5 W speaker on a base you print.",
  summary: "Seeed's reSpeaker Lite board, a pre-soldered XIAO ESP32S3 and an enclosed speaker in a dark acrylic case. The orange plinth is the only part you print.",
  proof: "Digital prototype. The board is Seeed's own v1.1 CAD; the case, speaker and antenna show placement. This setup has not been built by Hackshop.",
  facts: { Power: "USB-C, 5 V", Audio: "Two microphones, one 4 ohm, 5 W speaker", Size: "124 x 86 x 94 mm on the plinth" },
  steps: [
    { title: "Print the plinth", text: "Print it flat with four walls and 20% infill. It needs no supports." },
    { title: "Set up the bottom plate", text: "Fit the feet, the four 60 mm M3 studs and the two foam pads." },
    { title: "Stand the speaker", text: "Set the speaker on the pads with its cone facing the front." },
    { title: "Add the four walls", text: "Stand the tabbed walls in the plate slots." },
    { title: "Add the outer panels", text: "The panel with the round opening goes in front of the speaker." },
    { title: "Close the case", text: "Pass the speaker lead through the slot in the top plate. Drive the M3 x 6 screws into the studs, not into the speaker." },
    { title: "Add the small plate", text: "Rest it on the two foam blocks and bring the lead up through its slot." },
    { title: "Lay the antenna", text: "Press the plug onto the XIAO's round connector. Keep the antenna clear of screws and studs." },
    { title: "Mount the board", text: "Push the speaker plug into the SPK socket on the underside, then fix the board with M2 x 6 screws, microphones up." },
  ],
  limits: [
    "Spoken replies from the Muse app haven't been verified on this board. Replies currently appear as text.",
    "The antenna position is a suggestion. Seeed's enclosure drawing leaves it out.",
    "Set up the board before you put it in the case. The audio chip must run Seeed's 16 kHz I2S firmware v1.0.9, and flashing the XIAO is easier while BOOT is in reach. The full guide has both steps.",
    "Choose the pre-soldered XIAO version. The loose version needs 14 solder joints.",
  ],
  printNotes: ["PLA, 0.2 mm layers, 4 walls, 20% infill, no supports.", "PrusaSlicer 2.9.8 puts the plinth at 32.6 g."],
  printed: printedParts(data.printed),
  skinMm: 0.8,
  bom: [
    { sku: "BOARD", name: "reSpeaker Lite with pre-soldered XIAO ESP32S3", use: "Microphones, audio chip and controller", need: 1, pack: 1, price: 29.9, url: KIT, checked: "2026-12-24", codes: ["BOARD"] },
    { sku: "SPEAKER", name: "Mono enclosed speaker, 4 ohm 5 W", use: "Plugs into the SPK socket", need: 1, pack: 1, price: 2, url: `${SEEED}/Mono-Enclosed-Speaker-4R-5W-p-5931.html`, checked: "2026-10-07", codes: ["SPEAKER"] },
    { sku: "CASE", name: "Acrylic enclosure with studs, screws, foam and feet", use: "The case around the speaker", need: 1, pack: 1, price: 5, url: `${SEEED}/Acrylic-Speaker-DIY-Kit-for-Respeaker-Lite-p-5937.html`, checked: "2026-10-07", codes: ["CASE"] },
  ],
  modules: [
    {
      id: "xiao", name: "XIAO ESP32S3", short: "XIAO ESP32S3", parts: ["xiao"], look: [0.7, 0.9, 0.7],
      text: "The controller, already soldered under the microphone board. It handles Wi-Fi and passes audio both ways.",
      pins: [
        ...xiaoPins("S3", pads, "xiao", {
          D0: "Drives the board's RGB light.", D1: "Resets the audio chip.", D4: "I2C data: audio chip 0x42, codec 0x18.", D5: "I2C clock.",
          D6: "Sound going out to the speaker.", D7: "Sound coming in from the microphones.", D8: "Left/right clock.", D9: "Bit clock.", D10: "Master clock.",
        }),
        { id: "ANT", label: "Antenna", volts: "Radio only", role: "signal", at: [22.6, 88.6, 6.3], part: "xiao" },
      ],
    },
    {
      id: "xmos", name: "XMOS XU316 audio chip", short: "Audio chip", parts: ["board"], look: [0.5, 1, 0.8],
      text: "Cleans up the two microphones: it cancels echo and noise before the controller hears anything.",
      pins: AUDIO.map((id, n) => ({
        id, label: id, at: audioAt(n), part: "board",
        volts: id === "GND" ? "0 V" : id === "5V" ? "5 V" : "3.3 V logic",
        role: id === "GND" ? "ground" as const : id === "5V" ? "power" as const : "data" as const,
      })),
    },
    {
      id: "spk", name: "SPK socket", short: "SPK socket", parts: ["board"], look: [-0.8, 0.6, 0.8],
      text: "A keyed two-pin socket on the underside of the board.",
      pins: [
        { id: "+", label: "SPK +", volts: "Audio", role: "signal", at: [-35.6, 84.4, -1.1], part: "board" },
        { id: "-", label: "SPK −", volts: "Audio", role: "signal", at: [-35.6, 84.4, 1.1], part: "board" },
      ],
    },
    {
      id: "speaker", name: "4 ohm, 5 W speaker", short: "Speaker", parts: ["speaker", "lead"], look: [-0.5, 0.3, 1],
      text: "An enclosed speaker with its lead attached.",
      pins: [
        { id: "+", label: "Speaker +", volts: "Audio", role: "signal", at: [-34.6, 65.6, -1.1], part: "speaker" },
        { id: "-", label: "Speaker −", volts: "Audio", role: "signal", at: [-34.6, 65.6, 1.1], part: "speaker" },
      ],
    },
    {
      id: "antenna", name: "2.4 GHz antenna", short: "Antenna", parts: ["antenna"], look: [0.5, 0.8, 0.9],
      text: "A thin strip on a short lead. Wi-Fi is weak or missing without it.",
      pins: [{ id: "FEED", label: "Feed", volts: "Radio only", role: "signal", at: [1, 81.8, 5.2], part: "antenna" }],
    },
  ],
  wiringNote: "Only the speaker plug and the antenna are yours to connect. The rest is copper already on the board: the pins come from Seeed's pinout, and the paths drawn here are schematic.",
  wires: numbered([
    { id: "speaker-pos", name: "Speaker +", from: "spk.+", to: "speaker.+", signal: "Speaker", volts: "Audio, up to 5 W", color: COLOR.red, kind: "cable", flow: "forward", step: 9, via: [[-34.8, 80, -1.1], [-34.4, 73, -1.1]], instruction: "Push the speaker's keyed plug into the SPK socket. It only fits one way.", warning: "Unplug USB-C first." },
    { id: "speaker-neg", name: "Speaker −", from: "spk.-", to: "speaker.-", signal: "Speaker", volts: "Audio, up to 5 W", color: COLOR.black, glow: GROUND_GLOW, kind: "cable", flow: "back", step: 9, via: [[-34.8, 80, 1.1], [-34.4, 73, 1.1]], instruction: "Same plug. This is the return side of the speaker." },
    { id: "antenna", name: "Antenna lead", from: "xiao.ANT", to: "antenna.FEED", signal: "Radio", volts: "2.4 GHz radio", color: COLOR.grey, kind: "cable", flow: "both", step: 8, via: [[20, 86.4, 6.6], [12, 83.4, 6.4]], instruction: "Press the small round plug straight down until it clicks." },
    { ...track, id: "power-5v", name: "5 V rail", from: "xiao.5V", to: "xmos.5V", signal: "Power", volts: "5 V", color: COLOR.red, flow: "forward", via: fan(4, 39.2, -1), instruction: "Already connected on the board. USB-C power is shared across this rail." },
    { ...track, id: "ground", name: "Ground", from: "xiao.GND", to: "xmos.GND", signal: "Ground", volts: "0 V", color: COLOR.grey, glow: GROUND_GLOW, flow: "back", via: fan(5, 36.66, -1), instruction: "Already connected on the board. Both boards share one ground." },
    { ...track, id: "i2s-mclk", name: "Master clock", from: "xiao.D10", to: "xmos.MCLK", signal: "I2S audio", volts: "3.3 V logic", color: COLOR.purple, flow: "both", via: fan(6, 31.58, -1), instruction: "Already connected on the board. Firmware needs D10 as I2S MCLK." },
    { ...track, id: "i2s-bclk", name: "Bit clock", from: "xiao.D9", to: "xmos.BCLK", signal: "I2S audio", volts: "3.3 V logic", color: COLOR.yellow, flow: "both", via: fan(7, 29.04, -1), instruction: "Already connected on the board. Firmware needs D9 as I2S BCLK." },
    { ...track, id: "i2s-lrclk", name: "Left/right clock", from: "xiao.D8", to: "xmos.LRCLK", signal: "I2S audio", volts: "3.3 V logic", color: COLOR.green, flow: "both", via: fan(8, 26.5, -1), instruction: "Already connected on the board. Firmware needs D8 as I2S LRCLK." },
    { ...track, id: "i2s-in", name: "Microphone audio", from: "xmos.DOUT", to: "xiao.D7", signal: "I2S audio", volts: "3.3 V logic", color: COLOR.teal, flow: "forward", via: fan(9, 23.96, -1).toReversed(), instruction: "Already connected on the board. Cleaned-up sound arrives on D7." },
    { ...track, id: "i2s-out", name: "Speaker audio", from: "xiao.D6", to: "xmos.DIN", signal: "I2S audio", volts: "3.3 V logic", color: COLOR.orange, flow: "forward", via: fan(3, 23.96, 1), instruction: "Already connected on the board. Send sound for the speaker out of D6." },
    { ...track, id: "i2c-sda", name: "Control data", from: "xiao.D4", to: "xmos.SDA", signal: "I2C data", volts: "3.3 V logic", color: COLOR.blue, flow: "both", via: fan(2, 29.04, 1), instruction: "Already connected on the board. The audio chip answers at 0x42 and the codec at 0x18." },
    { ...track, id: "i2c-scl", name: "Control clock", from: "xiao.D5", to: "xmos.SCL", signal: "I2C clock", volts: "3.3 V logic", color: COLOR.white, flow: "forward", via: fan(1, 26.5, 1), instruction: "Already connected on the board. The clock for the control bus." },
    { ...track, id: "reset", name: "Audio chip reset", from: "xiao.D1", to: "xmos.RST", signal: "Signal", volts: "3.3 V logic", color: COLOR.pink, flow: "forward", via: fan(0, 36.66, 1), instruction: "Already connected on the board. D1 restarts the audio chip." },
  ]),
  callouts: [
    { n: 1, part: "board", at: [-14, 92.6, 6], title: "reSpeaker Lite", text: "Two microphones face up. Most other parts are on the underside." },
    { n: 2, part: "xiao", title: "XIAO ESP32S3", text: "Pre-soldered under the board, with USB-C at the edge." },
    { n: 3, part: "antenna", title: "Antenna", text: "Fit it before you power up the radio." },
    { n: 4, part: "small-plate", title: "Small plate", text: "Carries the board on foam, away from the speaker's vibration." },
    { n: 5, part: "speaker", at: [-26, 58, 16], title: "Enclosed speaker", text: "4 ohm, 5 W, in its own box." },
    { n: 6, part: "panel-front", at: [34, 24, 21], title: "Speaker panel", text: "Laser-cut acrylic from Seeed's kit." },
    { n: 7, part: "studs", at: [39.3, 54, 11], title: "M3 x 60 studs", text: "Four studs clamp the plates together." },
    { n: 8, part: "plinth", at: [-44, 4, 38], title: "Printed plinth", text: "A wide, low base. About 33 g of PLA." },
  ],
  files: [
    { kind: "STL", label: "Print file", url: `${GUIDE}/plinth.stl` },
    { kind: "STEP", label: "Editable CAD", url: `${GUIDE}/plinth.step` },
    { kind: "PDF", label: "Build guide", url: `${GUIDE}/guide.pdf` },
  ],
  guide: { label: "Full voice assistant guide", href: "/guides/voice-assistant" },
  source: "Board: Seeed reSpeaker Lite v1.1 STEP. Case: drawn from Seeed's enclosure drawing. Plinth: Hackshop.",
};
