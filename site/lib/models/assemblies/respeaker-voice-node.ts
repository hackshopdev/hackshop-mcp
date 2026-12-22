import {
  assertAssemblyPackage,
  type AssemblyComponent,
  type AssemblyPackage,
  type ComponentPresentation,
} from "../assembly-package";
import type { BoardModel, ModelPart, Vec3 } from "../types";

// The reSpeaker Lite kit in the order of Seeed's enclosure drawing: speaker and
// case first, then the small plate, then the board on top with the XIAO facing
// down. Same layout as the voice assistant guide (site/scripts/robot-guides/scene.py).
//
// Z is up, the speaker faces -y. Heights add up to the drawing's 88.4 mm. The
// drawing does not give every plate and foam size, so those parts are "approx".

const CAD = "/cad/seeed-respeaker-lite-xiao-esp32s3";
const BOARD_CAD_URL = `${CAD}/respeaker-lite-v1.1.stl`;
const BOARD_STEP_SOURCE = "https://files.seeedstudio.com/wiki/respeakerv3/ReSpeakerLitev1.1.step";
const ENCLOSURE_DRAWING =
  "https://files.seeedstudio.com/products/110991984/Assembly%20instructions%20for%20Acrylic%20Enclosure.pdf";
const KIT_PAGE =
  "https://www.seeedstudio.com/ReSpeaker-Lite-Voice-Assistant-Kit-Full-Kit-of-2-Mic-Array-pre-soldered-XIAO-ESP32S3-Mono-Enclosed-Speaker-and-Enclosure.html";
const XIAO_WIKI = "https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/";

const HEIGHT = 88.4;
const FOOT = 1.6;
const PLATE = 2.5;
const WALL = 60;
const FOAM = 8;
const SMALL_PLATE = 2.3;
const STUD = 10;

const FLOOR = -HEIGHT / 2;
const BOTTOM = FLOOR + FOOT;
const SHELL = BOTTOM + PLATE;
const LID = SHELL + WALL;
const CASE_TOP = LID + PLATE;
const DECK = CASE_TOP + FOAM;
const DECK_TOP = DECK + SMALL_PLATE;
/** Underside of the microphone board. The XIAO and the SPK socket hang from here. */
const UNDER = DECK_TOP + STUD;
const BOARD_TOP = HEIGHT / 2;
const MID = SHELL + WALL / 2;

const ACRYLIC = "#262b2f";
const STEEL = "#b9c1c6";
const RUBBER = "#1b1f22";

/** Centre of the XIAO: under the MIC 2 end, its USB-C port facing out of the short side. */
const XIAO_X = 31.5;
/** The SPK socket is at the other end of the board. */
const SPK_X = -35.6;
const LEAD_X = -34;

/** Seeed's STEP has the components on +z. Turn it over so they face down and MIC 2 sits at +x. */
const boardCadMatrix = [-1, 0, 0, 82.039, 0, 1, 0, 90.9535, 0, 0, -1, BOARD_TOP, 0, 0, 0, 1];

const boardExplode: Vec3 = [0, 0, 92];
const cableExplode: Vec3 = [58, 0, 92];
const speakerExplode: Vec3 = [0, 0, 0];

type PartInput = Omit<ModelPart, "shape"> & Partial<Pick<ModelPart, "shape">>;
const part = (input: PartInput): ModelPart => ({ shape: "roundedBox", radius: 1, external: true, ...input });

const board: ModelPart[] = [
  {
    id: "respeaker-cad",
    name: "reSpeaker Lite v1.1 board",
    kind: "pcb",
    shape: "roundedBox",
    radius: 1.5,
    size: [83.6, 34.01, 10.93],
    position: [0, 0, 41.35],
    color: "#171b1c",
    finish: "pcb",
    explode: boardExplode,
    stl: BOARD_CAD_URL,
    stlMatrix: boardCadMatrix,
    lesson:
      "Seeed's official v1.1 board CAD. The two microphones, Usr and Mute face up. The speaker socket and most components face down.",
  },
  part({
    id: "xiao",
    name: "XIAO ESP32S3",
    kind: "pcb",
    radius: 1.6,
    size: [21, 17.8, 1.2],
    position: [XIAO_X, 0, UNDER - 0.6],
    color: "#20262a",
    finish: "pcb",
    explode: boardExplode,
    approx: true,
    lesson:
      "The XIAO comes soldered to the underside of the microphone board. Its outline is the published 21 × 17.8 mm. It is not in Seeed's board CAD, so its position follows Seeed's photos.",
  }),
  part({
    id: "xiao-shield",
    name: "XIAO shield",
    kind: "chip",
    radius: 0.6,
    size: [12.4, 11.2, 1.9],
    position: [XIAO_X - 1.4, 0, UNDER - 2.15],
    color: STEEL,
    finish: "metal",
    explode: boardExplode,
    approx: true,
    lesson: "The silver shield over the ESP32-S3. When you can see it, the XIAO side of the board is facing you.",
  }),
  part({
    id: "xiao-usb-c",
    name: "XIAO USB-C port",
    kind: "port",
    radius: 1,
    size: [7.4, 8.9, 3.2],
    position: [XIAO_X + 8.2, 0, UNDER - 2.8],
    color: STEEL,
    finish: "metal",
    explode: boardExplode,
    approx: true,
    lesson: "Flash and power the Muse firmware through this port. The larger USB-C port at the other end belongs to the microphone board.",
  }),
  part({
    id: "xiao-boot",
    name: "XIAO BOOT button",
    kind: "button",
    radius: 0.3,
    size: [2.6, 1.7, 0.9],
    position: [XIAO_X + 8.1, 6.5, UNDER - 1.65],
    color: "#f65713",
    finish: "plastic",
    explode: boardExplode,
    approx: true,
    lesson:
      "Press to pair, hold to talk. It is the tiny button marked B, drawn in orange here. With the shield facing you and the USB-C port at the top, it is on the right.",
  }),
  part({
    id: "xiao-reset",
    name: "XIAO RESET button",
    kind: "button",
    radius: 0.3,
    size: [2.6, 1.7, 0.9],
    position: [XIAO_X + 8.1, -6.5, UNDER - 1.65],
    color: "#e9e6da",
    finish: "plastic",
    explode: boardExplode,
    approx: true,
    lesson: "The tiny button marked R, on the other side of the USB-C port from BOOT.",
  }),
  part({
    id: "xiao-antenna-socket",
    name: "XIAO antenna connector",
    kind: "port",
    shape: "cylinder",
    axis: "z",
    size: [2.8, 2.8, 1.3],
    position: [XIAO_X - 8.9, -6.3, UNDER - 1.85],
    color: "#d39d4b",
    finish: "metal",
    explode: boardExplode,
    approx: true,
    lesson: "The small round connector for the antenna, at the end away from the USB-C port.",
  }),
];

const antenna: ModelPart[] = [
  part({
    id: "antenna-plug",
    name: "Antenna plug",
    kind: "port",
    shape: "cylinder",
    axis: "z",
    size: [3.2, 3.2, 0.8],
    position: [XIAO_X - 8.9, -6.3, UNDER - 2.9],
    color: STEEL,
    finish: "metal",
    explode: boardExplode,
    approx: true,
    lesson: "Press it straight onto the round connector. Never pull it off by the cable.",
  }),
  part({
    id: "antenna-lead",
    name: "Antenna lead",
    kind: "cable",
    shape: "tube",
    size: [24, 6, 8],
    position: [0, 0, 0],
    path: [
      [XIAO_X - 8.9, -6.3, UNDER - 3.1],
      [14, -8, DECK_TOP + 3],
      [4, -6, DECK_TOP + 1.1],
      [-1, -3, DECK_TOP + 1],
    ],
    thickness: 0.55,
    color: "#111417",
    finish: "rubber",
    explode: boardExplode,
    approx: true,
    lesson: "The route is our suggestion. Seeed's drawing leaves the antenna out.",
  }),
  part({
    id: "antenna-strip",
    name: "2.4 GHz antenna",
    kind: "antenna",
    radius: 1,
    size: [20, 7, 0.5],
    position: [-9, -2, DECK_TOP + 0.4],
    color: "#4b423b",
    finish: "pcb",
    explode: boardExplode,
    approx: true,
    lesson: "Lay it on the small plate, clear of the microphones, studs and screws. The XIAO uses 2.4 GHz Wi-Fi.",
  }),
];

const speaker: ModelPart[] = [
  part({
    id: "speaker",
    name: "Mono enclosed speaker, 4 ohm / 5 W",
    kind: "speaker",
    radius: 2,
    size: [62, 29, WALL - 8],
    position: [0, 1.5, MID],
    color: "#33393d",
    finish: "matte-plastic",
    explode: speakerExplode,
    approx: true,
    lesson:
      "It stands on two foam pads on the bottom plate. Muse speaker playback is not yet verified on real hardware, so treat this as wiring, not as working audio.",
  }),
  part({
    id: "speaker-surround",
    name: "Speaker surround",
    kind: "speaker",
    shape: "cylinder",
    axis: "y",
    size: [40, 5, 40],
    position: [0, -14.6, MID],
    color: RUBBER,
    finish: "rubber",
    explode: speakerExplode,
    approx: true,
    lesson: "Keep the cone and its opening clear when you close the case.",
  }),
  part({
    id: "speaker-cone",
    name: "Speaker cone",
    kind: "speaker",
    shape: "cylinder",
    axis: "y",
    size: [30, 0.8, 30],
    position: [0, -17.2, MID],
    color: "#4f6070",
    finish: "matte-plastic",
    explode: speakerExplode,
    approx: true,
    lesson: "The driver faces out through the front of the case.",
  }),
  ...[-14, 14].map((x, i) =>
    part({
      id: `foam-pad-${i + 1}`,
      name: "Foam pad, 12 × 12 × 4 mm",
      kind: "stand",
      size: [12, 12, 4],
      position: [x, 0, SHELL + 2],
      color: "#565e63",
      finish: "rubber",
      explode: speakerExplode,
      approx: true,
      lesson: "Two pads on the bottom plate carry the speaker.",
    }),
  ),
  part({
    id: "speaker-lead",
    name: "Speaker lead",
    kind: "cable",
    shape: "tube",
    size: [4, 4, 40],
    position: [0, 0, 0],
    path: [
      [LEAD_X + 3, 0, LID - 14],
      [LEAD_X, 0, LID - 2],
      [LEAD_X - 0.6, 0, CASE_TOP + 4],
      [LEAD_X, 0, DECK_TOP],
      [LEAD_X - 1, 0, UNDER - 8],
    ],
    thickness: 0.9,
    color: "#b33b32",
    finish: "rubber",
    explode: speakerExplode,
    approx: true,
    lesson: "It comes up through the slot in the top plate, then through the slot in the small plate.",
  }),
  part({
    id: "speaker-plug",
    name: "Speaker plug",
    kind: "port",
    radius: 0.5,
    size: [5.6, 6.6, 3.4],
    position: [SPK_X, 0, UNDER - 7.5],
    color: "#f2eee4",
    finish: "plastic",
    explode: speakerExplode,
    approx: true,
    lesson: "A keyed plug for the SPK socket on the underside of the board. Unplug the board before you touch it.",
  }),
];

function plate(id: string, name: string, size: Vec3, position: Vec3, explode: Vec3, lesson: string, cutouts?: ModelPart["cutouts"]) {
  return part({
    id,
    name,
    kind: "stand",
    radius: 0.6,
    size,
    position,
    color: ACRYLIC,
    finish: "matte-plastic",
    explode,
    approx: true,
    lesson,
    cutouts,
  });
}

/** A wall or panel with its vents and speaker opening, exported by scene.py in the guide's own frame. */
function side(id: string, name: string, size: Vec3, position: Vec3, explode: Vec3, lesson: string) {
  return {
    ...plate(id, name, size, position, explode, lesson),
    stl: `${CAD}/case/${id}.stl`,
    stlMatrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, FLOOR - 4, 0, 0, 0, 1],
  };
}

const WALL_LESSON = "The four tabbed walls stand in the slots of the top and bottom plates.";
const PANEL_LESSON = "The four outer panels go over the walls with double-sided tape. Keep the vents clear.";
const leadSlot = (size: [number, number]): ModelPart["cutouts"] => [{ shape: "rect", size, offset: [LEAD_X, 0], radius: 1 }];

const corners = (x: number, y: number): Array<[number, number]> => [
  [-x, -y],
  [-x, y],
  [x, -y],
  [x, y],
];

const enclosure: ModelPart[] = [
  plate("bottom-plate", "Bottom plate", [91.1, 42.4, PLATE], [0, 0, BOTTOM + PLATE / 2], [0, 0, -16], "The speaker stands on this plate, on two foam pads."),
  plate("top-plate", "Top plate", [91.1, 42.4, PLATE], [0, 0, LID + PLATE / 2], [0, 0, 34], "Pass the speaker lead through its slot before you close the case.", leadSlot([8, 5])),
  side("wall-front", "Front wall", [82, 2, WALL], [0, -18, MID], [0, -32, 0], WALL_LESSON),
  side("wall-back", "Back wall", [82, 2, WALL], [0, 18, MID], [0, 30, 0], WALL_LESSON),
  side("wall-left", "Left wall", [2, 33.6, WALL], [-42.2, 0, MID], [-26, 0, 0], WALL_LESSON),
  side("wall-right", "Right wall", [2, 33.6, WALL], [42.2, 0, MID], [26, 0, 0], WALL_LESSON),
  side("panel-front", "Front panel", [91.1, 2, WALL], [0, -20.2, MID], [0, -58, 0], PANEL_LESSON),
  side("panel-back", "Back panel", [91.1, 2, WALL], [0, 20.2, MID], [0, 54, 0], PANEL_LESSON),
  side("panel-left", "Left panel", [2, 38.2, WALL], [-44.55, 0, MID], [-48, 0, 0], PANEL_LESSON),
  side("panel-right", "Right panel", [2, 38.2, WALL], [44.55, 0, MID], [48, 0, 0], PANEL_LESSON),
  ...corners(39, 11).flatMap(([x, y], i): ModelPart[] => [
    part({
      id: `m3-stud-${i + 1}`,
      name: "M3 stud, 60 mm",
      kind: "stand",
      shape: "cylinder",
      axis: "z",
      size: [5.6, 5.6, WALL],
      position: [x, y, MID],
      color: STEEL,
      finish: "metal",
      explode: [0, 0, 0],
      approx: true,
      lesson: "Four studs join the top and bottom plates.",
    }),
    part({
      id: `m3-screw-${i + 1}`,
      name: "M3 × 6 screw",
      kind: "stand",
      shape: "cylinder",
      axis: "z",
      size: [5.8, 5.8, 1.9],
      position: [x, y, CASE_TOP + 0.95],
      color: STEEL,
      finish: "metal",
      explode: [0, 0, 52],
      approx: true,
      lesson: "Eight of these hold the plates, four on top and four below. They go into the studs, not into the speaker.",
    }),
  ]),
];

// Two of the four studs line up with the two holes in the board. The other two only support it.
const holes: Array<[number, number]> = [
  [-18.4, -14.34],
  [39.31, 14.58],
];
const studs: Array<[number, number]> = [...holes, [-26.5, 14.5], [38.6, -14.3]];
const deckExplode: Vec3 = [0, 0, 60];

const deck: ModelPart[] = [
  plate("small-plate", "Small plate", [84, 35, SMALL_PLATE], [0, 0, DECK + SMALL_PLATE / 2], deckExplode, "It carries the board. The speaker lead comes up through its slot.", leadSlot([9, 6])),
  ...studs.map(([x, y], i) =>
    part({
      id: `m2-stud-${i + 1}`,
      name: "M2 stud, 10 mm",
      kind: "stand",
      shape: "cylinder",
      axis: "z",
      size: [4.2, 4.2, STUD],
      position: [x, y, DECK_TOP + STUD / 2],
      color: STEEL,
      finish: "metal",
      explode: deckExplode,
      approx: true,
      lesson: "Four studs stand on the small plate, each fixed from below with an M2 × 6 screw.",
    }),
  ),
  ...[-21, 25].map((x, i) =>
    part({
      id: `foam-block-${i + 1}`,
      name: "Foam block, 10 × 10 × 8 mm",
      kind: "stand",
      size: [10, 10, FOAM],
      position: [x, 0, CASE_TOP + FOAM / 2],
      color: "#565e63",
      finish: "rubber",
      explode: [0, 0, 30],
      approx: true,
      lesson: "Two blocks sit between the case and the small plate.",
    }),
  ),
  ...corners(38, 15).map(([x, y], i) =>
    part({
      id: `foot-${i + 1}`,
      name: "Silicone foot",
      kind: "stand",
      shape: "cylinder",
      axis: "z",
      size: [9.2, 9.2, FOOT],
      position: [x, y, FLOOR + FOOT / 2],
      color: RUBBER,
      finish: "rubber",
      explode: [0, 0, -30],
      approx: true,
      lesson: "Four feet go under the corners of the case.",
    }),
  ),
];

const screws: ModelPart[] = holes.map(([x, y], i) =>
  part({
    id: `board-screw-${i + 1}`,
    name: "M2 × 6 screw",
    kind: "stand",
    shape: "cylinder",
    axis: "z",
    size: [3.8, 3.8, 1.4],
    position: [x, y, BOARD_TOP + 0.7],
    color: STEEL,
    finish: "metal",
    explode: [0, 0, 112],
    approx: true,
    lesson: "Only two screws hold the board, through its two holes. Stop as soon as they are snug.",
  }),
);

const cable: ModelPart[] = [
  part({
    id: "usb-plug",
    name: "USB-C plug",
    kind: "port",
    radius: 1.4,
    size: [14, 11, 6],
    position: [XIAO_X + 19.4, 0, UNDER - 2.8],
    color: "#20242b",
    finish: "rubber",
    explode: cableExplode,
    approx: true,
    lesson: "Plug into the small XIAO, not into the larger USB-C port of the microphone board at the other end.",
  }),
  part({
    id: "usb-lead",
    name: "USB-C data cable",
    kind: "cable",
    shape: "tube",
    size: [34, 20, 8],
    position: [0, 0, 0],
    path: [
      [XIAO_X + 25.9, 0, UNDER - 2.8],
      [XIAO_X + 36, 1, UNDER - 4],
      [XIAO_X + 48, 7, UNDER - 7],
      [XIAO_X + 58, 18, UNDER - 8],
    ],
    thickness: 1.8,
    color: "#20242b",
    finish: "rubber",
    explode: cableExplode,
    approx: true,
    lesson: "Use a cable that carries data. Its length and route here are schematic.",
  }),
];

const model: BoardModel = {
  deviceId: "muse-respeaker-voice-node-assembly",
  name: "Muse reSpeaker Voice Node complete assembly",
  outer: { w: 91.1, h: 42.4, t: HEIGHT, shape: "box" },
  orientation: "flat",
  cornerRadius: 2,
  parts: [...board, ...antenna, ...speaker, ...enclosure, ...deck, ...screws, ...cable],
  sources: [ENCLOSURE_DRAWING, BOARD_STEP_SOURCE, "https://wiki.seeedstudio.com/xiao_respeaker/", KIT_PAGE],
};

const ids = (parts: ModelPart[]) => parts.map((item) => item.id);
const drawing = { label: "Seeed enclosure drawing", url: ENCLOSURE_DRAWING };

const components: AssemblyComponent[] = [
  {
    id: "board",
    name: "Microphone board with XIAO",
    handling: "user-assembled",
    origin: "purchased",
    fidelity: "official-cad",
    partIds: ids(board),
    summary:
      "The microphone board is Seeed's v1.1 CAD. The XIAO comes soldered underneath and is not in that CAD, so it is drawn at its published size from Seeed's photos. Leave it attached.",
    sources: [
      { label: "Seeed v1.1 STEP", url: BOARD_STEP_SOURCE },
      { label: "Seeed XIAO ESP32S3", url: XIAO_WIKI },
    ],
    facts: [
      { label: "Board", value: "83.6 × 34.0 mm", basis: "Bounds of Seeed's v1.1 STEP" },
      { label: "XIAO", value: "21 × 17.8 mm", basis: "Seeed XIAO ESP32S3 page" },
    ],
  },
  {
    id: "antenna",
    name: "Wi-Fi antenna",
    handling: "user-assembled",
    origin: "purchased",
    fidelity: "schematic",
    partIds: ids(antenna),
    summary: "Presses onto the XIAO before you flash it. Seeed's drawing leaves it out, so its resting place is our suggestion.",
    sources: [{ label: "Seeed XIAO ESP32S3", url: XIAO_WIKI }],
  },
  {
    id: "speaker",
    name: "Enclosed speaker",
    handling: "user-assembled",
    origin: "purchased",
    fidelity: "schematic",
    partIds: ids(speaker),
    summary:
      "The kit's 4 ohm, 5 W speaker stands inside the case on two foam pads. Its body is schematic. Muse speaker playback is not yet verified on real hardware.",
    sources: [drawing],
  },
  {
    id: "case",
    name: "Acrylic case",
    handling: "user-assembled",
    origin: "purchased",
    fidelity: "schematic",
    partIds: ids(enclosure),
    summary:
      "Two plates, four tabbed walls, four outer panels, four 60 mm studs and eight screws. The order and overall size follow the drawing. Plate thickness and vent positions are estimates.",
    sources: [drawing],
    facts: [{ label: "Finished size", value: "91.1 × 42.4 × 88.4 mm", basis: "Seeed enclosure drawing" }],
  },
  {
    id: "deck",
    name: "Feet and small plate",
    handling: "user-assembled",
    origin: "purchased",
    fidelity: "schematic",
    partIds: ids(deck),
    summary: "Four feet, the small plate with its four 10 mm studs, and two foam blocks between the plate and the case.",
    sources: [drawing],
  },
  {
    id: "board-screws",
    name: "Two board screws",
    handling: "user-assembled",
    origin: "purchased",
    fidelity: "schematic",
    partIds: ids(screws),
    summary: "Two M2 × 6 screws through the two holes in the board. They line up with two of the four studs.",
    sources: [drawing],
  },
  {
    id: "data-cable",
    name: "USB-C data cable",
    handling: "user-assembled",
    origin: "purchased",
    fidelity: "schematic",
    partIds: ids(cable),
    summary: "Connects the XIAO to a computer for flashing, and later to USB power. Length and route are schematic.",
    sources: [{ label: "Seeed XIAO with reSpeaker", url: "https://wiki.seeedstudio.com/xiao_respeaker/" }],
  },
];

const seated: ComponentPresentation = { explode: 0, emphasis: "context" };
const focus: ComponentPresentation = { explode: 0, emphasis: "focus" };
/** Not in this step yet. It waits at its exploded place, so it moves in when its step comes. */
const later: ComponentPresentation = { explode: 1, emphasis: "hidden" };
const apart: ComponentPresentation = { explode: 1, emphasis: "context" };
const bench = { speaker: later, case: later, deck: later, "board-screws": later };

const pkg: AssemblyPackage = {
  id: "muse-respeaker-voice-node",
  title: "Muse voice node",
  model,
  components,
  groups: [
    { id: "electronics", label: "Electronics", componentIds: ["board", "antenna", "speaker"], note: "Bought ready-made." },
    { id: "enclosure", label: "Enclosure", componentIds: ["case", "deck", "board-screws"], note: "Follows Seeed's drawing." },
    { id: "connect", label: "Plug in", componentIds: ["data-cable"], note: "Schematic cable route." },
  ],
  actors: [
    { id: "you", label: "You", kind: "person", note: "Hold, speak and read." },
    { id: "usb-host", label: "Computer or USB power", kind: "host", note: "Flashes the firmware, then powers the node." },
    { id: "wifi", label: "Wi-Fi", kind: "network", note: "2.4 GHz only." },
    { id: "muse-vm", label: "Your Muse VM", kind: "service", note: "Holds an encrypted session with the node." },
    { id: "muse-app", label: "Muse app on your phone", kind: "host", note: "Shows the text reply." },
  ],
  endpoints: [
    { id: "xiao-antenna", componentId: "board", partId: "xiao-antenna-socket", label: "XIAO antenna connector" },
    { id: "antenna-plug", componentId: "antenna", partId: "antenna-plug", label: "Antenna plug" },
    { id: "xiao-usb", componentId: "board", partId: "xiao-usb-c", label: "XIAO USB-C port" },
    { id: "usb-plug", componentId: "data-cable", partId: "usb-plug", label: "Cable plug" },
    { id: "spk-socket", componentId: "board", partId: "respeaker-cad", label: "SPK socket", anchor: [SPK_X, 0, UNDER - 5] },
    { id: "speaker-plug", componentId: "speaker", partId: "speaker-plug", label: "Speaker plug" },
    { id: "speaker-body", componentId: "speaker", partId: "speaker-cone", label: "Speaker" },
    { id: "board-hole", componentId: "board", partId: "respeaker-cad", label: "Board hole", anchor: [...holes[0]!, UNDER] },
    { id: "stud-top", componentId: "deck", partId: "m2-stud-1", label: "Stud", anchor: [...holes[0]!, UNDER] },
    { id: "case-top", componentId: "case", partId: "top-plate", label: "Top plate", anchor: [25, 0, CASE_TOP] },
    { id: "plate-underside", componentId: "deck", partId: "small-plate", label: "Small plate", anchor: [25, 0, DECK] },
    { id: "boot", componentId: "board", partId: "xiao-boot", label: "XIAO BOOT button (hold to talk)" },
    { id: "microphones", componentId: "board", partId: "respeaker-cad", label: "Two microphones", anchor: [34, 0, BOARD_TOP + 1] },
  ],
  edges: [
    {
      id: "antenna-mate",
      kind: "mechanical-fit",
      from: "antenna-plug",
      to: "xiao-antenna",
      label: "Antenna onto the XIAO",
      detail: "Press the plug straight onto the small round connector with the board unplugged.",
      fidelity: "schematic",
    },
    {
      id: "usb-mate",
      kind: "usb-c",
      from: "usb-plug",
      to: "xiao-usb",
      label: "USB-C into the XIAO",
      detail: "The small board's port, not the larger port at the other end.",
      fidelity: "schematic",
    },
    {
      id: "speaker-mate",
      kind: "cable-route",
      from: "speaker-plug",
      to: "spk-socket",
      label: "Speaker plug into SPK",
      detail: "The socket is on the underside of the board. The plug is keyed and needs no force.",
      fidelity: "official-cad",
    },
    {
      id: "foam-rest",
      kind: "mechanical-fit",
      from: "case-top",
      to: "plate-underside",
      label: "Foam between case and plate",
      detail: "Two 10 × 10 × 8 mm blocks. The drawing does not say how they stay in place.",
      fidelity: "schematic",
    },
    {
      id: "board-fit",
      kind: "mechanical-fit",
      from: "stud-top",
      to: "board-hole",
      label: "Board on the studs",
      detail: "Two screws hold it. The other two studs only support the board.",
      fidelity: "official-cad",
    },
  ],
  systems: [
    {
      id: "usb-power",
      kind: "power",
      label: "USB power",
      support: "supported",
      path: ["usb-host", "usb-plug", "xiao-usb"],
      edgeIds: ["usb-mate"],
      note: "The XIAO port powers the node in daily use.",
    },
    {
      id: "usb-data",
      kind: "data",
      label: "Flash and serial",
      support: "supported",
      path: ["usb-host", "usb-plug", "xiao-usb"],
      edgeIds: ["usb-mate"],
      note: "Muse firmware goes in through the XIAO port. The audio chip's own firmware uses the larger port.",
    },
    {
      id: "voice-in",
      kind: "agent-input",
      label: "Ask Muse",
      support: "supported",
      path: ["you", "boot", "microphones", "wifi", "muse-vm"],
      edgeIds: [],
      note: "Hold BOOT on the XIAO, speak and release.",
    },
    {
      id: "reply-out",
      kind: "agent-output",
      label: "Read the reply in the app",
      support: "supported",
      path: ["muse-vm", "muse-app", "you"],
      edgeIds: [],
      note: "The reply appears as text in the Muse app.",
    },
    {
      id: "spoken-out",
      kind: "agent-output",
      label: "Spoken reply",
      support: "requires-integration",
      path: ["muse-vm", "wifi", "spk-socket", "speaker-body", "you"],
      edgeIds: ["speaker-mate"],
      note: "The speaker is wired, but Muse playback on this board is not verified.",
    },
  ],
  steps: [
    {
      id: "attach-antenna",
      order: 1,
      action: "connect",
      label: "Attach the Wi-Fi antenna",
      instruction:
        "Lay the loose board on a dry, non-metal surface with the XIAO facing up and nothing plugged in. Press the antenna plug straight onto the small round connector on the XIAO.",
      componentIds: ["antenna", "board"],
      partIds: ["antenna-plug", "xiao-antenna-socket"],
      edgeIds: ["antenna-mate"],
      stateId: "step-antenna",
      checks: ["The plug sits flat and does not lift when you let go."],
    },
    {
      id: "flash-xiao",
      order: 2,
      action: "connect",
      label: "Flash and pair the loose board",
      instruction:
        "Plug the data cable into the small XIAO, not into the larger USB-C port. Flash, pair and try one question now, while BOOT is easy to reach. Then unplug the board.",
      componentIds: ["data-cable", "board"],
      partIds: ["usb-plug", "usb-lead", "xiao-usb-c", "xiao-boot"],
      edgeIds: ["usb-mate"],
      stateId: "step-flash",
      checks: ["The text reply appears in the Muse app.", "The board is unplugged before you continue."],
    },
    {
      id: "build-case",
      order: 3,
      action: "fasten",
      label: "Build the case around the speaker",
      instruction:
        "Set the speaker on its two foam pads on the bottom plate and pass its lead through the slot in the top plate. Stand the four walls in the slots, then join the plates with the four 60 mm studs and eight M3 screws. Tape the four outer panels over the walls.",
      componentIds: ["case", "speaker"],
      // The case is the whole picture here, so only the speaker it closes around is highlighted.
      partIds: ids(speaker),
      edgeIds: [],
      stateId: "step-case",
      checks: ["The cone has room to move.", "No panel bends when the screws are snug."],
    },
    {
      id: "fit-small-plate",
      order: 4,
      action: "place",
      label: "Fit the feet and small plate",
      instruction:
        "Fit the four feet under the case. Fix the four 10 mm studs to the small plate from below with M2 screws. Bring the speaker lead up through the slot, then rest the plate on the two foam blocks.",
      componentIds: ["deck", "case"],
      partIds: ids(deck),
      edgeIds: ["foam-rest"],
      stateId: "step-plate",
      checks: ["All four feet touch the table and the small plate sits level."],
    },
    {
      id: "connect-speaker",
      order: 5,
      action: "connect",
      label: "Connect the speaker",
      instruction:
        "Hold the unplugged board over the small plate with the microphones up and the XIAO underneath. Push the keyed plug into the SPK socket on the underside. Lay the antenna on the small plate.",
      componentIds: ["board", "speaker"],
      partIds: ["speaker-plug", "speaker-lead"],
      edgeIds: ["speaker-mate"],
      stateId: "step-speaker",
      checks: ["The plug went in without force.", "Nothing is plugged into either USB-C port."],
    },
    {
      id: "fix-board",
      order: 6,
      action: "fasten",
      label: "Fix the microphone board",
      instruction:
        "Lower the board onto the four studs, microphones up. Fix it gently with two M2 × 6 screws through its two holes.",
      componentIds: ["board-screws", "board"],
      partIds: ids(screws),
      edgeIds: ["board-fit"],
      stateId: "step-fix",
      checks: ["Both microphones and both USB-C ports are clear."],
    },
    {
      id: "connect-power",
      order: 7,
      action: "connect",
      label: "Reconnect the XIAO",
      instruction:
        "Plug the cable back into the XIAO and leave some slack. BOOT is now underneath. Reach it from the XIAO's USB-C end with a thin plastic or wooden stick, never metal.",
      componentIds: ["data-cable", "board"],
      partIds: ["usb-plug", "usb-lead", "xiao-usb-c"],
      edgeIds: ["usb-mate"],
      stateId: "step-power",
      checks: ["The question test still works."],
    },
  ],
  states: [
    { id: "assembled", label: "Assembled", mode: "assembled", components: {}, edgeIds: [], view: [0.75, 0.42, 1.3] },
    {
      id: "exploded",
      label: "All parts in order",
      mode: "build",
      components: Object.fromEntries(components.map(({ id }) => [id, apart])),
      edgeIds: [],
      view: [0.8, 0.4, 1.3],
    },
    {
      id: "step-antenna",
      label: "Attach the Wi-Fi antenna",
      mode: "build",
      components: { ...bench, board: seated, antenna: focus, "data-cable": later },
      edgeIds: ["antenna-mate"],
      flip: true,
      view: [0.15, 1.1, 0.6],
    },
    {
      id: "step-flash",
      label: "Flash and pair the loose board",
      mode: "build",
      components: { ...bench, board: seated, antenna: seated, "data-cable": focus },
      edgeIds: ["usb-mate"],
      flip: true,
      view: [0.35, 1.1, 0.8],
    },
    {
      id: "step-case",
      label: "Build the case around the speaker",
      mode: "build",
      components: { board: later, antenna: later, speaker: seated, case: { explode: 0.6, emphasis: "context" }, deck: later, "board-screws": later, "data-cable": later },
      edgeIds: [],
      view: [0.95, 0.62, 1.2],
    },
    {
      id: "step-plate",
      label: "Fit the feet and small plate",
      mode: "build",
      components: { board: later, antenna: later, deck: focus, "board-screws": later, "data-cable": later },
      edgeIds: ["foam-rest"],
      view: [0.7, 0.6, 1.3],
    },
    {
      id: "step-speaker",
      label: "Connect the speaker",
      mode: "build",
      components: {
        board: { explode: 0.26, emphasis: "context" },
        antenna: { explode: 0.26, emphasis: "context" },
        "board-screws": later,
        "data-cable": later,
      },
      edgeIds: ["speaker-mate"],
      view: [-0.95, 0.02, 1.1],
    },
    {
      id: "step-fix",
      label: "Fix the microphone board",
      mode: "build",
      components: { "board-screws": focus, "data-cable": later },
      edgeIds: ["board-fit"],
      view: [0.3, 0.95, 1],
    },
    {
      id: "step-power",
      label: "Reconnect the XIAO",
      mode: "build",
      components: { "data-cable": focus },
      edgeIds: ["usb-mate"],
      view: [1.1, 0.35, 1.1],
    },
    {
      id: "connections",
      label: "Connections and agent flow",
      mode: "connections",
      components: {
        board: { explode: 0.3, emphasis: "context" },
        antenna: { explode: 0.3, emphasis: "context" },
        "board-screws": { explode: 0.4, emphasis: "context" },
        "data-cable": { explode: 0.3, emphasis: "context" },
      },
      edgeIds: ["usb-mate", "speaker-mate", "antenna-mate", "board-fit"],
      view: [0.7, 0.05, 1.3],
    },
  ],
  modes: [
    { id: "assembled", label: "Assembled", stateIds: ["assembled"] },
    {
      id: "build",
      label: "Guided build",
      stateIds: [
        "exploded",
        "step-antenna",
        "step-flash",
        "step-case",
        "step-plate",
        "step-speaker",
        "step-fix",
        "step-power",
      ],
    },
    { id: "connections", label: "Connections & agent flow", stateIds: ["connections"] },
  ],
  film: {
    durationSeconds: 12.4,
    // Back together in the order of the drawing: case, small plate, board, cable.
    keyframes: [
      { at: 0, stateId: "assembled" },
      { at: 3.15, stateId: "assembled" },
      { at: 4.45, stateId: "exploded", intensity: 0.86 },
      { at: 7.4, stateId: "exploded", intensity: 0.86 },
      { at: 8.5, stateId: "step-plate", intensity: 0.86 },
      { at: 9.4, stateId: "step-fix", intensity: 0.86 },
      { at: 10.15, stateId: "step-power" },
      { at: 12.4, stateId: "assembled" },
    ],
  },
  evidence: {
    render: "concept-render",
    physical: "not-built",
    statement:
      "Hackshop has not built this kit yet. The order follows Seeed's drawing, but fit, antenna placement and Muse speaker playback are unverified on real hardware.",
  },
};

/** The reSpeaker voice node as a validated assembly package, in Seeed's build order. */
export const RESPEAKER_VOICE_NODE_PACKAGE: AssemblyPackage = assertAssemblyPackage(pkg);
