import type { lessonBoards } from "@/lib/lessons/paths";

// Coordinates reference Hackshop's own 960 × 720 posters. The first point is
// the button, the second is the connector. Crops use centre x, centre y, width.
// Connector roles checked 2027-01-01 against the three product pages below and
// https://www.raspberrypi.com/documentation/computers/getting-started.html
export const connectorGuide = "https://www.raspberrypi.com/documentation/computers/getting-started.html";
export const letters = ["A", "B", "C"] as const;
const sequence = ["power", "display", "usb"] as const;
type Pair = { en: string; ja: string };
export type PiId = typeof lessonBoards["raspberry-pi"][number];
type Port = {
  part: string;
  role: typeof sequence[number];
  pin: [number, number, number, number];
  crop: [number, number, number];
  name: Pair;
  position: Pair;
  detail: Pair;
  clue: Pair;
  hint: Pair;
};
export type PiBoard = {
  id: PiId;
  name: string;
  short: string;
  identify: Pair;
  official: string;
  ports: [Port, Port, Port];
};

function largerPorts(model: 4 | 5): PiBoard["ports"] {
  return [
    {
      part: "usb-c-power", role: "power",
      pin: model === 5 ? [93, 532, 136, 380] : [93, 502, 122, 359],
      crop: model === 5 ? [150, 364, 165] : [139, 344, 156],
      name: { en: "USB-C power", ja: "USB-C電源" },
      position: { en: "Oval socket on the left, beside two smaller sockets", ja: "小さな端子が2つ並ぶ左側の、楕円形の端子" },
      detail: {
        en: "The USB-C power input sits beside the two display connectors.",
        ja: "電源端子はUSB-Cです。2つ並ぶ映像端子の隣にあります。",
      },
      clue: {
        en: "Find two identical sockets. The one beside them has rounded ends.",
        ja: "同じ形の端子が2つ。その隣に両端が丸い端子があります。",
      },
      hint: { en: "Look for the single oval socket.", ja: "楕円形の端子を探しましょう。" },
    },
    {
      part: "hdmi-0", role: "display",
      pin: model === 5 ? [298, 598, 225, 435] : [282, 585, 216, 410],
      crop: model === 5 ? [239, 415, 146] : [230, 398, 147],
      name: { en: "Micro HDMI", ja: "マイクロHDMI" },
      position: { en: "First small socket in a matching pair", ja: "同じ形で並んだ小さな端子の1つ目" },
      detail: {
        en: "This is one of two micro HDMI display outputs. The Zero 2 W uses a larger mini HDMI socket.",
        ja: "2つあるマイクロHDMI映像出力の1つです。Zero 2 Wはひと回り大きいミニHDMI端子を使います。",
      },
      clue: {
        en: "The two display outputs look alike. Only one has a letter in this illustration.",
        ja: "映像端子は同じ形のものが2つ。図で印が付いているのはそのうち1つです。",
      },
      hint: { en: "Look for the pair next to USB-C.", ja: "USB-Cの隣にある、同じ形の端子を探してください。" },
    },
    {
      part: "usb3", role: "usb",
      pin: model === 5 ? [864, 612, 782, 469] : [866, 590, 782, 447],
      crop: model === 5 ? [796, 453, 246] : [797, 439, 232],
      name: { en: "USB Type-A", ja: "USB Type-A" },
      position: { en: "Stacked rectangular ports on the right", ja: "右端にある上下2段の長方形の端子" },
      detail: {
        en: "A USB keyboard fits these Type-A sockets. The other pair of Type-A sockets works too.",
        ja: "USBキーボードをつなげるType-A端子です。基板上のほかのType-A端子も使えます。",
      },
      clue: {
        en: "A keyboard with a USB-A plug needs a full-size rectangular socket.",
        ja: "キーボードのUSB-Aプラグが入る、長方形の端子を探してください。",
      },
      hint: { en: "Look for the stack of full-size USB sockets.", ja: "上下に並んだ大きいUSB端子を探してください。" },
    },
  ];
}

export const piBoards: readonly PiBoard[] = [
  {
    id: "raspberry-pi-zero-2w", name: "Raspberry Pi Zero 2 W", short: "Zero 2 W",
    official: "https://www.raspberrypi.com/products/raspberry-pi-zero-2-w/",
    identify: {
      en: "Check for “Zero 2 W” on your board. The older Zero W has a similar layout.",
      ja: "基板の型番が「Zero 2 W」か確認しましょう。旧型のZero Wもよく似た配置です。",
    },
    ports: [
      {
        part: "mini-hdmi", role: "display", pin: [154, 530, 178, 366], crop: [182, 347, 235],
        name: { en: "Mini HDMI", ja: "ミニHDMI" },
        position: { en: "Wide connector on the left", ja: "左側の幅の広い端子" },
        detail: {
          en: "The wide mini HDMI socket carries the picture to a monitor.",
          ja: "幅の広いミニHDMI端子からディスプレイに映像を送ります。",
        },
        clue: { en: "One socket is much wider than the pair beside it.", ja: "隣の2つより幅の広い端子があります。" },
        hint: { en: "Look for the wide socket on the left.", ja: "左端にある、幅の広い端子を探してください。" },
      },
      {
        part: "usb-otg", role: "usb", pin: [447, 607, 520, 469], crop: [518, 440, 205],
        name: { en: "Micro USB OTG", ja: "マイクロUSB（OTG）" },
        position: { en: "Middle connector near the USB marking", ja: "中央のUSBと書かれた端子" },
        detail: {
          en: "This is the USB data port. Plug in a keyboard here with an OTG adapter.",
          ja: "データ用のUSB端子です。OTGアダプターを介してキーボードを接続できます。",
        },
        clue: { en: "A USB keyboard needs a data connection.", ja: "USBキーボードにはデータ通信用の端子が必要です。" },
        hint: { en: "Look for the small socket marked USB.", ja: "USBと書かれた小さな端子を探してください。" },
      },
      {
        part: "usb-power", role: "power", pin: [769, 614, 677, 518], crop: [671, 473, 205],
        name: { en: "Micro USB power", ja: "マイクロUSB電源" },
        position: { en: "Small connector near the PWR IN marking", ja: "PWR INと書かれた小さな端子" },
        detail: {
          en: "PWR IN marks the dedicated power input. The other small socket is for USB accessories.",
          ja: "PWR INが電源専用の端子です。もう一方の小さな端子はUSB機器用です。",
        },
        clue: {
          en: "Two ports have the same shape. Check the lettering on the board.",
          ja: "同じ形の端子が2つあります。基板の印字に注目しましょう。",
        },
        hint: { en: "Look for PWR IN beside the other small socket.", ja: "もう一方の小さな端子のそばにある「PWR IN」を探してください。" },
      },
    ],
  },
  {
    id: "raspberry-pi-4b", name: "Raspberry Pi 4 Model B", short: "Pi 4B",
    official: "https://www.raspberrypi.com/products/raspberry-pi-4-model-b/",
    identify: {
      en: "Check for “Raspberry Pi 4 Model B” printed near the long row of pins.",
      ja: "長いピン列のそばに「Raspberry Pi 4 Model B」と書かれているか確認しましょう。",
    },
    ports: largerPorts(4),
  },
  {
    id: "raspberry-pi-5", name: "Raspberry Pi 5", short: "Pi 5",
    official: "https://www.raspberrypi.com/products/raspberry-pi-5/",
    identify: {
      en: "Look for “Raspberry Pi 5” near the long row of pins. The power plug alone cannot identify the model.",
      ja: "長いピン列のそばに「Raspberry Pi 5」と書かれているか確認しましょう。電源端子の形だけでは機種を判別できません。",
    },
    ports: largerPorts(5),
  },
];

export const piBoard = (id: string) => piBoards.find(board => board.id === id) ?? piBoards[0];

export type PiStep = { round: number; pin: number | null; revealed: boolean };
export const firstStep: PiStep = { round: 0, pin: null, revealed: false };

export function piQuestion(board: PiBoard, step: PiStep) {
  const done = step.round === sequence.length;
  const correct = board.ports.findIndex(port => port.role === sequence[step.round]);
  const chosen = step.pin === null ? null : board.ports[step.pin];
  const kind = done ? "complete" : !chosen ? "start" : step.pin === correct ? "right" : "retry";
  return { done, kind, chosen, correct, locked: done || kind === "right" };
}

export function choosePort(board: PiBoard, step: PiStep, pin: number | "reveal"): PiStep {
  const { locked, correct } = piQuestion(board, step);
  if (locked || (pin !== "reveal" && (!Number.isInteger(pin) || !board.ports[pin]))) return step;
  return { round: step.round, pin: pin === "reveal" ? correct : pin, revealed: pin === "reveal" };
}

export function nextPort(board: PiBoard, step: PiStep): PiStep {
  if (piQuestion(board, step).kind !== "right") return step;
  return { ...firstStep, round: step.round + 1 };
}

// Do not let another app's storage or malformed session state become a
// destination, an answer or a telemetry field. Save only fixed choices per tab.
function key(id: PiId) { return "hackshop:pi-ports:v1:" + id; }

export function readStep(board: PiBoard): PiStep {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(key(board.id)) ?? "null");
    if (!Array.isArray(value) || value.length !== 3) return firstStep;
    const [round, pin, revealed] = value;
    if (![0, 1, 2, 3].includes(round) || ![null, 0, 1, 2].includes(pin) || typeof revealed !== "boolean") return firstStep;
    const step = { round, pin, revealed };
    if (round === 3 && pin !== null) return firstStep;
    if (revealed && piQuestion(board, step).kind !== "right") return firstStep;
    return step;
  } catch {
    return firstStep;
  }
}

export function saveStep(board: PiBoard, { round, pin, revealed }: PiStep) {
  try {
    window.sessionStorage.setItem(key(board.id), JSON.stringify([round, pin, revealed]));
  } catch {
    // The practice still works in memory if session storage is disabled.
  }
}

// The illustrated connector is also tappable. On very small screens nearby
// sockets can fall inside the same hit area, so take only the closest one.
export function portAt(board: PiBoard, width: number, height: number, x: number, y: number) {
  if (width <= 0 || height <= 0) return -1;
  const distances = board.ports.map(({ pin: [, , px, py] }) =>
    Math.hypot(x - width * px / 960, y - height * py / 720));
  const best = Math.min(...distances);
  return best <= Math.max(20, width * .05) ? distances.indexOf(best) : -1;
}
