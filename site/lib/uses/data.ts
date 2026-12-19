import type { DifficultyLevel } from "../ui/difficulty";
import type { UsesLocale } from "./community";
import slugList from "./slugs.json";

// "Put your AI on something": one entry per use case. Each page leads with
// what you get and works back to the board. Facts about boards come from
// catalog.json (price, seller, setup time) or the pages linked here; the
// copy below must not add specs or prices that are not in those sources.

export type UseSlug =
  | "fridge-calendar"
  | "desk-buddy"
  | "ai-charm"
  | "muse-stopwatch"
  | "claude-lamp"
  | "push-to-talk-remote"
  | "old-echo-muse-speaker";

export const USE_SLUGS = slugList as UseSlug[];

type Text = Record<UsesLocale, string>;
type List = Record<UsesLocale, string[]>;

export interface UsesLink {
  /** Site path (English form) or an absolute https URL. */
  href: string;
  label: Text;
  /** Site paths only: false when the page has no /ja edition. */
  localized?: boolean;
}

export interface UseCase {
  slug: UseSlug;
  /** The hero word: "on your fridge" / "冷蔵庫に". */
  word: Text;
  /** The page's h1. */
  title: Text;
  tagline: Text;
  /** <title>, under 70 characters with the suffix. */
  metaTitle: Text;
  /** Meta description. */
  description: Text;
  whatYouGet: List;
  howItWorks: List;
  /** Which AI or service does the thinking. */
  ai: Text;
  /** Catalog device id of the featured board. */
  featured: string;
  alternatives: Array<{ device: string; href: string; note: Text }>;
  extras: List;
  difficulty: { level: DifficultyLevel; note: Text };
  /** The catalog's setup time is for the Muse build, not this firmware. */
  untimed?: boolean;
  /** Honest caveats shown under "What you need". */
  caveats?: List;
  /** Primary build link first. */
  build: UsesLink[];
  /** Firmware safety framing for playbooks with destructive steps. */
  safety?: { text: Text; links: UsesLink[] };
  image: {
    src: string;
    poster: string;
    width: number;
    height: number;
    posterWidth: number;
    alt: Text;
    /** Attribution the image's licence requires, shown next to it. */
    credit?: { text: Text; href: string };
  };
  /** Record ids in community.json. */
  community: number[];
  related: UseSlug[];
}

// In-place scene renders (scripts/blender/use_case_scenes.py): the device's own
// site model placed where the use case puts it. Renders, never photos; the alt
// text names the device and the place.
/** CC BY-SA 4.0 attribution for renders made from Seeed's reTerminal E1001 model. */
export const SEEED_MODEL_CREDIT = {
  text: {
    en: "reTerminal model: Seeed Studio, CC BY-SA 4.0",
    ja: "reTerminal のモデル：Seeed Studio（CC BY-SA 4.0）",
  },
  href: "https://creativecommons.org/licenses/by-sa/4.0/",
};

const scene = (slug: UseSlug, en: string, ja: string) => ({
  src: `/scenes/${slug}.webp`,
  poster: `/scenes/${slug}-960.webp`,
  width: 1600,
  height: 1200,
  posterWidth: 960,
  alt: { en: `3D render of ${en}`, ja: `${ja}の3Dレンダリング` },
});

const MUSE_PAIR: Text = {
  en: "Flash the Muse gadget firmware over USB-C, then pair the board in the Muse app (Settings → Devices, with developer mode on).",
  ja: "USB-CでMuse用のファームウェアを書き込み、Museアプリの「Settings → Devices」で開発者モードを有効にしてペアリングします。",
};
const DATA_CABLE: Text = {
  en: "A USB-C data cable and a computer for the first flash. A charge-only cable won't work.",
  ja: "最初の書き込みに使うパソコンと、データ通信対応のUSB-Cケーブル。充電専用ケーブルでは認識されません。",
};

export const USE_CASES: UseCase[] = [
  {
    slug: "fridge-calendar",
    word: { en: "on your fridge", ja: "冷蔵庫に" },
    title: { en: "Put your AI on your fridge.", ja: "AIを、冷蔵庫に。" },
    tagline: {
      en: "A paper-like screen for the family's day that your AI keeps up to date.",
      ja: "家族の一日を、紙のように読める画面に。更新はAIにまかせます。",
    },
    metaTitle: {
      en: "AI fridge calendar on e-paper (reTerminal E1001) · Hackshop",
      ja: "冷蔵庫にAIの予定表を｜電子ペーパーreTerminal E1001 · Hackshop",
    },
    description: {
      en: "Put Muse on a 7.5-inch e-paper screen for today's plans, notes and pictures. See the board, its price, the build steps and real fridge builds by other makers.",
      ja: "7.5インチの電子ペーパーにMuseを載せて、今日の予定やメモ、画像をひと目で。ボードと価格、作り方、ほかのメイカーによる作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A 7.5-inch black-and-white e-paper screen (800 × 480) that reads like paper, with no backlight.",
        "Muse can put status text and black-and-white pictures on it: today's plan, a reminder or a note for the family.",
        "A 2000 mAh battery, so it doesn't have to sit next to a socket.",
        "A temperature and humidity sensor on the board.",
      ],
      ja: [
        "バックライトのない、紙のように読める7.5インチ白黒電子ペーパー（800×480）。",
        "Museが文字や白黒の画像を表示できます。今日の予定やリマインダー、家族へのメモに。",
        "2000mAhのバッテリー内蔵。コンセントのそばに置かなくても使えます。",
        "温湿度センサーも搭載しています。",
      ],
    },
    howItWorks: {
      en: [
        "You talk to Muse on your phone as usual.",
        MUSE_PAIR.en,
        "When Muse has something to show, it sends text or a black-and-white image to the screen. E-paper keeps the picture between updates.",
        "Want your own layout? Some community builders had Claude write the firmware or used Grok or Gemini to fill the page (see below).",
      ],
      ja: [
        "いつも通り、スマートフォンでMuseに話しかけます。",
        MUSE_PAIR.ja,
        "Museが見せたい内容を、テキストや白黒の画像として画面に送ります。電子ペーパーは次の更新まで表示を保ちます。",
        "自分でレイアウトを作りたい場合は、Claudeにファームウェアを書かせたり、GrokやGeminiで内容を作ったりした作例があります（下記）。",
      ],
    },
    ai: {
      en: "Muse, Meta's assistant, through the open-source Muse Gadget SDK. Community versions use Claude, Grok or Gemini.",
      ja: "MetaのアシスタントMuse（オープンソースのMuse Gadget SDK経由）。コミュニティではClaude、Grok、Geminiを使った作例もあります。",
    },
    featured: "seeed-reterminal-e1001",
    alternatives: [
      {
        device: "seeed-reterminal-e1002",
        href: "/muse/reterminal-e1002",
        note: { en: "The color sibling: 7.3-inch, six-color E Ink Spectra 6.", ja: "カラー版。7.3インチ、6色のE Ink Spectra 6。" },
      },
      {
        device: "seeed-reterminal-sticky",
        href: "/displays/sticky-calendar",
        note: {
          en: "The small one: Hackshop's open calendar firmware for the $49.90 Sticky's 3.97-inch e-paper. Compiles and passes parser tests; not yet run on a physical Sticky.",
          ja: "小さな選択肢。49.90ドルのStickyの3.97インチ電子ペーパー用に、Hackshopがカレンダーのファームウェアを公開しています。ビルドと解析テストは確認済みで、実機ではまだ動かしていません。",
        },
      },
      {
        device: "apple-ipad-mini-4",
        href: "/displays/kitchen-calendar",
        note: {
          en: "Have an old iPad mini 4? Hackshop's kitchen calendar guide uses Safari and a Mac instead. Digital prototype, not built yet.",
          ja: "古いiPad mini 4があるなら、SafariとMacで作るキッチンカレンダーのガイドもあります。デジタル試作で、実機ではまだ組み立てていません。",
        },
      },
    ],
    extras: {
      en: [
        DATA_CABLE.en,
        "For the fridge door, your own magnets or a printed holder. It ships with a stand and has a wall-hanging hole; Hackshop hasn't tested a fridge mount.",
      ],
      ja: [
        DATA_CABLE.ja,
        "冷蔵庫に付けるなら、マグネットや自作のホルダー。スタンドと壁掛け穴は付属しますが、冷蔵庫への取り付けはHackshopでは試していません。",
      ],
    },
    difficulty: {
      level: "green",
      note: { en: "A USB-C data cable and one flash command.", ja: "USB-Cケーブルでつなぎ、コマンドを1回実行すれば書き込めます。" },
    },
    build: [
      { href: "/build/seeed-reterminal-e1001", label: { en: "Open the reTerminal E1001 build", ja: "reTerminal E1001の作り方を見る" } },
      { href: "/muse/reterminal-e1001", label: { en: "Board specs and Muse support", ja: "ボードの仕様とMuse対応状況" } },
    ],
    image: { ...scene("fridge-calendar", "a Seeed reTerminal E1001 e-paper display showing a family calendar on a fridge door, resting on a printed ledge among magnets, a child's drawing and a note", "冷蔵庫のドアで印刷した小さな台に載せ、家族の予定を表示した Seeed reTerminal E1001（電子ペーパー）"), credit: SEEED_MODEL_CREDIT },
    community: [6, 15, 13, 16, 17],
    related: ["desk-buddy", "muse-stopwatch", "old-echo-muse-speaker"],
  },
  {
    slug: "desk-buddy",
    word: { en: "on your desk", ja: "机の上に" },
    title: { en: "Put your AI on your desk.", ja: "AIを、机の上に。" },
    tagline: {
      en: "A small desk companion you can talk to, with a face on its screen.",
      ja: "話しかけられる小さな相棒を机に。画面に顔が出ます。",
    },
    metaTitle: {
      en: "AI desk buddy on an M5Stack CoreS3 (Stack-chan style) · Hackshop",
      ja: "机の上にAIの相棒を｜M5Stack CoreS3でスタックチャン風に · Hackshop",
    },
    description: {
      en: "Give Muse a body on your desk: an M5Stack CoreS3 with a touch screen, speaker and mics. Board price, build steps and Stack-chan builds by other makers.",
      ja: "M5Stack CoreS3で、Museに机の上の体を。タッチ画面、スピーカー、マイク付き。ボードの価格、作り方、スタックチャンの作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A palm-size M5Stack cube with a 2-inch touch screen, a 1 W speaker and microphones.",
        "The full Muse interface: hold the power button to talk, settings on the touch screen.",
        "A start toward a Stack-chan robot. Community builders add servos so it nods and looks at you.",
      ],
      ja: [
        "2インチのタッチ画面、1Wスピーカー、マイクを備えた手のひらサイズのM5Stack。",
        "Museの全機能が使えます。電源ボタンを押して話し、設定はタッチ画面で。",
        "スタックチャンへの第一歩。コミュニティではサーボを足して、うなずいたりこちらを見たりさせています。",
      ],
    },
    howItWorks: {
      en: [
        MUSE_PAIR.en,
        "Hold PWR and speak. The CoreS3 sends your voice to Muse and plays the answer on its speaker.",
        "The camera, motion sensor and SD card aren't used by the Muse build yet.",
        "Moving Stack-chan bodies (servos and a printed shell) are community projects with their own firmware. See the builds below.",
      ],
      ja: [
        MUSE_PAIR.ja,
        "PWRボタンを押しながら話すと、CoreS3が声をMuseに送り、返事をスピーカーで再生します。",
        "カメラ、モーションセンサー、SDカードは、Museのビルドではまだ使われていません。",
        "動くスタックチャン（サーボと3Dプリントの外装）は、独自のファームウェアを使うコミュニティのプロジェクトです。下の作例をご覧ください。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK. Stack-chan builds below use Claude, Gemini Live or a self-hosted Hermes agent.",
      ja: "Muse Gadget SDK経由のMuse。下のスタックチャンの作例では、Claude、Gemini Live、自前のHermesエージェントが使われています。",
    },
    featured: "m5stack-cores3",
    alternatives: [
      {
        device: "m5stack-core2-v1-0",
        href: "/muse/core2-v1-0",
        note: { en: "The older M5Stack core that many Stack-chan builds use. Check its board page for Muse support.", ja: "多くのスタックチャンで使われている旧モデル。Museの対応状況はボードのページで確認してください。" },
      },
      {
        device: "waveshare-esp32-s3-touch-amoled-1-75c",
        href: "/muse/waveshare-amoled-1-75c",
        note: { en: "A round AMOLED face instead of a cube, with a printable desk stand.", ja: "四角い箱ではなく丸いAMOLEDの顔に。3Dプリントの卓上スタンドがあります。" },
      },
    ],
    extras: {
      en: [
        DATA_CABLE.en,
        "Optional: a Stack-chan kit, or servos and a printed shell, for a moving head. These are community designs that Hackshop hasn't tested.",
      ],
      ja: [
        DATA_CABLE.ja,
        "任意：頭を動かすなら、スタックチャンのキット、またはサーボと3Dプリントの外装。いずれもコミュニティの設計で、Hackshopでは試していません。",
      ],
    },
    difficulty: {
      level: "green",
      note: { en: "A USB-C data cable and one flash command over its own USB.", ja: "USB-Cケーブルで本体のUSBポートにつなぎ、コマンドを1回実行すれば書き込めます。" },
    },
    build: [
      { href: "/build/m5stack-cores3", label: { en: "Open the CoreS3 build", ja: "CoreS3の作り方を見る" } },
      { href: "/muse/cores3", label: { en: "Board specs and Muse support", ja: "ボードの仕様とMuse対応状況" } },
      { href: "/guides/plant-caretaker", label: { en: "Another CoreS3 project: plant caretaker guide", ja: "CoreS3でもう一つ：植物の世話ガイド" } },
    ],
    image: scene("desk-buddy", "an M5Stack CoreS3 with a simple face on its screen, sitting on a wooden desk beside a keyboard and a mug", "木の机の上でキーボードとマグカップの横に置き、画面に顔を表示した M5Stack CoreS3"),
    community: [12, 29, 30, 28, 24],
    related: ["ai-charm", "push-to-talk-remote", "claude-lamp"],
  },
  {
    slug: "ai-charm",
    word: { en: "on your keychain", ja: "キーホルダーに" },
    title: { en: "Put your AI on your keychain.", ja: "AIを、キーホルダーに。" },
    tagline: {
      en: "A round, glowing charm with an animated face. Press, talk, and it answers.",
      ja: "丸く光るお守りに、動く顔。押して話せば答えてくれます。",
    },
    metaTitle: {
      en: "AI charm on a round AMOLED (Waveshare 1.75C) · Hackshop",
      ja: "AIをキーホルダーに｜丸型AMOLED Waveshare 1.75C · Hackshop",
    },
    description: {
      en: "A round 1.75-inch AMOLED in an aluminum case running Muse with an animated face and push-to-talk. Board price, build steps and similar builds by other makers.",
      ja: "アルミケース入りの1.75インチ丸型AMOLEDに、動く顔のMuseを。押して話せば答えてくれます。ボードの価格、作り方、ほかのメイカーの作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A round 1.75-inch AMOLED touch screen (466 × 466) in a CNC aluminum case, 55 mm across.",
        "The full Muse interface: an animated avatar, push-to-talk, settings and pictures.",
        "Two microphones, a speaker and a motion sensor inside.",
        "Room for an optional internal battery.",
      ],
      ja: [
        "直径55mmのCNCアルミケースに、1.75インチ丸型AMOLEDタッチ画面（466×466）。",
        "Museの全機能：動くアバター、プッシュトゥトーク、設定、画像表示。",
        "マイク2つ、スピーカー、モーションセンサーを内蔵。",
        "内蔵バッテリーは別売りで追加できます。",
      ],
    },
    howItWorks: {
      en: [
        MUSE_PAIR.en,
        "Press to talk. Muse answers out loud and shows its face, text or a picture on the round screen.",
        "The thinking happens in Muse, not on the charm. The board handles the microphones, speaker and screen.",
      ],
      ja: [
        MUSE_PAIR.ja,
        "押して話すと、Museが声で答え、丸い画面に顔やテキスト、画像を表示します。",
        "考えるのはMuse側で、チャーム本体ではありません。ボードはマイク、スピーカー、画面を担当します。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK. The community charm below uses Gemini.",
      ja: "Muse Gadget SDK経由のMuse。下のコミュニティの作例ではGeminiが使われています。",
    },
    featured: "waveshare-esp32-s3-touch-amoled-1-75c",
    alternatives: [
      {
        device: "m5stack-stopwatch",
        href: "/muse/stopwatch",
        note: { en: "The same size of round AMOLED with physical buttons and a 450 mAh battery.", ja: "同じサイズの丸型AMOLEDに、物理ボタンと450mAhバッテリー付き。" },
      },
      {
        device: "waveshare-esp32-s3-touch-amoled-1-75",
        href: "/muse/waveshare-amoled-1-75",
        note: { en: "The bare-board version without the aluminum case.", ja: "アルミケースのない基板だけのモデル。" },
      },
    ],
    extras: {
      en: [DATA_CABLE.en, "Optional: a battery for the internal slot. Check Waveshare's documentation for the type."],
      ja: [DATA_CABLE.ja, "任意：内蔵用のバッテリー。種類はWaveshareの資料で確認してください。"],
    },
    caveats: {
      en: ["At 55 mm across, it's a big keychain. Hackshop has no keyring holder for it yet; the printable it lists is a desk stand."],
      ja: ["直径55mmなので、キーホルダーとしては大きめです。Hackshopにはまだキーリング用のホルダーがなく、用意している3Dプリント部品は卓上スタンドです。"],
    },
    difficulty: {
      level: "green",
      note: { en: "A USB-C data cable and one flash command.", ja: "USB-Cケーブルでつなぎ、コマンドを1回実行すれば書き込めます。" },
    },
    build: [
      { href: "/build/waveshare-esp32-s3-touch-amoled-1-75c", label: { en: "Open the Waveshare 1.75C build", ja: "Waveshare 1.75Cの作り方を見る" } },
      { href: "/muse/waveshare-amoled-1-75c", label: { en: "Board specs and Muse support", ja: "ボードの仕様とMuse対応状況" } },
    ],
    image: scene("ai-charm", "a Waveshare ESP32-S3-Touch-AMOLED-1.75C on a key ring with two keys, lying on a table (the keyring loop is illustrative)", "テーブルの上で 2 本の鍵と一緒にキーリングに付けた Waveshare ESP32-S3-Touch-AMOLED-1.75C（キーリング用の輪は想定）"),
    community: [19, 4, 11],
    related: ["muse-stopwatch", "push-to-talk-remote", "desk-buddy"],
  },
  {
    slug: "muse-stopwatch",
    word: { en: "in your pocket", ja: "ポケットに" },
    title: { en: "Put your AI in your pocket.", ja: "AIを、ポケットに。" },
    tagline: {
      en: "A round-screen pocket remote for Muse, with real buttons.",
      ja: "ボタン付きの丸い画面で、Museをポケットに。",
    },
    metaTitle: {
      en: "Muse in your pocket: M5Stack StopWatch (C152) · Hackshop",
      ja: "AIをポケットに｜M5Stack StopWatch（C152）でMuse · Hackshop",
    },
    description: {
      en: "Turn the M5Stack StopWatch into a pocket push-to-talk remote for Muse. Round AMOLED, real buttons, board price, build steps and builds by other makers.",
      ja: "M5Stack StopWatchを、Museのポケットリモコンに。丸型AMOLEDと物理ボタン。国内の販売店と価格、作り方、ほかのメイカーの作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A round 1.75-inch AMOLED touch screen (466 × 466) with colored buttons and a 450 mAh battery.",
        "On the standard Wi-Fi build, hold the blue top-right button to talk. Yellow toggles the speaker.",
        "Muse's reply shows on the round screen and plays through the speaker.",
      ],
      ja: [
        "カラーボタンと450mAhバッテリーを備えた、1.75インチ丸型AMOLEDタッチ画面（466×466）。",
        "標準のWi-Fi版では、右上の青ボタンを押しながら話します。黄ボタンでスピーカーを切り替えます。",
        "Museの返事は丸い画面に表示され、スピーカーからも聞こえます。",
      ],
    },
    howItWorks: {
      en: [
        "Flash the Muse gadget firmware over the StopWatch's own USB with one command.",
        "Pair it in the Muse app: Settings → Devices, turn on developer mode, then Add Device.",
        "Hold blue, talk, let go. Muse answers on the screen and the speaker.",
        "Live-call and BLE builds swap the blue and yellow buttons.",
      ],
      ja: [
        "StopWatch本体のUSBポートにつなぎ、コマンドを1回実行してMuse用のファームウェアを書き込みます。",
        "Museアプリの「Settings → Devices」で開発者モードを有効にし、「Add Device」でペアリングします。",
        "青ボタンを押して話し、離します。Museが画面とスピーカーで答えます。",
        "通話版とBLE版では、青と黄のボタンの役割が逆になります。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK. One community build below adds an Irodori TTS voice.",
      ja: "Muse Gadget SDK経由のMuse。下の作例の一つは、声にIrodori TTSを使っています。",
    },
    featured: "m5stack-stopwatch",
    alternatives: [
      {
        device: "waveshare-esp32-s3-touch-amoled-1-75c",
        href: "/muse/waveshare-amoled-1-75c",
        note: { en: "The same size of round AMOLED in a CNC aluminum case.", ja: "同じサイズの丸型AMOLEDを、CNCアルミケースに収めたモデル。" },
      },
      {
        device: "m5stack-sticks3",
        href: "/muse/sticks3",
        note: { en: "Smaller and cheaper, with a 1.14-inch screen and a magnetic back.", ja: "より小さく安価。1.14インチ画面とマグネット付きの背面。" },
      },
    ],
    extras: { en: [DATA_CABLE.en], ja: [DATA_CABLE.ja] },
    difficulty: {
      level: "green",
      note: { en: "It flashes over its own USB with one command.", ja: "本体のUSBポートにつなぎ、コマンドを1回実行すれば書き込めます。" },
    },
    build: [
      { href: "/muse/stopwatch", label: { en: "Open the StopWatch guide", ja: "StopWatchのガイドを見る" } },
      { href: "/build/m5stack-stopwatch", label: { en: "Parts list and flash steps", ja: "部品リストと書き込み手順" } },
    ],
    image: scene("muse-stopwatch", "an M5Stack StopWatch (C152) peeking out of the back pocket of a pair of jeans, its screen showing Hold to talk", "ジーンズの後ろポケットから顔を出し、画面に「Hold to talk」と表示した M5Stack StopWatch（C152）"),
    community: [7, 8],
    related: ["ai-charm", "push-to-talk-remote", "fridge-calendar"],
  },
  {
    slug: "claude-lamp",
    word: { en: "on a desk signal", ja: "卓上サインに" },
    title: { en: "A desk signal that lights up when Claude needs you.", ja: "Claudeに呼ばれたら光って知らせる卓上サイン。" },
    tagline: {
      en: "A tiny desk buddy that shows what Claude is doing and lets you approve a prompt with a button.",
      ja: "Claudeの作業状況を小さな画面に。確認が必要なときは、ボタンで許可・拒否できます。",
    },
    metaTitle: {
      en: "A desk signal for Claude Code approvals (M5StickC Plus2) · Hackshop",
      ja: "Claudeの確認待ちを画面で知らせる｜M5StickC Plus2 · Hackshop",
    },
    description: {
      en: "A small stick on your desk whose screen lights up when Claude Code or Cowork needs approval. How Anthropic's open-source buddy works, the board and what to check first.",
      ja: "Claude CodeやCoworkが許可を求めると、机の上のM5StickC Plus2の画面が点灯して知らせます。Anthropicが公開しているデスクバディの仕組みとボード、始める前に確認することを紹介します。",
    },
    whatYouGet: {
      en: [
        "A pocket-size screen that sleeps when nothing is happening, wakes when a session starts and looks impatient when an approval is waiting.",
        "Approve or deny Claude Code and Cowork permission prompts with the front and side buttons.",
        "Animated pets, or your own GIF character.",
      ],
      ja: [
        "何もないときは眠り、セッションが始まると起き、確認待ちがあるとそわそわする小さな画面。",
        "Claude CodeとCoworkの許可確認を、正面と側面のボタンで許可・拒否できます。",
        "アニメーションするペット、または自分で用意したGIFキャラクター。",
      ],
    },
    howItWorks: {
      en: [
        "The Claude desktop app for macOS and Windows can talk to small devices over Bluetooth LE. Turn on developer mode, then open Developer → Open Hardware Buddy.",
        "Anthropic's open-source example firmware turns an M5StickC Plus into that device.",
        "When Claude needs a yes or no, the stick wakes its screen. Press A to approve or B to deny.",
        "Building your own? Anthropic documents the Bluetooth protocol, so other boards can do the same job.",
      ],
      ja: [
        "macOSとWindows版のClaudeデスクトップアプリは、Bluetooth LEで小さな機器とつながります。開発者モードを有効にして、「Developer → Open Hardware Buddy」を開きます。",
        "Anthropicが公開しているサンプルのファームウェアで、M5StickC Plusがその機器になります。",
        "Claudeが許可を求めると、画面が点灯します。Aボタンで許可、Bボタンで拒否します。",
        "自作もできます。AnthropicがBluetoothの通信仕様を公開しているので、ほかのボードでも同じ仕組みを作れます。",
      ],
    },
    ai: {
      en: "Claude: Claude Code and Cowork in the Claude desktop app, over Bluetooth LE. Not Muse.",
      ja: "Claude（ClaudeデスクトップアプリのClaude CodeとCowork、Bluetooth LE経由）。Museではありません。",
    },
    featured: "m5stack-stickc-plus2",
    untimed: true,
    alternatives: [
      {
        device: "m5stack-sticks3",
        href: "/muse/sticks3",
        note: { en: "M5Stack's current stick, with a real speaker. It would also need a driver fork for this firmware.", ja: "M5Stackの現行モデルで、スピーカー付き。このファームウェアを使うには、同じくドライバーの差し替えが必要です。" },
      },
    ],
    extras: {
      en: [DATA_CABLE.en, "PlatformIO Core on your computer.", "The Claude desktop app for macOS or Windows, with developer mode on."],
      ja: [DATA_CABLE.ja, "パソコンにインストールしたPlatformIO Core。", "macOSまたはWindows版のClaudeデスクトップアプリ（開発者モードを有効化）。"],
    },
    caveats: {
      en: [
        "Anthropic's firmware is written for the original M5StickC Plus. The StickC Plus2 needs a fork that swaps the display, motion and button drivers. Hackshop hasn't tested one.",
        "M5Stack lists the StickC Plus2 as end of life. Buy the StickS3 unless you already own a Plus2.",
        "Hackshop's StickC Plus2 build installs Muse, not this desk signal. Use its page for the backup and USB steps.",
      ],
      ja: [
        "Anthropicのファームウェアは初代M5StickC Plus向けです。StickC Plus2では、画面・モーション・ボタンのドライバーを差し替えたフォークが必要で、Hackshopではまだ試していません。",
        "M5StackはStickC Plus2を生産終了としています。手元にない場合はStickS3を選んでください。",
        "HackshopのStickC Plus2のビルドはMuse用で、この卓上サインとは別物です。バックアップとUSB接続の手順を確認するときに使ってください。",
      ],
    },
    difficulty: {
      level: "blue",
      note: {
        en: "PlatformIO, an 8 MB flash backup first, and a driver fork for the Plus2.",
        ja: "PlatformIOの利用、事前の8MBバックアップ、Plus2用のドライバー差し替えが必要です。",
      },
    },
    build: [
      { href: "https://github.com/anthropics/claude-desktop-buddy", label: { en: "Anthropic's claude-desktop-buddy firmware", ja: "Anthropicのclaude-desktop-buddy（英語）" } },
      { href: "/muse/stickc-plus2", label: { en: "StickC Plus2 board page: USB setup and backup", ja: "StickC Plus2のページ：USB接続とバックアップ" } },
      { href: "/tools/esp32-port-finder", label: { en: "Find the stick's USB port", ja: "USBポートを探す" } },
      {
        href: "https://www.autonomous.ai/lamp",
        label: {
          en: "Ready-made alternative: Autonomous Lamp, an open-source desk lamp robot (not tested by Hackshop)",
          ja: "完成品の選択肢：オープンソースのデスクランプロボット Autonomous Lamp（Hackshop未検証、英語）",
        },
      },
    ],
    image: scene("claude-lamp", "an M5Stack StickC Plus2 standing on its side on a desk mat in the evening, its screen reading Claude needs you, Approve? and casting an orange glow on the mat, with a laptop and a mug out of focus behind it", "夕方の机のマットの上に横向きに立て、画面に「Claude needs you」「Approve?」と表示してマットをオレンジ色に照らす M5Stack StickC Plus2（後ろにぼやけたノートパソコンとマグカップ）"),
    community: [37, 36],
    related: ["push-to-talk-remote", "desk-buddy", "ai-charm"],
  },
  {
    slug: "push-to-talk-remote",
    word: { en: "on a button", ja: "ボタンひとつに" },
    title: { en: "Talk to your AI with one button.", ja: "ボタンひとつで、AIと話す。" },
    tagline: {
      en: "A pocket stick you hold to talk. Muse answers through its speaker.",
      ja: "押して話すだけのポケットリモコン。Museがスピーカーで答えます。",
    },
    metaTitle: {
      en: "Push-to-talk AI remote on an M5Stack StickS3 · Hackshop",
      ja: "押して話すAIリモコン｜M5Stack StickS3 · Hackshop",
    },
    description: {
      en: "Hold a button, ask, let go: an M5Stack StickS3 as a pocket push-to-talk remote for Muse. Board price, build steps and dictation and agent remotes by other makers.",
      ja: "ボタンを押して質問し、離すだけ。M5Stack StickS3をMuseのポケットリモコンに。ボードの価格、作り方、音声入力やエージェント用の作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A 48 × 24 mm stick with a 1.14-inch screen, a microphone, a 1 W speaker and a magnetic back.",
        "The full Muse interface: push-to-talk, a two-button menu and pictures.",
        "A 250 mAh battery, small enough for a pocket.",
      ],
      ja: [
        "48×24mmの本体に、1.14インチ画面、マイク、1Wスピーカー、マグネット付きの背面。",
        "Museの全機能：プッシュトゥトーク、2ボタンのメニュー、画像表示。",
        "250mAhのバッテリーで、ポケットに入る大きさです。",
      ],
    },
    howItWorks: {
      en: [
        "The first flash needs a short UiFlow2 REPL snippet to turn USB serial on, plus an 8 MB backup. Hackshop's build page walks you through it.",
        "Pair the stick in the Muse app.",
        "Hold the button, speak, let go. Muse replies out loud and on the screen.",
        "Prefer dictation or another agent? Community firmware turns the same stick into a Mac dictation key or a Hermes agent remote (below).",
      ],
      ja: [
        "最初の書き込みでは、UiFlow2のREPLで短いコードを実行してUSBシリアルを有効にし、8MBのバックアップを取ります。手順はHackshopのビルドページにあります。",
        "Museアプリでペアリングします。",
        "ボタンを押して話し、離します。Museが声と画面で答えます。",
        "Macの音声入力キーにしたり、Hermesエージェントのリモコンにしたりするコミュニティのファームウェアもあります（下記）。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK. Community versions below use macOS dictation or a Hermes agent.",
      ja: "Muse Gadget SDK経由のMuse。下の作例では、macOSへの音声入力やHermesエージェントが使われています。",
    },
    featured: "m5stack-sticks3",
    alternatives: [
      {
        device: "m5stack-stickc-plus2",
        href: "/muse/stickc-plus2",
        note: { en: "The older stick. It has a buzzer instead of a speaker, so replies show as text. End of life.", ja: "旧モデル。スピーカーではなくブザーなので、返事は主に画面の文字で読みます。生産終了品です。" },
      },
      {
        device: "m5stack-stopwatch",
        href: "/muse/stopwatch",
        note: { en: "A round AMOLED and colored buttons instead of a stick.", ja: "スティック型ではなく、丸型AMOLEDとカラーボタンのモデル。" },
      },
    ],
    extras: { en: [DATA_CABLE.en], ja: [DATA_CABLE.ja] },
    difficulty: {
      level: "blue",
      note: {
        en: "The first flash needs a UiFlow2 REPL snippet to turn USB serial on, an 8 MB backup and --after no-reset.",
        ja: "最初の書き込みに、USBシリアルを有効にするUiFlow2のコード、8MBのバックアップ、--after no-resetの指定が必要です。",
      },
    },
    build: [
      { href: "/build/m5stack-sticks3", label: { en: "Open the StickS3 build", ja: "StickS3の作り方を見る" } },
      { href: "/muse/sticks3", label: { en: "Board specs and Muse support", ja: "ボードの仕様とMuse対応状況" } },
    ],
    image: scene("push-to-talk-remote", "an M5Stack StickS3 on a wooden bedside table next to a lamp base, books and reading glasses, its screen showing Hold to talk", "木のベッド脇テーブルでランプの台、本、老眼鏡の横に置き、画面に「Hold to talk」と表示した M5Stack StickS3"),
    community: [33, 34, 20],
    related: ["muse-stopwatch", "claude-lamp", "ai-charm"],
  },
  {
    slug: "old-echo-muse-speaker",
    word: { en: "on your old Echo", ja: "古いEchoに" },
    title: { en: "Put your AI on your old Echo.", ja: "AIを、古いEchoに。" },
    tagline: {
      en: "Replace Alexa with Muse on an Echo Show 5 (2nd gen). Expert only: the unlock can brick it.",
      ja: "Echo Show 5（第2世代）のAlexaをMuseに置き換えます。上級者向け：アンロックで起動しなくなるおそれがあります。",
    },
    metaTitle: {
      en: "Replace Alexa with Muse on an Echo Show 5 (2nd gen) · Hackshop",
      ja: "古いEcho Show 5（第2世代）をMuseのスピーカーに · Hackshop",
    },
    description: {
      en: "Reuse an Echo Show 5 (2nd gen) as a Muse speaker with a local wake word. Exact model check, brick risk, privacy notes and the community build it's based on.",
      ja: "Echo Show 5（第2世代）を、ローカルのウェイクワードで動くMuseのスピーカーに。型番の確認、文鎮化のリスク、プライバシー、元になったコミュニティの作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A smart display you already own, running a small Linux image instead of Alexa.",
        "A local \"Hey Muse\" wake word, with Muse answering through the Echo's speaker and screen.",
        "No Alexa or Amazon cloud services after the switch.",
      ],
      ja: [
        "手元のスマートディスプレイを、Alexaの代わりに小さなLinuxで動かします。",
        "ローカルで動く「Hey Muse」のウェイクワード。Museが本体のスピーカーと画面で答えます。",
        "置き換え後は、AlexaやAmazonのクラウドサービスを使いません。",
      ],
    },
    howItWorks: {
      en: [
        "Confirm the exact model first: Echo Show 5 2nd gen, model number C76N8S, codename cronos.",
        "Unlock the bootloader and install TECHO5 Linux by following the upstream guide. You run every destructive step yourself.",
        "Install Hey Muse, which pairs the Echo with the Muse app and listens for the wake word on the device.",
        "Privacy: after the wake word, up to 60 seconds of audio is uploaded to and kept by Muse. Cloud text-to-speech also receives the answer text.",
      ],
      ja: [
        "まず型番を確認します。Echo Show 5 第2世代、型番C76N8S、コードネームcronosです。",
        "上流のガイドに沿ってブートローダーをアンロックし、TECHO5（Linux）を入れます。機器を書き換える作業は、すべてご自身で行います。",
        "Hey Museを入れると、EchoがMuseアプリとペアリングされ、ウェイクワードを本体で聞き取ります。",
        "プライバシー：ウェイクワードの後、最大60秒の音声がMuseに送られて保存されます。クラウドの音声合成にも返答のテキストが送られます。",
      ],
    },
    ai: {
      en: "Muse, through the community Hey Muse project on TECHO5 Linux.",
      ja: "Muse。TECHO5（Linux）上で動く、コミュニティ製のHey Museを経由します。",
    },
    featured: "amazon-echo-show-5-2nd-gen-techo5",
    alternatives: [
      {
        device: "amazon-echo-show-5-1st-gen-techo5",
        href: "/firmware/techo5-echo-show-5-1",
        note: { en: "TECHO5 has a playbook for it, but Hey Muse was tested only on the 2nd gen.", ja: "TECHO5の手順はありますが、Hey Museが試されたのは第2世代だけです。" },
      },
      {
        device: "amazon-echo-show-8-1st-gen-techo5",
        href: "/firmware/techo5-echo-show-8-1",
        note: { en: "A bigger screen with a TECHO5 playbook. Hey Muse is untested on it.", ja: "画面の大きいモデル。TECHO5の手順はありますが、Hey Museは未確認です。" },
      },
    ],
    extras: {
      en: [
        "A computer with USB access to the Echo.",
        "The backups and TWRP recovery the playbook lists, read back on a second machine before any write.",
        "amonet v2.0.1 or later, and the LineageOS 18.1 cronos build the TECHO5 guide names.",
      ],
      ja: [
        "EchoとUSBでつなげるパソコン。",
        "手順書にあるバックアップとTWRPリカバリー。書き込みの前に、別のパソコンで読めることを確かめます。",
        "amonet v2.0.1以降と、TECHO5のガイドが指定するcronos用LineageOS 18.1。",
      ],
    },
    caveats: {
      en: [
        "Hey Muse was tested on one Echo Show 5 2nd gen. The Echo Dot seen in the author's video is not documented.",
        "Hackshop has no checked price for a used Echo Show 5. This is for an Echo you already own.",
      ],
      ja: [
        "Hey Museが試されたのはEcho Show 5 第2世代の1台です。作者の動画に映るEcho Dotは手順がありません。",
        "中古のEcho Show 5の価格はHackshopでは確認していません。手元にあるEchoを使う前提です。",
      ],
    },
    difficulty: {
      level: "black",
      note: {
        en: "A bootloader exploit, partition work and recovery backups. Brick risk is high.",
        ja: "ブートローダーの脆弱性を使ったアンロック、パーティション作業、リカバリー用のバックアップが必要です。文鎮化のリスクは高めです。",
      },
    },
    safety: {
      text: {
        en: "Hackshop rates brick risk high on this playbook. The unlock uses a bootloader exploit, can brick the Echo, voids any remaining warranty and wipes its data. Destructive steps are human-run only: Hackshop and its MCP tools match model numbers and prepare a checklist, and you run the upstream steps yourself. Hackshop doesn't host firmware files.",
        ja: "Hackshopはこの手順の文鎮化リスクを「高」としています。アンロックにはブートローダーの脆弱性を使い、起動しなくなるおそれ、残っている保証が無効になること、データが消えることがあります。機器を書き換える作業は、必ず持ち主本人が行います。Hackshopとそのツールが行うのは、型番の照合と確認項目の整理までです。Hackshopはファームウェアのファイルを配布していません。",
      },
      links: [
        { href: "/firmware/amazon-echo", label: { en: "Which Echo models can run custom firmware", ja: "カスタムファームウェアが動くEchoの機種" } },
        { href: "/firmware/techo5-echo-show-5-2", label: { en: "TECHO5 playbook for the Echo Show 5 (2nd gen)", ja: "Echo Show 5（第2世代）のTECHO5手順" } },
      ],
    },
    build: [
      { href: "/firmware/techo5-echo-show-5-2", label: { en: "Open the Echo Show 5 (2nd gen) playbook", ja: "Echo Show 5（第2世代）の手順を見る" } },
      { href: "/reverse-engineering/echo-show-5-2nd-gen-hey-muse", label: { en: "Hey Muse library record", ja: "Hey Museの記録" } },
      { href: "/firmware/amazon-echo", label: { en: "All Echo firmware playbooks", ja: "Echoのファームウェア一覧" } },
    ],
    image: scene("old-echo-muse-speaker", "an Amazon Echo Show 5 (2nd gen) on a bookshelf, showing the time and a listening wave", "本棚に置き、時刻と音声待ちの波形を表示した Amazon Echo Show 5（第2世代）"),
    community: [1],
    related: ["fridge-calendar", "desk-buddy", "push-to-talk-remote"],
  },
];

export function useCaseFor(slug: string): UseCase | undefined {
  return USE_CASES.find((u) => u.slug === slug);
}
