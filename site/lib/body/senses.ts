// /body and /ja/body: "Give your AI eyes, ears, a voice and a body."
//
// Pure data and helpers (no server-only imports) so tests can render them.
// Which boards already have each sense is derived from platforms.json board
// features (camera, audio) — see boardsForSense — never typed in by hand,
// except the one documented hardware-only exception (CORE_S3_CAMERA).

export type BodyLocale = "en" | "ja";
export type SenseId = "eyes" | "ears" | "voice" | "body";
type Text = Record<BodyLocale, string>;

export interface SenseImage {
  src: string;
  width: number;
  height: number;
  alt: Text;
  /** Shown beside the picture: "3D render", "Illustration". */
  kind: Text;
  /** Licence credit for the 3D model the render is made from, when its licence asks for one. */
  credit?: { text: Text; href: string };
}

export interface AddOnPart {
  name: Text;
  note: Text;
}

export interface CommunityLink {
  title: Text;
  by: string;
  url: string;
}

export interface Sense {
  id: SenseId;
  /** The cycling word in the headline ("eyes", "目"). */
  word: Text;
  /** The hardware that gives it ("Camera"). */
  part: Text;
  /** What it lets your AI do. */
  does: Text;
  /** Honest status of this sense with Muse today. */
  status: Text;
  image: SenseImage;
  /** Device whose render is shown, for the caption. */
  imageDevice: Text;
  addOns: AddOnPart[];
  /** /uses/<slug> pages (fixed slugs, see the shared brief). */
  uses: string[];
  /** /guides/<slug> interactive build guides. */
  guides: string[];
  /** Community builds: credited by name, linked to the original, never shown as ours. */
  community: CommunityLink[];
}

/** Minimal board shape this module needs (a MuseBoardRow satisfies it). */
export interface SenseBoardInput {
  device: { id: string; name: string; notes?: string };
  board: { support?: string; features: Record<string, unknown> };
}

export interface SenseBoard {
  id: string;
  name: string;
  /** True when Muse uses it today; false when the hardware has it but Muse doesn't yet. */
  museUses: boolean;
  /** Muse port is official (false = "possible", experimental). */
  official: boolean;
}

/**
 * The CoreS3 has a camera on the board, but its catalog note says Muse
 * doesn't use it yet ("The camera, IMU and SD card aren't used yet."). The
 * test checks the note still says so.
 */
export const CORE_S3_CAMERA = "m5stack-cores3";

// Studio renders of each device made from the manufacturer's own 3D model (scripts/blender/photoreal_scenes.py,
// slugs body-*; sources and licences in docs/scene-asset-credits.md).
const bodyRender = (name: string) => ({ src: `/body/${name}.webp`, width: 1600, height: 1200 });
const RENDER: Text = { en: "3D render", ja: "3D レンダリング" };
const CC_BY_SA_4 = "https://creativecommons.org/licenses/by-sa/4.0/";
const CC_BY_4 = "https://creativecommons.org/licenses/by/4.0/";

export const SENSES: Sense[] = [
  {
    id: "eyes",
    word: { en: "eyes", ja: "目" },
    part: { en: "Camera", ja: "カメラ" },
    does: {
      en: "Your AI can look: read a label, check whether a plant is drooping, see who is at the desk or describe what is in front of it.",
      ja: "AI が見られるようになります。ラベルを読む、植物がしおれていないか確かめる、机の前に誰がいるか、目の前に何があるかを伝える、といったことです。",
    },
    status: {
      en: "Camera capture works with Muse today on one board. Other boards need a camera module and your own firmware.",
      ja: "Muse でカメラ撮影が使えるのは現在 1 機種です。ほかのボードではカメラモジュールと独自ファームウェアが必要です。",
    },
    image: {
      ...bodyRender("camera"),
      alt: {
        en: "3D render of the Seeed SenseCAP Watcher standing on a grey studio sweep: a white rounded body with a round black touch screen showing two eyes, the camera at top left and the scroll wheel at top right",
        ja: "グレーの撮影背景に立つ Seeed SenseCAP Watcher の 3D レンダリング。白く丸い本体に目を表示した丸い黒のタッチ画面、左上にカメラ、右上にスクロールホイール",
      },
      kind: RENDER,
    },
    imageDevice: { en: "Seeed SenseCAP Watcher", ja: "Seeed SenseCAP Watcher" },
    addOns: [
      {
        name: { en: "ESP32-S3 camera board or module (OV2640 / OV3660)", ja: "ESP32-S3 カメラボードまたはモジュール（OV2640 / OV3660）" },
        note: {
          en: "Needs an ESP32-S3 with a camera connector and PSRAM. Muse's SDK doesn't stream from these boards yet, so plan on your own firmware for the camera part.",
          ja: "カメラ端子と PSRAM を持つ ESP32-S3 が必要です。Muse の SDK はまだこれらのボードのカメラに対応していないため、カメラ部分は独自ファームウェアになります。",
        },
      },
      {
        name: { en: "A spare phone", ja: "使っていないスマートフォン" },
        note: {
          en: "The easiest good camera you may already own. The camera rover guide mounts a Pixel 3a on a robot base.",
          ja: "手元にあるいちばん手軽で高性能なカメラです。カメラローバーのガイドでは Pixel 3a をロボットに載せます。",
        },
      },
    ],
    uses: ["desk-buddy"],
    guides: ["tracking-camera", "camera-rover"],
    community: [{ title: { en: "Xiaozhi pendant with a camera (XIAO ESP32S3 Sense)", ja: "カメラ付き Xiaozhi ペンダント（XIAO ESP32S3 Sense）" }, by: "Tech Talkies", url: "https://github.com/TechTalkies/YouTube/tree/main/104_Xiaozhi_Pendant" }],
  },
  {
    id: "ears",
    word: { en: "ears", ja: "耳" },
    part: { en: "Microphone", ja: "マイク" },
    does: {
      en: "Your AI can listen: hold a button and talk to it, dictate a note, or ask a question without reaching for your phone.",
      ja: "AI が聞けるようになります。ボタンを押して話しかける、メモを口述する、スマホを出さずに質問する、といったことです。",
    },
    status: {
      en: "Push-to-talk works with Muse on every board listed here. Muse turns your speech into a text reply.",
      ja: "ここに挙げたボードはすべて Muse のプッシュトゥトークに対応しています。話した内容に Muse がテキストで返答します。",
    },
    image: {
      ...bodyRender("microphone"),
      alt: {
        en: "3D render of the Seeed reSpeaker Lite board lying on a grey studio sweep: a black circuit board with the XIAO ESP32-S3 module and its USB-C port at the left end and the 3.5 mm audio jack at the right",
        ja: "グレーの撮影背景に置いた Seeed reSpeaker Lite ボードの 3D レンダリング。黒い基板の左端に USB-C 付きの XIAO ESP32-S3 モジュール、右端に 3.5 mm オーディオジャック",
      },
      kind: RENDER,
      credit: {
        text: { en: "reSpeaker Lite and XIAO models: Seeed Studio, CC BY-SA 4.0", ja: "reSpeaker Lite と XIAO のモデル：Seeed Studio（CC BY-SA 4.0）" },
        href: CC_BY_SA_4,
      },
    },
    imageDevice: { en: "Seeed reSpeaker Lite (XIAO ESP32-S3)", ja: "Seeed reSpeaker Lite（XIAO ESP32-S3）" },
    addOns: [
      {
        name: { en: "I2S MEMS microphone (for example INMP441)", ja: "I2S MEMS マイク（例: INMP441）" },
        note: {
          en: "Three signal wires plus power. The board's Muse port has to know the pins; for a board without a mic in its Muse port, that means editing the board config yourself.",
          ja: "信号線 3 本と電源で接続します。Muse 側でピン設定が必要なため、マイクを想定していないボードでは自分で設定を書き換えることになります。",
        },
      },
    ],
    uses: ["push-to-talk-remote", "muse-stopwatch", "ai-charm"],
    guides: ["voice-assistant"],
    community: [{ title: { en: "Voice Stick: push-to-talk dictation on a StickS3", ja: "Voice Stick: StickS3 で押して話す音声入力" }, by: "78 (xiaozhi-esp32 author)", url: "https://github.com/78/voicestick" }],
  },
  {
    id: "voice",
    word: { en: "a voice", ja: "声" },
    part: { en: "Speaker", ja: "スピーカー" },
    does: {
      en: "Your AI can answer out loud, chime when something needs you, or read a reminder across the room.",
      ja: "AI が声で答えたり、用事があるときに音で知らせたり、部屋の向こうまでリマインダーを読み上げたりできます。",
    },
    status: {
      en: "Honest note: Muse replies as text today (captions on the screen). A speaker gives you sounds now; spoken replies need a text-to-speech service you add.",
      ja: "正直なところ、Muse の返答は現在テキスト（画面の字幕）です。スピーカーで効果音は鳴らせますが、声で返すには音声合成サービスを自分で追加する必要があります。",
    },
    image: {
      ...bodyRender("speaker"),
      alt: {
        en: "3D render of the Home Assistant Voice Preview Edition on a grey studio sweep: a white square puck with a rotary dial on top, a thin blue LED ring around it and speaker holes along the side",
        ja: "グレーの撮影背景に置いた Home Assistant Voice Preview Edition の 3D レンダリング。上面に回転ダイヤルと細い青の LED リング、側面にスピーカー穴がある白い四角い端末",
      },
      kind: RENDER,
      credit: {
        text: { en: "Voice PE enclosure model: Nabu Casa / Home Assistant, CC BY 4.0", ja: "Voice PE 筐体モデル：Nabu Casa / Home Assistant（CC BY 4.0）" },
        href: CC_BY_4,
      },
    },
    imageDevice: { en: "Home Assistant Voice Preview Edition", ja: "Home Assistant Voice Preview Edition" },
    addOns: [
      {
        name: { en: "I2S amplifier (for example MAX98357A) and a small 4–8 ohm speaker", ja: "I2S アンプ（例: MAX98357A）と 4〜8Ω の小型スピーカー" },
        note: {
          en: "The usual way to give an ESP32 a real speaker. As with a mic, the Muse board config has to know the pins.",
          ja: "ESP32 にスピーカーを付ける定番の方法です。マイクと同じく、Muse のボード設定でピンを指定する必要があります。",
        },
      },
    ],
    uses: ["old-echo-muse-speaker", "desk-buddy"],
    guides: ["voice-assistant"],
    community: [{ title: { en: "hey-muse: Muse on an Echo Show 5 with a local wake word", ja: "hey-muse: Echo Show 5 で Muse をウェイクワード起動" }, by: "Robert Soriano (@wobsoriano)", url: "https://github.com/wobsoriano/hey-muse" }],
  },
  {
    id: "body",
    word: { en: "a body", ja: "体" },
    part: { en: "Robot body", ja: "ロボットの体" },
    does: {
      en: "Your AI can move: nod, turn to face you, point a camera, or pick something up and put it back.",
      ja: "AI が動けるようになります。うなずく、こちらを向く、カメラを向ける、物を持ち上げて戻す、といったことです。",
    },
    status: {
      en: "No Muse board moves on its own. Add servos to a screen board (the Stack-chan way), build an arm or a rover, or start from an open-source robot.",
      ja: "Muse 対応ボードだけでは動きません。画面付きボードにサーボを足す（スタックチャン方式）、アームやローバーを作る、オープンソースのロボットから始める、のいずれかです。",
    },
    image: {
      ...bodyRender("robot"),
      alt: {
        en: "3D render of the M5Stack StackChan on a grey studio sweep: a light grey cube head with a black screen showing two round eyes and a short mouth, on a servo neck and a dark grey base",
        ja: "グレーの撮影背景に立つ M5Stack StackChan の 3D レンダリング。丸い目と短い口を表示した黒い画面の明るいグレーの立方体の頭が、サーボの首と濃いグレーの台座に載っている",
      },
      kind: RENDER,
    },
    imageDevice: { en: "M5Stack StackChan", ja: "M5Stack StackChan（スタックチャン）" },
    addOns: [
      {
        name: { en: "Two serial servos and a printed shell (Stack-chan)", ja: "シリアルサーボ 2 個と印刷ケース（スタックチャン）" },
        note: {
          en: "Stack-chan puts an M5Stack Core2 or CoreS3 face on a two-servo neck. Its docs warn to set unique servo IDs before assembly.",
          ja: "スタックチャンは M5Stack Core2 / CoreS3 の顔を 2 軸サーボの首に載せます。組み立て前にサーボ ID を個別に設定するよう資料で注意されています。",
        },
      },
      {
        name: { en: "Robot arms (SO-ARM101)", ja: "ロボットアーム（SO-ARM101）" },
        note: {
          en: "Open-source arms from the LeRobot community. The twin-arm table guide shows the mounting and the grippers.",
          ja: "LeRobot コミュニティのオープンソースアームです。双腕テーブルのガイドで取り付けとグリッパーを解説しています。",
        },
      },
    ],
    uses: ["desk-buddy"],
    guides: ["twin-arm-table", "camera-rover"],
    community: [
      { title: { en: "Stack-chan, the open-source desk robot", ja: "スタックチャン（オープンソースの卓上ロボット）" }, by: "stack-chan community", url: "https://github.com/stack-chan/stack-chan" },
      { title: { en: "AI Stack-chan Ex: full-duplex chat", ja: "AI スタックチャン Ex: 全二重の会話" }, by: "ronron-gh", url: "https://github.com/ronron-gh/AI_StackChan_Ex" },
      { title: { en: "minimal-embodiment: a breadboard body for Claude", ja: "minimal-embodiment: ブレッドボードで作る Claude の体" }, by: "Oli (@oliviazzzu)", url: "https://github.com/oliviazzzu/minimal-embodiment" },
    ],
  },
];

/** Reachy Mini, the open-source desktop robot from Hugging Face / Pollen Robotics. */
export const REACHY_MINI = {
  name: "Reachy Mini",
  maker: { en: "Hugging Face / Pollen Robotics", ja: "Hugging Face / Pollen Robotics" },
  url: "https://pollen-robotics.com/reachy-mini/",
  // Prices and specs as listed on the official page, read with curl on this date.
  checked: "2026-12-15",
  // Software is Apache 2.0; the hardware design files are CC BY-NC-SA (reachy_mini README).
  license: { en: "software Apache 2.0, hardware files CC BY-NC-SA", ja: "ソフトウェア Apache 2.0、ハードウェア設計データ CC BY-NC-SA" },
  models: [
    {
      name: "Reachy Mini",
      priceUsd: 499,
      brain: { en: "Raspberry Pi CM4 built in, Wi-Fi, battery built in", ja: "Raspberry Pi CM4 内蔵、Wi-Fi、バッテリー内蔵" },
    },
    {
      name: "Reachy Mini Lite",
      priceUsd: 399,
      brain: { en: "Runs on your Mac, PC or Linux machine over USB; battery not included", ja: "USB で接続した Mac / PC / Linux マシンで動作、バッテリーは付属しません" },
    },
  ],
  shared: {
    en: "Both have a camera, 4 microphones and a speaker, and ship as a DIY kit (tools included, about 2.5 hours to assemble). Prices exclude shipping, import duties and taxes.",
    ja: "どちらもカメラ、マイク 4 個、スピーカーを備え、DIY キット（工具付き、組み立て約 2.5 時間）で届きます。価格は送料・輸入関税・税金を含みません。",
  },
} as const;

const AUDIO_IN = new Set(["speaker-mic", "buzzer-mic"]);
const AUDIO_OUT = new Set(["speaker-mic", "speaker"]);

/** Boards (from platforms.json features) that already have this sense. */
export function boardsForSense(id: SenseId, rows: SenseBoardInput[]): SenseBoard[] {
  const out: SenseBoard[] = [];
  for (const row of rows) {
    const f = row.board.features;
    const official = row.board.support !== "possible";
    const base = { id: row.device.id, name: row.device.name, official };
    if (id === "eyes") {
      if (f.camera === true) out.push({ ...base, museUses: true });
      else if (row.device.id === CORE_S3_CAMERA) out.push({ ...base, museUses: false });
    } else if (id === "ears") {
      if (typeof f.audio === "string" && AUDIO_IN.has(f.audio) && f.push_to_talk === "voice") out.push({ ...base, museUses: true });
    } else if (id === "voice") {
      if (typeof f.audio === "string" && AUDIO_OUT.has(f.audio)) out.push({ ...base, museUses: true });
    }
    // "body": no Muse board moves on its own; see addOns and REACHY_MINI.
  }
  return out.sort((a, b) => Number(b.museUses) - Number(a.museUses) || Number(b.official) - Number(a.official));
}

export const bodyCopy = {
  en: {
    title: "Give your AI eyes, ears, a voice and a body · Hackshop",
    description:
      "What a camera, microphone, speaker or robot body lets your AI do, which Muse boards already have each one, and what to add if yours doesn't.",
    lead: "Give your AI",
    accessible: "Give your AI eyes, ears, a voice and a body.",
    lede:
      "Each sense is one part: a camera, a microphone, a speaker or motors. Here is what each one lets your AI do, the boards that already have it, and what to add if yours doesn't.",
    pause: "Pause",
    play: "Play",
    list: "Senses",
    see: "Jump to it",
    boardsHave: "Boards that already have it",
    museUsesNot: "on the board, not used by Muse yet",
    experimental: "experimental",
    noBoards: "No Muse board has this built in.",
    add: "If your board doesn't have it",
    related: "Ideas and guides",
    useLabel: "Idea",
    guideLabel: "Build guide",
    communityLabel: "Community build",
    stackchanHeading: "The robot pictured: M5Stack StackChan",
    stackchanBody:
      "StackChan is M5Stack's $99 desk robot: a CoreS3 screen head that turns and nods on a two-servo base. Its firmware is open source (MIT), and the Muse Gadget SDK has a StackChan build that moves while Muse listens and talks.",
    stackchanLink: "How to make StackChan a Muse body",
    reachyHeading: "Or a bigger robot: Reachy Mini",
    reachyBody:
      "Reachy Mini is an open-source desktop robot from Hugging Face and Pollen Robotics: a moving head with antennas on a small base. It isn't a Muse board, but it already has all four senses.",
    reachySource: "Source: official Reachy Mini page, checked",
    reachyLink: "See Reachy Mini on pollen-robotics.com",
    priceNote: "Price on the official page",
    breadcrumbHome: "Hackshop",
  },
  ja: {
    title: "AIに目と耳と声と体を｜カメラ・マイク・スピーカー｜Hackshop",
    description:
      "カメラ、マイク、スピーカー、ロボットの体で AI にできること、それぞれを最初から備えた Muse 対応ボード、足りない場合に追加する部品をまとめました。",
    lead: "AIに",
    accessible: "AIに目と耳と声と体を。",
    lede:
      "感覚ひとつにつき部品ひとつ。カメラ、マイク、スピーカー、モーターです。それぞれで AI に何ができるか、最初から備えたボード、足りないときに追加するものを紹介します。",
    pause: "一時停止",
    play: "再生",
    list: "感覚",
    see: "詳しく見る",
    boardsHave: "最初から備えているボード",
    museUsesNot: "搭載済み・Muse は未対応",
    experimental: "試験的",
    noBoards: "これを内蔵した Muse 対応ボードはありません。",
    add: "ボードに無い場合は",
    related: "アイデアとガイド",
    useLabel: "アイデア",
    guideLabel: "製作ガイド",
    communityLabel: "コミュニティ作例",
    stackchanHeading: "写真のロボット: M5Stack StackChan",
    stackchanBody:
      "StackChan は M5Stack の 99 ドルの卓上ロボットです。CoreS3 の画面が頭になり、2 つのサーボで首を振ったりうなずいたりします。ファームウェアはオープンソース（MIT）で、Muse Gadget SDK には Muse が聞いて話すあいだに動く StackChan 用ビルドがあります。",
    stackchanLink: "StackChan を Muse の体にする方法",
    reachyHeading: "もっと大きなロボットなら: Reachy Mini",
    reachyBody:
      "Reachy Mini は Hugging Face と Pollen Robotics によるオープンソースの卓上ロボットです。アンテナ付きの頭が小さな台座の上で動きます。Muse 対応ボードではありませんが、4 つの感覚をすべて備えています。",
    reachySource: "出典: Reachy Mini 公式ページ（確認日",
    reachyLink: "pollen-robotics.com で Reachy Mini を見る",
    priceNote: "公式ページの価格",
    breadcrumbHome: "Hackshop",
  },
} as const;

export const bodyPath = (locale: BodyLocale) => (locale === "ja" ? "/ja/body" : "/body");
export const usesPath = (slug: string, locale: BodyLocale) => `${locale === "ja" ? "/ja" : ""}/uses/${slug}`;

/** Readable names for the fixed /uses slugs (titles live on builder B's pages). */
export const USE_NAMES: Record<string, Text> = {
  "fridge-calendar": { en: "Fridge calendar", ja: "冷蔵庫カレンダー" },
  "desk-buddy": { en: "Desk buddy", ja: "デスクの相棒" },
  "ai-charm": { en: "AI charm on your keychain", ja: "キーホルダーの AI チャーム" },
  "muse-stopwatch": { en: "Muse Stopwatch in your pocket", ja: "ポケットの Muse ストップウォッチ" },
  "claude-lamp": { en: "Claude desk signal", ja: "Claude 卓上サイン" },
  "push-to-talk-remote": { en: "Push-to-talk remote", ja: "プッシュトゥトーク・リモコン" },
  "old-echo-muse-speaker": { en: "Muse in an old Echo", ja: "古い Echo で Muse" },
};
