/**
 * What the 3D viewer shows at each step of the four guides that share lab.js.
 *
 * A part is named by its group in model.bin, or by "#name" for one part ("#pt-23" also takes in
 * "pt-23-0", "pt-23-1" and so on). Each view can set:
 *   show   the parts on screen
 *   fit    the parts to frame, when that is less than everything shown
 *   dir    the direction to look from, Z up
 *   room   extra space around the framed parts, 1 is none
 *   pose   parts that lie somewhere else than in the finished build, moved in mm and turned in degrees
 *   flip   turn the whole model upside down
 *   note   a few words for the label, when the picture needs explaining
 * "apart" is how far each part moves when the reader presses Separate. New parts arrive from there.
 */
const board = ["board", "xiao", "antenna"];
const loose = [...board, "antenna-loose"];
const shell = [
  "bottom",
  "m3-studs",
  "pads",
  "driver",
  "wall-front",
  "wall-back",
  "wall-left",
  "wall-right",
  "panel-front",
  "panel-back",
  "panel-left",
  "panel-right",
  "top",
  "lead",
];
const deck = [...shell, "feet", "blocks", "small-plate"];
const seated = [...deck, ...board, "antenna-seated"];

const voice = {
  all: { show: [...seated, "screws", "plinth"], dir: [0.58, -1.35, 0.73] },
  simulate: { show: [...seated, "screws", "plinth"] },
  steps: {
    2: { show: ["plinth"], dir: [0.4, -0.9, 1.9] },
    3: { show: loose, fit: board, flip: true, dir: [0.18, -0.6, 1.4], room: 1.1, note: "XIAO side up" },
    4: { show: [...loose, "usb"], fit: loose, flip: true, dir: [0.5, -0.7, 1.05], room: 1.15, note: "XIAO side up" },
    5: {
      show: [...loose, "usb"],
      fit: ["xiao"],
      flip: true,
      dir: [-0.5, 0, 1.5],
      room: 1.35,
      note: "BOOT is orange here",
    },
    6: { show: shell, dir: [0.62, -1.35, 0.62] },
    7: { show: deck, dir: [0.62, -1.35, 0.8] },
    8: {
      show: seated,
      fit: [...board, "small-plate", "lead"],
      dir: [-1.1, -1, 0.3],
      note: "SPK socket is underneath",
    },
    9: { show: [...seated, "screws"], fit: [...board, "small-plate", "screws"], dir: [0.18, -0.62, 1.3], room: 1.1 },
    10: { show: [...seated, "screws", "plinth", "usb"], fit: [...seated, "plinth"], dir: [1.2, -1.15, 0.5] },
  },
  apart: {
    feet: [0, 0, 14],
    bottom: [0, 0, 24],
    pads: [0, 0, 32],
    "m3-studs": [0, 0, 40],
    driver: [0, 0, 44],
    "wall-front": [0, -40, 40],
    "panel-front": [0, -66, 40],
    "wall-back": [0, 40, 40],
    "panel-back": [0, 66, 40],
    "wall-left": [-30, 0, 40],
    "panel-left": [-54, 0, 40],
    "wall-right": [30, 0, 40],
    "panel-right": [54, 0, 40],
    top: [0, 0, 64],
    lead: [0, 0, 100],
    blocks: [0, 0, 76],
    "small-plate": [0, 0, 88],
    board: [0, 0, 122],
    xiao: [0, 0, 108],
    antenna: [0, 0, 96],
    "antenna-seated": [0, 0, 96],
    "antenna-loose": [0, 0, 122],
    usb: [46, 0, 0],
    screws: [0, 0, 146],
  },
};

// Waveshare's STEP numbers its parts. 23 is the Pi, 22 the driver board, 0 and 1 the two servos.
const pt = (...n) => n.map((i) => "#pt-" + i);
const lower = pt(13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32);
const base = [...lower, ...pt(0, 3, 7, 8, 9, 10, 11, 12)];
const rigged = ["base", "pan", "tilt"];
const stand = ["tower", "target"];
// The stand 400 mm in front of the lens, as steps 9 and 10 ask.
const ahead = { tower: { move: [126, -354, 0] }, target: { move: [126, -354, 0] } };

const tracking = {
  all: { show: [...rigged, ...stand], dir: [0.52, -1.2, 0.57] },
  simulate: { show: [...rigged, ...stand] },
  steps: {
    2: { show: stand, dir: [0.52, -1.2, 0.57] },
    3: { show: lower, dir: [-1, 1.6, 0.8], room: 1.05 },
    4: { show: base, dir: [0.62, -1.2, 0.5] },
    5: { show: rigged, fit: ["tilt", "pan"], dir: [0.62, -1.2, 0.35], room: 1.1 },
    6: { show: rigged, dir: [-1, 1.6, 0.7] },
    7: { show: rigged, dir: [0.4, -1.3, 0.45] },
    8: { show: rigged, dir: [-1, 1.6, 0.7] },
    9: { show: [...rigged, ...stand], pose: ahead, dir: [1, -0.62, 0.55], note: "Stand 400 mm away" },
    10: { show: [...rigged, ...stand], pose: ahead, dir: [0.75, 0.9, 0.6], note: "Stand 400 mm away" },
  },
  apart: {
    "#pt-13": [0, 0, 26],
    "#pt-15": [0, 0, 26],
    "#pt-16": [0, 0, 26],
    "#pt-17": [0, 0, 26],
    "#pt-0": [0, 0, 46],
    "#pt-7": [0, 0, 62],
    "#pt-8": [0, 0, 40],
    "#pt-9": [0, 0, 40],
    "#pt-10": [0, 0, 40],
    "#pt-11": [0, 0, 40],
    "#pt-12": [0, 0, 78],
    "#pt-3": [0, 0, 100],
    pan: [0, 0, 118],
    tilt: [0, 0, 140],
    target: [0, 0, 48],
  },
};

const wet = ["pot", "reservoir", "tray", "dock"];
const plumbed = [...wet, "probe", "controller", "cable", "hoses", "fork"];
const plant = {
  all: { show: plumbed, dir: [0.35, -1, 0.52] },
  simulate: { show: plumbed, dir: [0.35, -1, 0.52] },
  steps: {
    2: {
      show: ["dock", "fork"],
      pose: { fork: { turn: [-90, 0, 0], move: [80, -142, -26] } },
      dir: [0.35, -0.9, 1.3],
    },
    3: { show: wet, dir: [0.35, -1, 0.62] },
    4: { show: [...wet, "probe"], dir: [0.45, -1, 0.5] },
    5: { show: ["controller"], dir: [0.22, -0.67, 1.3], room: 1.15 },
    6: { show: [...wet, "probe", "controller", "cable"], fit: ["probe", "controller", "cable", "dock"], dir: [0.5, -1, 0.6] },
    7: { show: plumbed, fit: ["fork", "hoses", "pot"], dir: [0.1, -1, 0.42], note: "Test into the cup first" },
    8: { show: plumbed, fit: ["reservoir", "hoses", "probe"], dir: [-0.12, -1, 0.42], note: "Outlet goes to the test cup" },
    9: { show: plumbed, fit: ["pot", "probe", "controller"], dir: [0.5, -1, 0.55], note: "Outlet goes to the test cup" },
    10: { show: plumbed, dir: [0.35, -1, 0.52] },
  },
  apart: {
    probe: [0, 0, 88],
    controller: [0, 0, 64],
    hoses: [0, 0, 121],
    cable: [0, 0, 83],
    fork: [0, 0, 50],
  },
};

const frame = ["base", "rotor"];
const driven = [...frame, "drive", "pi"];
const scanner = {
  all: { show: [...driven, "optics", "case", "filter", "platter", "gauge"], dir: [-0.46, -1, 0.3] },
  simulate: { show: [...driven, "optics", "case", "filter", "platter", "gauge"], dir: [-0.46, -1, 0.3] },
  steps: {
    2: { show: ["gauge"], dir: [-0.46, -1, 0.5], room: 1.5 },
    3: { show: frame, dir: [-0.46, -1, 0.35] },
    4: { show: [...frame, "drive"], dir: [0.1, -1, 0.45] },
    5: { show: driven, fit: ["base", "pi"], dir: [-0.46, -1, 0.35] },
    6: { show: [...driven, "optics"], fit: ["optics"], dir: [-1, -0.58, 0.29] },
    7: { show: [...driven, "optics", "case"], fit: ["base", "pi", "case"], dir: [-0.46, -1, 0.35] },
    8: { show: [...driven, "optics", "case", "filter"], fit: ["filter", "optics"], dir: [-1, -0.58, 0.29] },
    9: { show: [...driven, "optics", "case", "filter", "platter", "gauge"], dir: [-0.46, -1, 0.3] },
    10: { show: ["platter", "gauge"], fit: ["gauge"], dir: [-0.46, -1, 0.5], room: 1.7 },
  },
  apart: {
    gauge: [0, 0, 120],
    platter: [0, 0, 75],
    filter: [0, 0, 83],
    optics: [0, 0, 48],
    rotor: [0, 0, 42],
    drive: [0, 0, 30],
    pi: [0, -30, 0],
    "#Back plate": [0, 58, 25],
    case: [0, -58, 25],
  },
};

export const guideSteps = {
  "voice-assistant": voice,
  "tracking-camera": tracking,
  "3d-scanner": scanner,
  "plant-caretaker": plant,
};

/** True when a name from the tables above picks this part. */
export function picks(name, part) {
  if (name[0] !== "#") return part.group === name;
  const id = name.slice(1);
  return part.name === id || part.name.startsWith(id + "-");
}

/** The view for a step. Step 1 and the overview show the finished build. */
export function viewOf(guide, mode, step) {
  return mode === "simulate" ? guide.simulate : guide.steps[step] || guide.all;
}
