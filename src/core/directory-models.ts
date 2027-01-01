import type { DirectoryEntry } from "./directory.js";

// Use the published model labels, never a fuzzy name or a display diameter.
// See each entry's manufacturer docs and the Muse SDK esp32/devices/README.md.
export const waveshareModels = [
  { deviceId: "waveshare-esp32-s3-touch-amoled-1-75c", suffix: "1.75C", memory: 32, target: "s3" },
  { deviceId: "waveshare-esp32-s3-touch-amoled-1-75", suffix: "1.75", memory: 16, target: "s3n" },
] as const;

const [withC, plain] = waveshareModels;
const s3 = "m5stack-sticks3";
const plus2 = "m5stack-stickc-plus2";
type Identification = { marking: string; note: { en: string; ja: string }; alternate?: string };

const checks = new Map<string, Identification>([
  [withC.deviceId, {
    marking: withC.suffix, alternate: plain.deviceId,
    note: {
      en: `The 1.75C profile requires the final C (${withC.memory} MB flash). Do not use the 1.75C profile on a 1.75.`,
      ja: `末尾にCが付く1.75C（フラッシュ${withC.memory} MB）用です。1.75に1.75C用の設定を使わないでください。`,
    },
  }],
  [plain.deviceId, {
    marking: plain.suffix, alternate: withC.deviceId,
    note: {
      en: `The 1.75 has no final C (${plain.memory} MB flash). Do not use the 1.75C profile on a 1.75.`,
      ja: `末尾にCが付かない1.75（フラッシュ${plain.memory} MB）用です。1.75に1.75C用の設定を使わないでください。`,
    },
  }],
  [s3, {
    marking: "StickS3 (K150)", alternate: plus2,
    note: {
      en: "K150 identifies the StickS3 with an ESP32-S3.",
      ja: "型番K150は、ESP32-S3を搭載したStickS3です。",
    },
  }],
  [plus2, {
    marking: "StickC Plus2 (K016-P2)", alternate: s3,
    note: {
      en: "K016-P2 identifies the StickC Plus2 with a classic ESP32.",
      ja: "型番K016-P2は、ESP32-PICO-V3-02を搭載したStickC Plus2です。",
    },
  }],
  ["raspberry-pi-zero-2w", {
    marking: "Zero 2 W",
    note: {
      en: "Look for Zero 2 W on the board. The older Zero W has a similar connector layout.",
      ja: "基板の「Zero 2 W」の印字を確認してください。旧型のZero Wも端子の配置が似ています。",
    },
  }],
  ["raspberry-pi-4b", {
    marking: "Raspberry Pi 4 Model B",
    note: {
      en: "Read the Raspberry Pi 4 Model B marking. A USB-C power socket alone cannot distinguish the 4B from the Pi 5.",
      ja: "基板の「Raspberry Pi 4 Model B」の印字を確認してください。USB-C電源端子だけではPi 5と区別できません。",
    },
  }],
  ["raspberry-pi-5", {
    marking: "Raspberry Pi 5",
    note: {
      en: "Look for Raspberry Pi 5 on the board. The 4B also has USB-C power and two micro HDMI ports.",
      ja: "基板の「Raspberry Pi 5」の印字を確認してください。4BにもUSB-C電源端子とマイクロHDMI端子が2つあります。",
    },
  }],
  ["m5stack-cardputer-adv", {
    marking: "K132-ADV", alternate: "m5stack-cardputer-v1-1",
    note: {
      en: "Check the label for K132-ADV. K132-V11 uses a separate Muse target and has a reference profile here.",
      ja: "型番K132-ADVを確認します。K132-V11はMuseのビルド対象が異なり、こちらでは機種情報のみを掲載しています。",
    },
  }],
  ["m5stack-stackchan", {
    marking: "K151",
    note: {
      en: "Look for the K151 Stack-Chan kit with the CoreS3 and a motorized base. A standalone CoreS3 has no pan or tilt axis.",
      ja: "K151はCoreS3と可動台座を組み合わせたスタックチャンのキットです。CoreS3単体では首振り動作はできません。",
    },
  }],
  ["m5stack-stopwatch", {
    marking: "StopWatch (C152)",
    note: {
      en: "The M5Stack StopWatch (C152) has a touchscreen and two programmable physical buttons.",
      ja: "M5Stack StopWatch（C152）にはタッチ画面と、機能を割り当てられる物理ボタンが2つあります。",
    },
  }],
]);

/** Give a reader holding a different board its exact profile, never another board's example. */
export function directoryModelCheck(entry: DirectoryEntry, find: (id: string) => DirectoryEntry | undefined) {
  const match = checks.get(entry.id);
  if (!match || entry.support !== "build") return null;
  const alternate = match.alternate && find(match.alternate);
  const other = alternate && (alternate.id === "m5stack-cardputer-v1-1" ? { marking: "K132-V11" } : checks.get(alternate.id));
  return {
    marking: match.marking, note: match.note,
    current: {
      id: entry.id, marking: match.marking,
      profile: entry.urls.profile, profile_ja: entry.urls.profileJa,
    },
    other: alternate && other ? {
      id: alternate.id, marking: other.marking,
      profile: alternate.urls.profile, profile_ja: alternate.urls.profileJa,
    } : null,
  };
}
