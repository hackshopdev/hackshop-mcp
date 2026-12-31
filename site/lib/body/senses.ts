// /body and /ja/body: "Give your AI eyes, ears, a voice and a body."
//
// Pure data and helpers (no server-only imports) so tests can render them.
// Camera and audio come from platforms.json. The motorized kit has its own
// SDK target, and a standalone CoreS3 has a camera Muse does not drive.

import { RESPEAKER_MODEL_CREDIT, VOICE_PE_MODEL_CREDIT } from "../render-credits";

export type BodyLocale = "en" | "ja";
export type SenseId = "eyes" | "ears" | "voice" | "body";
type Text = Record<BodyLocale, string>;

export interface SenseImage {
  src: string;
  width: number;
  height: number;
  alt: Text;
  /** Shown beside the picture: "Concept image", "Illustration". */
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
  /** Start with a specific project and a check the reader can perform. */
  first: {
    title: Text;
    action: Text;
    path: `/guides/${string}` | `/uses/${string}` | `/muse/${string}`;
  };
  does: Text;
  /** Distinguish exposed hardware from what the firmware really supports. */
  status: Text;
  sdkDoc: string;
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
  /** For the camera, separate physical presence from Muse capture support. */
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
export const STACKCHAN_KIT = "m5stack-stackchan";
const SDK = "https://github.com/meta/muse-gadget-sdk/blob/main/esp32";

// Studio renders of each device made from the manufacturer's own 3D model (scripts/blender/photoreal_scenes.py,
// slugs body-*; sources and licences in docs/scene-asset-credits.md).
const bodyRender = (name: string) => ({ src: `/body/${name}.webp`, width: 1600, height: 1200 });
const CONCEPT: Text = { en: "Concept image", ja: "イメージ画像" };

export const SENSES: Sense[] = [
  {
    id: "eyes",
    word: { en: "eyes", ja: "目" },
    part: { en: "Camera", ja: "カメラ" },
    first: {
      title: { en: "Track a blue cube", ja: "青いキューブを追いかける" },
      action: { en: "Open the tracking camera guide", ja: "追尾カメラの製作ガイドを開く" },
      path: "/guides/tracking-camera",
    },
    does: {
      en: "Try a slow pass in the simulator. Does the cube stay in view? To test color detection on a real desk, the guide pairs a Raspberry Pi 4B with a Waveshare pan-tilt camera.",
      ja: "まずはシミュレーターでキューブをゆっくり動かし、画面から外れないか確かめます。実物の色を認識させるには、Raspberry Pi 4B と Waveshare の首振りカメラを使います。",
    },
    status: {
      en: "For a still image in Muse, use the SenseCAP Watcher. Back up nvsfactory before flashing and enable camera capture in the firmware build. Point it only at your project. The CoreS3 camera is unused by Muse.",
      ja: "Muse で静止画を撮るなら SenseCAP Watcher です。書き込み前に nvsfactory をバックアップし、ビルド時にカメラ撮影を有効にします。撮影範囲は作品だけに絞りましょう。CoreS3 のカメラは Muse では使えません。",
    },
    sdkDoc: `${SDK}/devices/README.md#watcher-camera`,
    image: {
      ...bodyRender("camera"),
      alt: {
        en: "Concept image: a white Seeed SenseCAP Watcher on its stand on a wooden workbench, turned towards a 3D printer making a small orange box, with a smiling face on its round black touch screen and the camera at top left",
        ja: "イメージ画像：木の作業台でスタンドに載り、小さなオレンジ色の箱を造形中の3Dプリンターを見守る白い Seeed SenseCAP Watcher。丸い黒のタッチ画面に笑顔を表示し、左上にカメラ",
      },
      kind: CONCEPT,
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
    uses: [],
    guides: ["camera-rover"],
    community: [{ title: { en: "Xiaozhi pendant with a camera (XIAO ESP32S3 Sense)", ja: "カメラ付き Xiaozhi ペンダント（XIAO ESP32S3 Sense）" }, by: "Tech Talkies", url: "https://github.com/TechTalkies/YouTube/tree/main/104_Xiaozhi_Pendant" }],
  },
  {
    id: "ears",
    word: { en: "ears", ja: "耳" },
    part: { en: "Microphone", ja: "マイク" },
    first: {
      title: { en: "Ask a question with one button", ja: "ボタンを押して質問する" },
      action: { en: "Build the StickS3 remote", ja: "StickS3 で音声リモコンを作る" },
      path: "/uses/push-to-talk-remote",
    },
    does: {
      en: "On a paired M5Stack StickS3, hold the talk button, ask “What is one plus one?” and release. Look for 2 on screen. Ask a second question and check that the answer changes.",
      ja: "ペアリング済みの M5Stack StickS3 で、ボタンを押しながら「1足す1は？」と聞いて離します。画面に「2」と出たら、別の質問をして答えが切り替わるか確かめます。",
    },
    status: {
      en: "Voice notes get text replies by default. The pictured reSpeaker Lite with XIAO ESP32-S3 is experimental. Hold BOOT to talk and read the reply in the Muse app.",
      ja: "音声メモへの返事は標準設定ではテキストです。イメージ画像の reSpeaker Lite（XIAO ESP32-S3 搭載）は試験対応です。BOOT ボタンを押しながら話し、Muse アプリで返事を読みます。",
    },
    sdkDoc: `${SDK}/devices/seeed-respeaker-lite.md`,
    image: {
      ...bodyRender("microphone"),
      alt: {
        en: "Concept image: a Seeed reSpeaker Lite board on a blue-grey desk mat, a black circuit board with the XIAO ESP32-S3 module and its USB-C port at the left end",
        ja: "イメージ画像：青みがかった灰色のデスクマットに置いた Seeed reSpeaker Lite ボード。黒い基板の左端に USB-C 付きの XIAO ESP32-S3 モジュール",
      },
      kind: CONCEPT,
      credit: RESPEAKER_MODEL_CREDIT,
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
    uses: ["muse-stopwatch", "ai-charm"],
    guides: ["voice-assistant"],
    community: [{ title: { en: "Voice Stick: push-to-talk dictation on a StickS3", ja: "Voice Stick: StickS3 で押して話す音声入力" }, by: "78 (xiaozhi-esp32 author)", url: "https://github.com/78/voicestick" }],
  },
  {
    id: "voice",
    word: { en: "a voice", ja: "声" },
    part: { en: "Speaker", ja: "スピーカー" },
    first: {
      title: { en: "Hear a reply on your desk", ja: "卓上アシスタントの声を聞く" },
      action: { en: "Set up a CoreS3 desk buddy", ja: "CoreS3 で卓上アシスタントを作る" },
      path: "/uses/desk-buddy",
    },
    does: {
      en: "On a CoreS3 with live calls enabled, tap the talk button, ask for a short answer and listen for it on the speaker. Press again to end the call. Holding the button sends a voice note instead.",
      ja: "ライブ通話を有効にした CoreS3 で通話ボタンを短く押します。短い質問をして、スピーカーから答えが聞こえたら、もう一度押して通話を終了します。長押しすると音声メモを送信します。",
    },
    status: {
      en: "Live calls are experimental and off by default. They need a compatible firmware build and a Muse account with call access. The list below shows speaker hardware only.",
      ja: "ライブ通話は試験機能で、初期設定ではオフです。対応ファームウェアと、通話を利用できる Muse アカウントが必要です。下の一覧はスピーカーの搭載状況を示しています。",
    },
    sdkDoc: `${SDK}/README.md`,
    image: {
      ...bodyRender("speaker"),
      alt: {
        en: "Concept image: a Home Assistant Voice Preview Edition on a wooden desk beside a stack of books, a white square puck with a rotary dial on top, a lit LED ring around it and speaker holes along the side",
        ja: "イメージ画像：木の机で本の横に置いた Home Assistant Voice Preview Edition。上面に回転ダイヤルと光る LED リング、側面にスピーカー穴がある白い四角い端末",
      },
      kind: CONCEPT,
      credit: VOICE_PE_MODEL_CREDIT,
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
    uses: ["old-echo-muse-speaker", "muse-stopwatch"],
    guides: [],
    community: [{ title: { en: "hey-muse: Muse on an Echo Show 5 with a local wake word", ja: "hey-muse: Echo Show 5 で Muse をウェイクワード起動" }, by: "Robert Soriano (@wobsoriano)", url: "https://github.com/wobsoriano/hey-muse" }],
  },
  {
    id: "body",
    word: { en: "a body", ja: "体" },
    part: { en: "Robot body", ja: "ロボットの体" },
    first: {
      title: { en: "Make a desk robot tilt its head", ja: "ロボットに首をかしげてもらう" },
      action: { en: "Set up Stack-Chan K151", ja: "スタックチャン K151 の設定を見る" },
      path: "/muse/stackchan",
    },
    does: {
      en: "Give the head room to turn. After pairing, ask Stack-Chan a short question. Watch for a tilt while Muse thinks and a return to center when it goes idle.",
      ja: "首が動く範囲に物を置かず、ペアリング後にスタックチャンに話しかけます。Muse が考えている間に首をかしげ、待機状態で正面に戻るか確認します。",
    },
    status: {
      en: "M5Stack’s Stack-Chan K151 pairs a CoreS3 with a two-servo base. Choose the Stack-Chan firmware for this kit. A standalone CoreS3 has no motors.",
      ja: "M5Stack のスタックチャン（K151）は CoreS3 とサーボ 2 個を使った台座のセットです。このキットには Stack-Chan 専用ファームウェアを選びます。CoreS3 単体にはモーターがありません。",
    },
    sdkDoc: `${SDK}/devices/m5stack-stackchan.md`,
    image: {
      ...bodyRender("robot"),
      alt: {
        en: "Concept image: an M5Stack StackChan on a wooden desk, a light grey cube head with a black screen showing two eyes and a smile, on a servo neck and a dark grey base",
        ja: "イメージ画像：木の机に置いた M5Stack StackChan。二つの目と笑った口を表示した黒い画面の明るいグレーの立方体の頭が、サーボの首と濃いグレーの台座に載っている",
      },
      kind: CONCEPT,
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
    uses: [],
    guides: ["twin-arm-table", "camera-rover"],
    community: [
      { title: { en: "Stack-chan, the open-source desk robot", ja: "スタックチャン（オープンソースの卓上ロボット）" }, by: "stack-chan community", url: "https://github.com/stack-chan/stack-chan" },
      { title: { en: "AI Stack-chan Ex with additional AI services", ja: "対応 AI サービスを増やした AI スタックチャン Ex" }, by: "ronron-gh", url: "https://github.com/ronron-gh/AI_StackChan_Ex" },
      { title: { en: "A physical feedback loop for a language model", ja: "言語モデルに動作の結果を伝える仕組み" }, by: "Oli (@oliviazzzu)", url: "https://github.com/oliviazzzu/minimal-embodiment" },
    ],
  },
];

/** Reachy Mini, the open-source desktop robot from Hugging Face / Pollen Robotics. */
export const REACHY_MINI = {
  name: "Reachy Mini",
  maker: { en: "Hugging Face / Pollen Robotics", ja: "Hugging Face / Pollen Robotics" },
  url: "https://pollen-robotics.com/reachy-mini/",
  // Date the two kit prices were checked on the manufacturer's page.
  checked: "2026-12-31",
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
// Keep the board in the first project above the fold if it supports this feature.
const FIRST_BOARD: Record<SenseId, string> = {
  eyes: "seeed-sensecap-watcher",
  ears: "m5stack-sticks3",
  voice: CORE_S3_CAMERA,
  body: STACKCHAN_KIT,
};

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
    } else if (id === "body" && row.device.id === STACKCHAN_KIT) {
      out.push({ ...base, museUses: true });
    }
  }
  return out.sort((a, b) =>
    Number(b.museUses) - Number(a.museUses)
    || Number(b.official) - Number(a.official)
    || Number(b.id === FIRST_BOARD[id]) - Number(a.id === FIRST_BOARD[id]),
  );
}

export const bodyCopy = {
  en: {
    title: "Give your AI eyes, ears, a voice and a body · Hackshop",
    description:
      "Try four AI hardware projects, from tracking a blue cube with a Raspberry Pi camera to making a Stack-Chan robot nod. Compare Muse boards, firmware and build guides.",
    lead: "Give your AI",
    accessible: "Give your AI eyes, ears, a voice and a body.",
    lede:
      "Track a moving object, ask a question, hear a reply or make a robot nod. Choose a project to see the hardware, the setup and a first test.",
    pause: "Pause",
    play: "Play",
    list: "Senses",
    see: "Jump to it",
    boardsHave: "Boards with this hardware",
    speakerOutput: "Boards with speaker output",
    museUsesNot: "Muse cannot use this camera",
    experimental: "experimental",
    add: "Build with other parts",
    related: "More projects",
    useLabel: "Idea",
    guideLabel: "Build guide",
    communityLabel: "Community build",
    stackchanHeading: "Inside the Stack-Chan K151",
    stackchanBody:
      "The head holds its position while listening. It can tilt while thinking and nod while speaking. Compare the kit’s base, power and connectors with your hardware before choosing firmware for a custom robot.",
    stackchanLink: "Read the Stack-Chan hardware notes",
    reachyHeading: "Another robot to consider · Reachy Mini",
    reachyBody:
      "Reachy Mini combines a camera, microphones, speaker and moving head. It uses its own software. Choose the wireless kit for standalone operation or Lite if you want to use your computer.",
    reachySource: "Prices checked on the official Reachy Mini page on",
    reachyLink: "See Reachy Mini on pollen-robotics.com",
    priceNote: "Price on the official page",
    breadcrumbHome: "Hackshop",
  },
  ja: {
    title: "AIに目と耳と声と体を｜カメラ・マイク・スピーカー｜Hackshop",
    description:
      "Raspberry Pi の追尾カメラから、ボタンで話せる Muse 端末、うなずくスタックチャンまで。4 つの作例で必要な部品や対応ボード、組み立て手順、動作確認の方法を紹介します。",
    lead: "AIに",
    accessible: "AIに目と耳と声と体を。",
    lede:
      "動くものを追うカメラ、話しかけると声で答える端末、うなずくロボット。やりたいことを選ぶと、必要な部品や設定方法、最初に試すことがわかります。",
    pause: "一時停止",
    play: "再生",
    list: "感覚",
    see: "詳しく見る",
    boardsHave: "この部品を搭載したボード",
    speakerOutput: "スピーカー出力のあるボード",
    museUsesNot: "Muse では撮影不可",
    experimental: "試験的",
    add: "ほかの部品を使う場合",
    related: "関連する作例",
    useLabel: "アイデア",
    guideLabel: "製作ガイド",
    communityLabel: "コミュニティ作例",
    stackchanHeading: "スタックチャン K151 の仕組み",
    stackchanBody:
      "話を聞いている間は首の向きを保ち、考えるときに首をかしげ、話すときにうなずきます。自作のロボットに使いたい場合は、台座や電源、端子がキットとどう違うかを先に確認しましょう。",
    stackchanLink: "スタックチャンの仕様と注意点を読む",
    reachyHeading: "もう一つの選択肢、Reachy Mini",
    reachyBody:
      "Reachy Mini は、カメラ・マイク・スピーカーと動く頭部を備え、独自のソフトウェアで動きます。単体で使うならワイヤレス版、パソコンにつなぐなら Lite が選べます。",
    reachySource: "Reachy Mini 公式サイト（価格確認日",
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
  "old-echo-muse-speaker": { en: "Echo Show 5, 2nd gen · expert only, brick risk", ja: "Echo Show 5 第2世代（上級者向け・起動しなくなるリスクあり）" },
};
