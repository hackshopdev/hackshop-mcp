// "Start here": the next step offered near the top (and again at the end) of
// the pages people reach from search. Each option starts a build, which saves
// a parts list and a step checklist. Prices are not written here: the
// component reads them from the catalog and the checked Japanese shops.
import type { UsesLocale } from "./uses/analytics";

type Text = Record<UsesLocale, string>;

export interface StartOption {
  deviceId: string;
  name: string;
  note: Text;
  /** Offered to people who already have it, so its price is left out. */
  owned?: boolean;
}

export interface StartHereCopy {
  heading: Text;
  intro: Text;
  options: StartOption[];
  /** A page or an in-page heading, for readers who are not ready to start. English form of the path. */
  link?: { href: string; jaHref?: string; label: Text };
  /** Shown only after the article, for readers who came with another question. */
  endOnly?: boolean;
}

const ZERO_2W: StartOption = {
  deviceId: "raspberry-pi-zero-2w",
  name: "Raspberry Pi Zero 2 W",
  note: { en: "Cheapest and smallest. Fine for shell and file jobs.", ja: "いちばん小さく安価。シェル操作やファイル作業に。" },
};
const PI_4: StartOption = {
  deviceId: "raspberry-pi-4b",
  name: "Raspberry Pi 4",
  note: { en: "Already have one? It works as it is.", ja: "手元にあれば、そのまま使えます。" },
  owned: true,
};
const PI_5: StartOption = {
  deviceId: "raspberry-pi-5",
  name: "Raspberry Pi 5",
  note: { en: "Room to run apps such as Home Assistant.", ja: "Home Assistantなどのアプリも動かしたい人に。" },
};
const WAVESHARE: StartOption = {
  deviceId: "waveshare-esp32-s3-touch-amoled-1-75c",
  name: "Waveshare AMOLED 1.75C",
  note: { en: "Round touch screen in an aluminum case. Beginner level.", ja: "アルミケース入りの丸いタッチ画面。初心者向け。" },
};
const WATCHER: StartOption = {
  deviceId: "seeed-sensecap-watcher",
  name: "SenseCAP Watcher",
  note: { en: "Round screen, wheel and speaker. Back up one partition first.", ja: "丸い画面、ホイール、スピーカー付き。書き込み前にバックアップが必要です。" },
};
const AIPI: StartOption = {
  deviceId: "aipi-lite",
  name: "AIPI Lite",
  note: { en: "Palm-size, with a battery. Beginner level.", ja: "電池付きの手のひらサイズ。初心者向け。" },
};
const STICKS3: StartOption = {
  deviceId: "m5stack-sticks3",
  name: "M5Stack StickS3",
  note: { en: "Hold a button and talk. Pocket size.", ja: "ボタンを押して話す、ポケットサイズ。" },
};
const STACKCHAN: StartOption = {
  deviceId: "m5stack-stackchan",
  name: "M5Stack StackChan",
  note: { en: "A desk robot that moves its head as you talk.", ja: "話すと首が動く、机に置くロボット。" },
};
const STOPWATCH: StartOption = {
  deviceId: "m5stack-stopwatch",
  name: "M5Stack StopWatch",
  note: { en: "Round touch screen with three buttons.", ja: "丸いタッチ画面と3つのボタン付き。" },
};
const CORES3: StartOption = {
  deviceId: "m5stack-cores3",
  name: "M5Stack CoreS3",
  note: { en: "Touch screen, speaker and mics for your desk. Beginner level.", ja: "机に置けるタッチ画面、スピーカー、マイク。初心者向け。" },
};
const E1001: StartOption = {
  deviceId: "seeed-reterminal-e1001",
  name: "reTerminal E1001",
  note: { en: "7.5-inch black and white e-paper.", ja: "7.5インチの白黒電子ペーパー。" },
};
const E1002: StartOption = {
  deviceId: "seeed-reterminal-e1002",
  name: "reTerminal E1002",
  note: { en: "7.3-inch color e-paper.", ja: "7.3インチのカラー電子ペーパー。" },
};

const INTRO: Text = {
  en: "Starting opens a parts list and a step-by-step checklist. Free, no account needed.",
  ja: "部品リストと手順のチェックリストが開きます。無料、登録は不要です。",
};
const PICK_BOARD = {
  href: "/tools/muse-board-picker",
  label: { en: "Not sure? Pick a board in 30 seconds", ja: "迷ったら、30秒でボードを選ぶ" },
};

/** Keyed by the English path without its language prefix. */
export const START_HERE: Readonly<Record<string, StartHereCopy>> = {
  "/resources/muse-on-a-raspberry-pi": {
    heading: { en: "Which Raspberry Pi will you use?", ja: "どのRaspberry Piで始めますか？" },
    intro: INTRO,
    options: [ZERO_2W, PI_4, PI_5],
    link: { href: "#setup", label: { en: "Just read the setup steps", ja: "先にセットアップ手順を読む" } },
  },
  "/resources/best-muse-gadget-setups": {
    heading: { en: "Ready to build one?", ja: "どれから作りますか？" },
    intro: INTRO,
    options: [WAVESHARE, STICKS3, ZERO_2W],
    link: PICK_BOARD,
  },
  "/resources/muse-desk-companion-watcher-vs-waveshare-vs-aipi": {
    heading: { en: "Know which one you want?", ja: "どれで始めますか？" },
    intro: INTRO,
    options: [WAVESHARE, WATCHER, AIPI],
    link: PICK_BOARD,
  },
  "/resources/muse-family-calendar-e-paper": {
    heading: { en: "Which screen will you use?", ja: "どちらの画面で始めますか？" },
    intro: INTRO,
    options: [E1001, E1002],
    link: { href: "/uses/fridge-calendar", label: { en: "See the fridge calendar project", ja: "冷蔵庫カレンダーのプロジェクトを見る" } },
  },
  // Japanese only. People arrive worried about batteries, so it is offered after the answer, not before it.
  "/resources/muse-battery-shouhi": {
    endOnly: true,
    heading: { en: "Muse without a battery to worry about", ja: "電池を気にせずMuseを使うなら" },
    intro: {
      en: "These run from a wall charger. Starting opens a parts list and a checklist.",
      ja: "USBで給電したまま使える端末を自作できます。始めると、部品リストと手順のチェックリストが開きます。無料、登録は不要です。",
    },
    options: [CORES3, ZERO_2W],
  },
  // Japanese only.
  "/resources/muse-gadgets-hajimekata": {
    heading: { en: "Pick your first board", ja: "最初のボードを選んで始める" },
    intro: INTRO,
    options: [WAVESHARE, STICKS3, ZERO_2W],
    link: { href: "/tools/does-my-board-run-muse", label: { en: "Check a board you already have", ja: "手持ちのボードで使えるか調べる" } },
  },
  // Keep the Cardputer's experimental support, backup and recovery instructions first.
  "/resources/cardputer-adv-muse": {
    endOnly: true,
    heading: { en: "Keep the Cardputer ADV checklist", ja: "Cardputer ADVの手順を保存する" },
    intro: {
      en: "Review the experimental support and recovery instructions before writing firmware.",
      ja: "実験的な対応です。書き込む前に元のファームウェアを保存し、復旧手順を確認してください。",
    },
    options: [{
      deviceId: "m5stack-cardputer-adv", name: "M5Stack Cardputer ADV", owned: true,
      note: { en: "Save a parts list and checklist in this browser.", ja: "部品表とチェックリストをこのブラウザーに保存します。" },
    }],
    link: { href: "#backup", label: { en: "Review the backup steps", ja: "バックアップ手順を確認する" } },
  },
  // Japanese only. The warnings and backup come first, then the saved checklist.
  "/resources/sticks3-muse": {
    endOnly: true,
    heading: { en: "Keep the StickS3 checklist", ja: "StickS3の製作を始める" },
    intro: INTRO,
    options: [{
      ...STICKS3,
      note: { en: "Save the parts list and checklist in this browser.", ja: "部品表とチェックリストをこのブラウザーに保存します。" },
    }],
    link: { href: "#backup", label: { en: "Review the backup steps", ja: "バックアップ手順を確認する" } },
  },
  "/reverse-engineering/m5stack-stackchan-muse-body": {
    heading: { en: "Have the moving StackChan kit?", ja: "首が動くスタックチャンをお持ちですか？" },
    intro: {
      en: "Look for K151 with a motorized base. A standalone CoreS3 uses different firmware. Before changing it, back up the original.",
      ja: "首振り台座付きのK151が対象です。CoreS3単体とはファームウェアが異なります。書き換える前に必ずバックアップを取ってください。",
    },
    options: [{
      ...STACKCHAN, owned: true,
      note: {
        en: "Save the parts and steps in this browser. No sign-in or flashing required to save.",
        ja: "部品表と手順をこのブラウザーに保存します。保存時にログインや書き込みは不要です。",
      },
    }],
    link: {
      href: "/muse/stackchan", jaHref: "/resources/stackchan-muse",
      label: { en: "Check kit compatibility and recovery", ja: "バックアップと復元の手順を読む" },
    },
  },
  "/resources/stackchan-muse": {
    endOnly: true,
    heading: { en: "Keep the Stack-chan checklist", ja: "スタックチャンの製作を始める" },
    intro: INTRO,
    options: [{
      ...STACKCHAN,
      note: { en: "Save the parts list and checklist in this browser.", ja: "部品表とチェックリストをこのブラウザーに保存します。" },
    }],
    link: { href: "#backup", label: { en: "Review the backup steps", ja: "バックアップ手順を確認する" } },
  },
  "/resources/muse-charm-jisaku": {
    endOnly: true,
    heading: { en: "Keep the round charm checklist", ja: "丸型チャームの製作を始める" },
    intro: INTRO,
    options: [{
      ...WAVESHARE,
      note: { en: "Save the parts list and checklist in this browser.", ja: "部品表とチェックリストをこのブラウザーに保存します。" },
    }],
    link: { href: "#flash", label: { en: "Review the flashing steps", ja: "書き込み手順を確認する" } },
  },
  "/resources/stopwatch-muse": {
    endOnly: true,
    heading: { en: "Keep the StopWatch checklist", ja: "StopWatchの製作を始める" },
    intro: INTRO,
    options: [{
      ...STOPWATCH,
      note: { en: "Save the parts list and checklist in this browser.", ja: "部品表とチェックリストをこのブラウザーに保存します。" },
    }],
    link: { href: "#backup", label: { en: "Review the backup steps", ja: "バックアップ手順を確認する" } },
  },
  // The Echo and the NSPanel need an expert unlock or mains wiring, so their
  // own playbook stays the main step. These are the ways out for everyone else.
  "/uses/old-echo-muse-speaker": {
    heading: { en: "Different Echo, or don't want to risk it?", ja: "別のEcho、またはリスクを避けたい場合" },
    intro: {
      en: "Get the same idea on a new board, with no unlock. Starting opens a parts list and a checklist. Free, no account needed.",
      ja: "アンロック不要の新しいボードでも、Museと話せます。始めると、部品リストと手順のチェックリストが開きます。無料、登録は不要です。",
    },
    options: [CORES3, STICKS3],
    link: { href: "/firmware/amazon-echo", label: { en: "Check which Echo models work", ja: "対応するEchoの機種を確認する" } },
  },
  "/reverse-engineering/sonoff-nspanel-original-local-dashboard": {
    heading: { en: "Want a panel without the wall wiring?", ja: "壁の配線なしでパネルを使いたい場合" },
    intro: {
      en: "This one sits on a desk and runs from USB. Starting opens a parts list and a checklist. Free, no account needed.",
      ja: "机に置いて、USB給電で使えます。始めると、部品リストと手順のチェックリストが開きます。無料、登録は不要です。",
    },
    options: [
      {
        deviceId: "seeed-sensecap-indicator",
        name: "SenseCAP Indicator",
        note: { en: "4-inch screen that shows Muse status and pictures. No voice.", ja: "Museの状態や画像を表示する4インチ画面。音声は使えません。" },
      },
    ],
  },
};

export { STARTABLE_USES } from "./uses/build";

/** The full Japanese setup guide for a board, linked from a saved Japanese build. */
export const JAPANESE_SETUP_GUIDES: Readonly<Record<string, string>> = {
  "m5stack-cardputer-adv": "/ja/resources/cardputer-adv-muse#backup",
  "raspberry-pi-zero-2w": "/ja/resources/muse-on-a-raspberry-pi#setup",
  "raspberry-pi-4b": "/ja/resources/muse-on-a-raspberry-pi#setup",
  "raspberry-pi-5": "/ja/resources/muse-on-a-raspberry-pi#setup",
  "m5stack-stopwatch": "/ja/resources/stopwatch-muse#backup",
  "m5stack-sticks3": "/ja/resources/sticks3-muse#port",
  "m5stack-stackchan": "/ja/resources/stackchan-muse#backup",
  "waveshare-esp32-s3-touch-amoled-1-75c": "/ja/resources/muse-charm-jisaku#flash",
};
