import { SEEED_MODEL_CREDIT } from "../render-credits";
import type { DifficultyLevel } from "../ui/difficulty";
import type { UsesLocale } from "./community";
import { startableUse } from "./build";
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
  | "old-echo-muse-speaker"
  | "pocket-muse-phone"
  | "morning-printer"
  | "agent-status-board"
  | "plane-radar"
  | "touchscreen-chess"
  | "room-air-sensor";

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
  /** Verb-first project name for the home page's project cards ("Make a family calendar"). */
  projectTitle: Text;
  /** The Muse SDK supports the featured board only as experimental: cards say so. */
  experimental?: boolean;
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
  /** The catalog model in the image is only a comparison when the reference firmware targets a different board. */
  referenceBoard?: string;
  alternatives: Array<{
    device: string;
    href: string;
    note: Text;
    /** Comparisons explain incompatibility. A prototype is a separate, untested build idea. */
    fit?: "comparison" | "prototype";
  }>;
  extras: List;
  difficulty: { level: DifficultyLevel; note: Text };
  /** The catalog's setup time is for the Muse build, not this firmware. */
  untimed?: boolean;
  /**
   * Price wording for a featured board whose catalog entry has no structured
   * price (a seller listing in its notes, or a listing that has gone). Short
   * for the hero fact and index card, long for the board card.
   */
  priceNote?: { short: Text; long: Text };
  /** The exact model to buy when the catalog entry covers a series and links another variant. */
  buy?: { url: string; priceUsd: number; checked: string };
  /** Honest caveats shown under "What you need". */
  caveats?: List;
  /** Primary build link first. */
  build: UsesLink[];
  /** Firmware safety framing for playbooks with destructive steps. */
  safety?: { text: Text; links: UsesLink[] };
  image: {
    src: string;
    poster: string;
    /** 2400 px copy for dense screens. */
    large: string;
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

// In-place scene renders (scripts/blender/rooms/): the device, built from the maker's
// CAD or measured drawings, placed where the use case puts it. The room is retouched by an image model, the
// device is the exact render (see docs/scene-asset-credits.md). Never photos; the alt
// text names the device and the place.
const INDICATOR_MODEL_CREDIT = {
  text: {
    en: "SenseCAP Indicator model: Seeed Studio, CC BY-SA 4.0",
    ja: "SenseCAP Indicator のモデル：Seeed Studio（CC BY-SA 4.0）",
  },
  href: "https://creativecommons.org/licenses/by-sa/4.0/",
};

const scene = (slug: UseSlug, en: string, ja: string) => ({
  src: `/scenes/${slug}.webp`,
  poster: `/scenes/${slug}-960.webp`,
  large: `/scenes/${slug}-2400.webp`,
  width: 1600,
  height: 1200,
  posterWidth: 960,
  alt: { en: `Concept image: ${en}`, ja: `イメージ画像：${ja}` },
});

const MUSE_PAIR: Text = {
  en: "Flash the Muse gadget firmware over USB-C, then pair the board in the Muse app (Settings → Devices, after turning on Allow community devices under Developer mode).",
  ja: "USB-CでMuse用のファームウェアを書き込み、Museアプリの「Settings → Devices → Developer mode」で「Allow community devices」をオンにしてからペアリングします。",
};
/** The CYD has no structured catalog price: its one checked listing is gone. */
const CYD_PRICE: { short: Text; long: Text } = {
  short: { en: "About US$14, often out of stock", ja: "約US$13.90（米ドル、在庫切れが多い）" },
  long: {
    en: "Makerfabs listed it at US$13.90 on Oct 14, 2026, out of stock, and the page was gone by Dec 15, 2026. Other shops sell look-alike boards: check for 2432S028R and the PCB revision before you buy.",
    ja: "Makerfabsでは2026年10月14日にUS$13.90（在庫切れ）で、12月15日には商品ページがなくなっていました。ほかの店では似たボードも売られているので、購入前に2432S028Rの型番と基板リビジョンを確認してください。",
  },
};
const DATA_CABLE: Text = {
  en: "A USB-C data cable and a computer for the first flash. A charge-only cable won't work.",
  ja: "最初の書き込みに使うパソコンと、データ通信対応のUSB-Cケーブル。充電専用ケーブルでは認識されません。",
};

export const USE_CASES: UseCase[] = [
  {
    ...startableUse("fridge-calendar"),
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
    alternatives: [
      {
        device: "seeed-reterminal-e1002",
        href: "/muse/reterminal-e1002",
        note: { en: "The color sibling: 7.3-inch, six-color E Ink Spectra 6.", ja: "カラー版。7.3インチ、6色のE Ink Spectra 6。" },
      },
      {
        device: "seeed-reterminal-sticky",
        fit: "prototype",
        href: "/displays/sticky-calendar",
        note: {
          en: "The small one: Hackshop's open calendar firmware for the $49.90 Sticky's 3.97-inch e-paper. Compiles and passes parser tests; not yet run on a physical Sticky.",
          ja: "小さな選択肢。49.90ドルのStickyの3.97インチ電子ペーパー用に、Hackshopがカレンダーのファームウェアを公開しています。ビルドと解析テストは確認済みで、実機ではまだ動かしていません。",
        },
      },
      {
        device: "apple-ipad-mini-4",
        fit: "prototype",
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
    image: { ...scene("fridge-calendar", "a white Seeed reTerminal E1001 e-paper display in a grey printed ledge on a brushed steel fridge door, showing Tuesday's plan beside a shopping list under a round magnet", "ステンレスの冷蔵庫のドアで、印刷したグレーの台に載せて火曜日の予定を表示した白い Seeed reTerminal E1001（電子ペーパー）。横に丸い磁石で留めた買い物メモ"), credit: SEEED_MODEL_CREDIT },
    community: [6, 15, 13, 16, 17],
    related: ["desk-buddy", "muse-stopwatch", "old-echo-muse-speaker"],
  },
  {
    ...startableUse("desk-buddy"),
    word: { en: "on your desk", ja: "机の上に" },
    title: { en: "Put your AI on your desk.", ja: "AIを、机の上に。" },
    tagline: {
      en: "A small desk companion you can talk to, with a face on its screen.",
      ja: "話しかけられる小さな相棒を机に。画面に顔が出ます。",
    },
    metaTitle: {
      en: "AI desk buddy on an M5Stack CoreS3 (Stack-chan style) · Hackshop",
      ja: "スタックチャンでMuseを使うには？CoreS3単体との違いと作り方 · Hackshop",
    },
    description: {
      en: "Give Muse a body on your desk: an M5Stack CoreS3 with a touch screen, speaker and mics. Board price, build steps, and official and community Stack-chan builds.",
      ja: "机の上でMuseに話しかけるならCoreS3、首を動かすならM5Stack Stack-Chan（K151）。必要な部品と対応手順、コミュニティの作例を比較します。",
    },
    whatYouGet: {
      en: [
        "A palm-size M5Stack cube with a 2-inch touch screen, a 1 W speaker and microphones.",
        "The full Muse interface: hold the power button to talk, settings on the touch screen.",
        "A start toward a Stack-chan robot. M5Stack's Stack-Chan kit is now an official Muse board: its head turns and nods while Muse listens, thinks and talks.",
      ],
      ja: [
        "2インチのタッチ画面、1Wスピーカー、マイクを備えた手のひらサイズのM5Stack。",
        "Museの全機能が使えます。電源ボタンを押して話し、設定はタッチ画面で。",
        "スタックチャンへの第一歩。M5StackのStack-Chanキットは、いまではMuseの公式対応ボードです。Museが聞く、考える、話すのに合わせて頭が向きを変え、うなずきます。",
      ],
    },
    howItWorks: {
      en: [
        MUSE_PAIR.en,
        "Hold PWR and speak. The CoreS3 sends your voice to Muse and shows the answer as captions. Turn on live voice calls in the build to hear Muse talk back on its speaker.",
        "The camera, motion sensor and SD card aren't used by the Muse build yet.",
        "For a moving head, the M5Stack Stack-Chan kit runs the official Muse build (tools/muse/board.sh build stackchan) and its servos follow what Muse is doing. See its board page. The other Stack-chan bodies below are community projects with their own firmware.",
      ],
      ja: [
        MUSE_PAIR.ja,
        "PWRボタンを押しながら話すと、CoreS3が声をMuseに送り、返事を字幕で表示します。ビルドでライブ音声通話を有効にすれば、Museの声をスピーカーで聞けます。",
        "カメラ、モーションセンサー、SDカードは、Museのビルドではまだ使われていません。",
        "頭を動かしたいなら、M5StackのStack-ChanキットでMuseの公式ビルド（tools/muse/board.sh build stackchan）が動き、サーボがMuseの状態に合わせて動きます。ボードのページをご覧ください。下にあるほかのスタックチャンは、独自のファームウェアを使うコミュニティのプロジェクトです。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK. Stack-chan builds below use Claude, Gemini Live or a self-hosted Hermes agent.",
      ja: "Muse Gadget SDK経由のMuse。下のスタックチャンの作例では、Claude、Gemini Live、自前のHermesエージェントが使われています。",
    },
    alternatives: [
      {
        device: "m5stack-stackchan",
        href: "/muse/stackchan",
        note: { en: "The Stack-Chan kit: a CoreS3 on a pan/tilt base. An official Muse board whose head moves with Muse.", ja: "CoreS3をパン・チルト台に載せたStack-Chanキット。Museの公式対応ボードで、Museに合わせて頭が動きます。" },
      },
      {
        device: "m5stack-core2-v1-0",
        href: "/muse/core2-v1-0",
        note: { en: "The older M5Stack core that many community Stack-chan builds use. Muse supports it, with push-to-talk on its touch strip.", ja: "コミュニティのスタックチャンで多く使われている旧モデル。Museに対応しており、タッチストリップでプッシュ・トゥ・トークできます。" },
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
        "Optional: for a moving head, get M5Stack's Stack-Chan kit instead, which includes a CoreS3 and is an official Muse board, or add servos and a printed shell from a community design Hackshop hasn't tested.",
      ],
      ja: [
        DATA_CABLE.ja,
        "任意：頭を動かすなら、代わりにCoreS3入りでMuseの公式対応ボードでもあるM5StackのStack-Chanキットを選ぶか、コミュニティの設計によるサーボと3Dプリントの外装を足します（コミュニティの設計はHackshopでは試していません）。",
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
    image: scene("desk-buddy", "an M5Stack CoreS3 showing a simple smiling face, on a wooden desk by a window with a keyboard, a stoneware mug and a notebook around it", "窓辺の木の机で、キーボード、陶器のマグカップ、ノートのそばに置き、画面に笑顔を表示した M5Stack CoreS3"),
    community: [12, 29, 30, 28, 24],
    related: ["ai-charm", "push-to-talk-remote", "claude-lamp"],
  },
  {
    ...startableUse("ai-charm"),
    word: { en: "on your keychain", ja: "キーホルダーに" },
    title: { en: "Put your AI on your keychain.", ja: "Muse Charmのような丸型AIチャームを自作する" },
    tagline: {
      en: "A round, glowing charm with an animated face. Press, talk, and it answers.",
      ja: "Waveshare 1.75Cを使った自作例です。まずは机の上で話しかけて、丸い画面にMuseの返事が出るか確かめます。",
    },
    metaTitle: {
      en: "AI charm on a round AMOLED (Waveshare 1.75C) · Hackshop",
      ja: "Muse Charmと自作ガジェットの違い｜丸型AIチャームの作り方 · Hackshop",
    },
    description: {
      en: "A round 1.75-inch AMOLED in an aluminum case running Muse with an animated face and push-to-talk. Board price, build steps and similar builds by other makers.",
      ja: "MetaのMuse Charmと自作ガジェットはどう違う？ Waveshare 1.75CとMuse Gadget SDKで丸型のAIチャームを作る手順、必要な部品、電池と取り付け方法の注意点を紹介します。",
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
        "動くアバター、プッシュトゥトーク、設定画面、画像表示が使えます。",
        "マイク2つ、スピーカー、モーションセンサーを内蔵。",
        "内蔵バッテリーは別売りで追加できます。",
      ],
    },
    howItWorks: {
      en: [
        MUSE_PAIR.en,
        "Press to talk. Muse shows its face, its reply as text, or a picture on the round screen. To hear it, turn on live voice calls in the build.",
        "The thinking happens in Muse, not on the charm. The board handles the microphones, speaker and screen.",
      ],
      ja: [
        MUSE_PAIR.ja,
        "押して話すと、丸い画面にMuseの顔や返事のテキスト、画像が表示されます。声で聞くには、ビルドでライブ音声通話を有効にします。",
        "考えるのはMuse側で、チャーム本体ではありません。ボードはマイク、スピーカー、画面を担当します。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK. The community charm below uses Gemini.",
      ja: "Muse Gadget SDK経由のMuse。下のコミュニティの作例ではGeminiが使われています。",
    },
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
    image: scene("ai-charm", "a Waveshare ESP32-S3-Touch-AMOLED-1.75C on a steel key ring with two keys, lying on a dark wooden table, its round screen showing a smiling face (the keyring loop is illustrative)", "濃い色の木のテーブルで、2 本の鍵と一緒に金属のキーリングに付けた Waveshare ESP32-S3-Touch-AMOLED-1.75C。丸い画面に笑顔を表示（キーリング用の輪は想定）"),
    community: [19, 4],
    related: ["muse-stopwatch", "push-to-talk-remote", "desk-buddy"],
  },
  {
    ...startableUse("muse-stopwatch"),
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
        "Muse's reply shows as text on the round screen. To hear it, turn on live voice calls in the build.",
      ],
      ja: [
        "カラーボタンと450mAhバッテリーを備えた、1.75インチ丸型AMOLEDタッチ画面（466×466）。",
        "標準のWi-Fi版では、右上の青ボタンを押しながら話します。黄ボタンでスピーカーを切り替えます。",
        "Museの返事は丸い画面にテキストで表示されます。声で聞くには、ビルドでライブ音声通話を有効にします。",
      ],
    },
    howItWorks: {
      en: [
        "Flash the Muse gadget firmware over the StopWatch's own USB with one command.",
        "Pair it in the Muse app: under Settings → Devices → Developer mode, turn on Allow community devices, then Add Device.",
        "Hold blue, talk, let go. Muse answers on the screen.",
        "Live-call and BLE builds swap the blue and yellow buttons.",
      ],
      ja: [
        "StopWatch本体のUSBポートにつなぎ、コマンドを1回実行してMuse用のファームウェアを書き込みます。",
        "Museアプリの「Settings → Devices → Developer mode」で「Allow community devices」をオンにし、「Add Device」でペアリングします。",
        "青ボタンを押して話し、離します。Museが画面で答えます。",
        "通話版とBLE版では、青と黄のボタンの役割が逆になります。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK. One community build below adds an Irodori TTS voice.",
      ja: "Muse Gadget SDK経由のMuse。下の作例の一つは、声にIrodori TTSを使っています。",
    },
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
    image: scene("muse-stopwatch", "an M5Stack StopWatch (C152) on a wooden desk beside a notebook, its round screen showing a microphone and Hold to talk", "木の机でノートの横に置いた M5Stack StopWatch（C152）。丸い画面にマイクと「Hold to talk」を表示"),
    community: [7, 8],
    related: ["ai-charm", "push-to-talk-remote", "fridge-calendar"],
  },
  {
    slug: "claude-lamp",
    word: { en: "on a desk signal", ja: "卓上サインに" },
    title: { en: "A desk signal that lights up when Claude needs you.", ja: "Claudeに呼ばれたら光って知らせる卓上サイン。" },
    projectTitle: { en: "Know when Claude needs you", ja: "Claudeに呼ばれたらすぐ気づく" },
    tagline: {
      en: "Anthropic’s desk signal runs on the original M5StickC Plus. Ports for the pictured Plus2 and the StickS3 are untested.",
      ja: "Claudeの確認待ちを画面で知らせる初代M5StickC Plus用の作例です。画像のPlus2とStickS3への移植は未検証です。",
    },
    metaTitle: {
      en: "Claude Code desk signal for the original M5StickC Plus · Hackshop",
      ja: "Claudeの確認待ちを画面で知らせる｜初代M5StickC Plus · Hackshop",
    },
    description: {
      en: "Check Claude Code or Cowork requests on an original M5StickC Plus. See Anthropic’s firmware and why the Plus2 and StickS3 need separate driver work.",
      ja: "Claude CodeやCoworkの許可要求を初代M5StickC Plusに表示する仕組みと、AnthropicのサンプルをPlus2やStickS3に移植する際の注意点を紹介します。",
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
    referenceBoard: "M5StickC Plus",
    untimed: true,
    alternatives: [
      {
        device: "m5stack-stickc-plus2",
        fit: "comparison",
        href: "/muse/stickc-plus2",
        note: { en: "This is the model in the concept image. It is discontinued and would need different drivers. Its Muse guide covers a different project.", ja: "イメージ画像の機種です。生産終了しており、移植にはドライバーの変更が必要です。リンク先は別の用途のMuse用ガイドです。" },
      },
      {
        device: "m5stack-sticks3",
        fit: "comparison",
        href: "/muse/sticks3",
        note: { en: "Using a StickS3 would require a separate driver port. Hackshop has no tested version for it.", ja: "StickS3でもドライバーの移植が必要です。Hackshopで動作を確認したバージョンはありません。" },
      },
    ],
    extras: {
      en: [DATA_CABLE.en, "PlatformIO Core on your computer.", "The Claude desktop app for macOS or Windows, with developer mode on."],
      ja: [DATA_CABLE.ja, "パソコンにインストールしたPlatformIO Core。", "macOSまたはWindows版のClaudeデスクトップアプリ（開発者モードを有効化）。"],
    },
    caveats: {
      en: [
        "Anthropic's firmware is written for the original M5StickC Plus. The StickC Plus2 needs a fork that swaps the display, motion and button drivers. Hackshop hasn't tested one.",
        "M5Stack lists the StickC Plus2 as end of life. Check that the firmware supports your exact board before spending money on this project.",
        "The StickC Plus2 and StickS3 guides on Hackshop install Muse. Use Anthropic’s instructions for the Claude signal.",
      ],
      ja: [
        "Anthropicのファームウェアは初代M5StickC Plus向けです。StickC Plus2では、画面・モーション・ボタンのドライバーを差し替えたフォークが必要で、Hackshopではまだ試していません。",
        "StickC Plus2は生産終了です。購入前に、ファームウェアの対象機種と型番が一致するか確認してください。",
        "HackshopのStickC Plus2とStickS3のガイドはMuse用です。Claudeの卓上サインにはAnthropicの手順を使います。",
      ],
    },
    difficulty: {
      level: "blue",
      note: {
        en: "Check the exact model against Anthropic’s instructions. Review backup and recovery before using PlatformIO.",
        ja: "手元の型番をAnthropicの手順と照合し、PlatformIOを使う前にバックアップと復旧方法を確認します。",
      },
    },
    build: [
      { href: "https://github.com/anthropics/claude-desktop-buddy", label: { en: "Anthropic’s firmware for the original M5StickC Plus", ja: "Anthropicの初代M5StickC Plus用ファームウェア（英語）" } },
      { href: "/tools/esp32-port-finder", label: { en: "Find the stick's USB port", ja: "USBポートを探す" } },
      {
        href: "https://www.autonomous.ai/lamp",
        label: {
          en: "Ready-made alternative: Autonomous Lamp, an open-source desk lamp robot (not tested by Hackshop)",
          ja: "完成品の選択肢：オープンソースのデスクランプロボット Autonomous Lamp（Hackshop未検証、英語）",
        },
      },
    ],
    image: scene("claude-lamp", "an orange M5Stack StickC Plus2 standing on its side on a wooden desk, its screen reading Claude needs you, Approve?, with a keyboard and a mug behind it", "木の机に横向きに立て、画面に「Claude needs you」「Approve?」と表示したオレンジ色の M5Stack StickC Plus2（後ろにキーボードとマグカップ）"),
    community: [37, 36],
    related: ["push-to-talk-remote", "desk-buddy", "ai-charm"],
  },
  {
    ...startableUse("push-to-talk-remote"),
    word: { en: "on a button", ja: "ボタンひとつに" },
    title: { en: "Talk to your AI with one button.", ja: "ボタンひとつで、AIと話す。" },
    tagline: {
      en: "A pocket stick you hold to talk. Muse answers on its screen.",
      ja: "押して話すだけのポケットリモコン。Museが画面で答えます。",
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
        "Hold the button, speak, let go. Muse replies as text on the screen. To hear it, turn on live voice calls in the build.",
        "Prefer dictation or another agent? Community firmware turns the same stick into a Mac dictation key or a Hermes agent remote (below).",
      ],
      ja: [
        "最初の書き込みでは、UiFlow2のREPLで短いコードを実行してUSBシリアルを有効にし、8MBのバックアップを取ります。手順はHackshopのビルドページにあります。",
        "Museアプリでペアリングします。",
        "ボタンを押して話し、離します。Museの返事が画面にテキストで表示されます。声で聞くには、ビルドでライブ音声通話を有効にします。",
        "Macの音声入力キーにしたり、Hermesエージェントのリモコンにしたりするコミュニティのファームウェアもあります（下記）。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK. Community versions below use macOS dictation or a Hermes agent.",
      ja: "Muse Gadget SDK経由のMuse。下の作例では、macOSへの音声入力やHermesエージェントが使われています。",
    },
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
    image: scene("push-to-talk-remote", "an M5Stack StickS3 lying on the linen arm of a sofa, its screen showing a microphone and Hold to talk, with an armchair and bookshelves behind it", "リネンのソファのひじ掛けに置き、画面にマイクと「Hold to talk」を表示した M5Stack StickS3（奥に椅子と本棚）"),
    community: [33, 34, 20],
    related: ["muse-stopwatch", "claude-lamp", "ai-charm"],
  },
  {
    slug: "old-echo-muse-speaker",
    word: { en: "on your old Echo", ja: "古いEchoに" },
    title: { en: "Put your AI on your old Echo.", ja: "AIを、古いEchoに。" },
    projectTitle: { en: "Turn an old Echo into a Muse speaker", ja: "古いEchoをMuseのスピーカーにする" },
    tagline: {
      en: "Replace Alexa with Muse on an Echo Show 5 (2nd gen). Expert only: the unlock can brick it.",
      ja: "Echo Show 5（第2世代）のAlexaをMuseに置き換えます。上級者向け：アンロックで起動しなくなるおそれがあります。",
    },
    metaTitle: {
      en: "Muse on an Echo Show 5 (2nd gen): Replace Alexa · Hackshop",
      ja: "古いEcho Show 5（第2世代）をMuseのスピーカーに · Hackshop",
    },
    description: {
      en: "Run Hey Muse on an old Amazon Echo Show 5 (2nd gen, C76N8S) in place of Alexa. Check the exact model, brick risk and privacy notes before you unlock it.",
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
        "Install Hey Muse, which pairs the Echo with the Muse app and listens for the wake word on the device. The wake word stays \"Alexa\" until you change it to \"Hey Muse\" in its settings.",
        "Privacy: after the wake word, up to 60 seconds of audio is uploaded to and kept by Muse. Cloud text-to-speech also receives the answer text.",
      ],
      ja: [
        "まず型番を確認します。Echo Show 5 第2世代、型番C76N8S、コードネームcronosです。",
        "上流のガイドに沿ってブートローダーをアンロックし、TECHO5（Linux）を入れます。機器を書き換える作業は、すべてご自身で行います。",
        "Hey Museを入れると、EchoがMuseアプリとペアリングされ、ウェイクワードを本体で聞き取ります。ウェイクワードは最初は「Alexa」のままなので、設定で「Hey Muse」に変えます。",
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
        fit: "comparison",
        href: "/firmware/techo5-echo-show-5-1",
        note: { en: "TECHO5 has a playbook for it, but Hey Muse was tested only on the 2nd gen.", ja: "TECHO5の手順はありますが、Hey Museが試されたのは第2世代だけです。" },
      },
      {
        device: "amazon-echo-show-8-1st-gen-techo5",
        fit: "comparison",
        href: "/firmware/techo5-echo-show-8-1",
        note: { en: "A bigger screen with a TECHO5 playbook. Hey Muse is untested on it.", ja: "画面の大きいモデル。TECHO5の手順はありますが、Hey Museは未確認です。" },
      },
    ],
    extras: {
      en: [
        "A Muse account (the Hey Muse project asks for a Muse subscription), the Muse app and your own SDK token from gadgets.muse.ai.",
        "A computer with USB access to the Echo.",
        "The backups and TWRP recovery the playbook lists, read back on a second machine before any write.",
        "amonet v2.0.1 or later, and the LineageOS 18.1 cronos build the TECHO5 guide names.",
      ],
      ja: [
        "Museのアカウント（Hey MuseのREADMEはMuseの有料登録を求めています）、Museアプリ、gadgets.muse.aiで作るSDKトークン。",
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
    image: scene("old-echo-muse-speaker", "a charcoal Amazon Echo Show 5 (2nd gen) on a stone kitchen counter, showing 7:42, Hey Muse and a listening wave, with a cutting board, lemons and a pepper mill behind it", "石のキッチンカウンターに置き、7:42 と「Hey Muse」、音声待ちの波形を表示したチャコール色の Amazon Echo Show 5（第2世代）。奥にまな板、レモン、ペッパーミル"),
    community: [1],
    related: ["fridge-calendar", "desk-buddy", "push-to-talk-remote"],
  },  {
    slug: "pocket-muse-phone",
    word: { en: "on a phone-size screen", ja: "スマホサイズの画面に" },
    title: { en: "Put your AI on a phone-size screen.", ja: "AIを、スマホサイズの画面に。" },
    projectTitle: { en: "Give your Muse a phone-size screen", ja: "Museをスマホサイズの画面で使う" },
    experimental: true,
    tagline: {
      en: "A 4.3-inch touch board that runs Muse like a little phone. New and experimental.",
      ja: "4.3インチのタッチ画面で、小さなスマホのようにMuseを。新しく、まだ試験的なボードです。",
    },
    metaTitle: {
      en: "Pocket Muse phone on an ESP32-P4 4.3-inch screen · Hackshop",
      ja: "AIをスマホサイズの画面に｜ESP32-P4の4.3インチでMuse · Hackshop",
    },
    description: {
      en: "An experimental Muse build for Waveshare's ESP32-P4 4.3-inch touch board: what already works, what doesn't yet, the price and the build steps.",
      ja: "WaveshareのESP32-P4 4.3インチタッチボードで動く、試験的なMuseのビルド。動くこと、まだできないこと、価格、作り方をまとめました。",
    },
    whatYouGet: {
      en: [
        "A 4.3-inch portrait touch screen (480 × 800) with two microphones and a speaker codec, on an ESP32-P4 board.",
        "The Muse interface on a bigger screen: it draws smoothly and takes touch.",
        "Push-to-talk on the BOOT button or on the screen's microphone button.",
        "A connector for a Li-ion battery. Muse estimates the charge from its voltage.",
      ],
      ja: [
        "ESP32-P4ボードに、4.3インチの縦長タッチ画面（480×800）、マイク2つ、スピーカー用のコーデック。",
        "大きな画面でMuseの画面が使えます。表示はなめらかで、タッチにも反応します。",
        "BOOTボタン、または画面のマイクボタンで話せます。",
        "Li-ionバッテリー用のコネクター。残量は電圧からMuseが推定します。",
      ],
    },
    howItWorks: {
      en: [
        "The Muse Gadget SDK added this board as experimental on Dec 18, 2026. Hackshop hasn't flashed one yet.",
        "First update the board's ESP32-C6, which handles Wi-Fi and Bluetooth, to ESP-Hosted 2.12.13. That update overwrites Muse's settings partition, so erase it before flashing Muse again.",
        "Build Muse with ESP-IDF v6.0.3 (tools/muse/board.sh build p4lcd43), flash it over USB and pair it in the Muse app.",
        "Hold BOOT, or tap the microphone on the screen, and talk. Muse's reply shows on the screen.",
      ],
      ja: [
        "Muse Gadget SDKは2026年12月18日に、このボードを試験的な対応機種として追加しました。Hackshopではまだ書き込んでいません。",
        "まず、Wi-FiとBluetoothを担当するESP32-C6をESP-Hosted 2.12.13に更新します。この更新でMuseの設定用パーティションが上書きされるため、Museを書き込み直す前に消去します。",
        "ESP-IDF v6.0.3でMuseをビルドし（tools/muse/board.sh build p4lcd43）、USBで書き込んで、Museアプリでペアリングします。",
        "BOOTボタンを押すか画面のマイクをタップして話すと、Museの返事が画面に表示されます。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK, where this board is still experimental.",
      ja: "Muse Gadget SDK経由のMuse。このボードの対応は、まだ試験的です。",
    },
    featured: "waveshare-esp32-p4-wifi6-touch-lcd-4-3",
    untimed: true,
    alternatives: [
      {
        device: "freenove-fnk0104b",
        href: "/muse/fnk0104b",
        note: { en: "A 2.8-inch ESP32-S3 touch board with a supported Muse build. BOOT is push-to-talk.", ja: "Museに正式対応した、2.8インチのESP32-S3タッチボード。BOOTボタンで話せます。" },
      },
      {
        device: "m5stack-cores3",
        href: "/muse/cores3",
        note: { en: "A smaller 2-inch touch screen in a finished case, with a supported Muse build.", ja: "ケース入りの2インチタッチ画面。Museに正式対応しています。" },
      },
    ],
    extras: {
      en: [
        "A USB data cable and a computer with ESP-IDF v6.0.3 for the build and the flash.",
        "Optional: a Li-ion cell for the BAT connector. Check Waveshare's documentation for the type.",
      ],
      ja: [
        "ビルドと書き込みに使う、ESP-IDF v6.0.3を入れたパソコンとデータ通信対応のUSBケーブル。",
        "任意：BATコネクター用のLi-ionバッテリー。種類はWaveshareの資料で確認してください。",
      ],
    },
    caveats: {
      en: [
        "Muse's notes come from one board with P4 silicon v3.2. Check your chip revision before you flash.",
        "POWER switches the 5 V rail directly, so Muse can't see the button or switch the board off. On USB the battery percentage reads near 100%.",
        "Hackshop's planner doesn't offer this board yet, and no community build has been published for it yet.",
      ],
      ja: [
        "Museの資料は、P4シリコンv3.2のボード1台での結果です。書き込む前にチップのリビジョンを確認してください。",
        "POWERボタンは5V電源を直接切り替えるため、Museはボタンを検知できず、電源を切ることもできません。USB給電中のバッテリー残量は100%近くを示します。",
        "Hackshopのプランナーはまだこのボードを提案しません。公開されたコミュニティの作例もまだありません。",
      ],
    },
    difficulty: {
      level: "blue",
      note: {
        en: "ESP-IDF v6.0.3, a coprocessor update and a settings erase before the Muse flash.",
        ja: "ESP-IDF v6.0.3の環境、コプロセッサーの更新、Museを書き込む前の設定領域の消去が必要です。",
      },
    },
    build: [
      {
        href: "https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/waveshare-p4-lcd43.md",
        label: { en: "Muse SDK notes for this board", ja: "Muse SDKのボード別資料（英語）" },
      },
      { href: "/devices/waveshare-esp32-p4-wifi6-touch-lcd-4-3", label: { en: "Board specs and price", ja: "ボードの仕様と価格" } },
    ],
    image: scene("pocket-muse-phone", "a Waveshare ESP32-P4-WIFI6-Touch-LCD-4.3, sold as a bare board without a case, leaning on two books on a cafe table beside a coffee, its screen showing a Muse conversation and a microphone button", "カフェのテーブルでコーヒーの横の本2冊に立てかけ、画面にMuseとの会話とマイクボタンを表示した Waveshare ESP32-P4-WIFI6-Touch-LCD-4.3（ケースなしで販売されている基板）"),
    community: [],
    related: ["muse-stopwatch", "desk-buddy", "touchscreen-chess"],
  },
  {
    slug: "morning-printer",
    word: { en: "on paper", ja: "紙に" },
    title: { en: "Let your AI print your morning.", ja: "AIに、朝の一枚を印刷させる。" },
    projectTitle: { en: "Print your morning", ja: "朝の予定を印刷する" },
    tagline: {
      en: "Try a sample schedule on your own printer. The automated Raspberry Pi receipt printer is a concept that still needs a printer script and testing.",
      ja: "まずは手元のプリンターで予定表を試し刷り。Raspberry Piでレシートに自動印刷する仕組みは未検証で、印刷用スクリプトの作成が必要です。",
    },
    metaTitle: {
      en: "AI morning printer on a Raspberry Pi Zero 2 W · Hackshop",
      ja: "AIが朝の予定を印刷｜Raspberry Pi Zero 2 Wとレシートプリンター · Hackshop",
    },
    description: {
      en: "Print a sample day on your own printer. Explore a Raspberry Pi Zero 2 W receipt printer concept, the extra script it needs and real builds by other makers.",
      ja: "手元のプリンターで朝の予定表を試し刷り。Raspberry Pi Zero 2 Wとレシートプリンターを使う構想、必要なスクリプト、メイカーの作例も紹介します。",
    },
    whatYouGet: {
      en: [
        "A sample day to print from your browser. Check the times, text and margins before using any personal information.",
        "Paper instead of a screen: nothing glows on the counter, and the list goes in your pocket.",
        "A Raspberry Pi Zero 2 W small enough to hide next to the printer.",
      ],
      ja: [
        "ブラウザーから印刷できる架空の一日の予定表です。個人情報を使わずに、時刻や文字、余白を確かめられます。",
        "画面ではなく紙なので、キッチンで光るものはなく、リストはそのままポケットに入れて持ち歩けます。",
        "プリンターの横に隠せる小さなRaspberry Pi Zero 2 W。",
      ],
    },
    howItWorks: {
      en: [
        "Try the sample without a Pi first. If you want to automate printing, the Pi Zero 2 W guide covers the SD card and Muse installation.",
        "Connect a USB thermal printer. The Pi Zero's data port is micro-USB, so the printer needs an OTG adapter.",
        "Write a script for your printer model. Test it with a made-up day first. Check that the times and characters print correctly before connecting any calendar or scheduling a job.",
        "Prefer Claude Code or another agent? The community builds below give an agent a receipt printer directly.",
      ],
      ja: [
        "サンプルの印刷にはPiは不要です。自動化したい場合は、Pi Zero 2 Wの手順でSDカードを準備し、Linux版のMuseを入れます。",
        "USB接続のサーマルプリンターをつなぎます。Pi ZeroのデータポートはmicroUSBなので、OTGアダプターが必要です。",
        "機種に合う印刷スクリプトを作って架空の予定を印刷します。時刻と日本語が正しく印字できることを確かめてから、カレンダー連携や定時実行を検討します。",
        "Claude Codeなどのエージェントを使いたい場合は、下のコミュニティの作例が、エージェントから直接レシートプリンターを使えるようにしています。",
      ],
    },
    ai: {
      en: "Muse through its Linux build on the Pi. The community printers below use Claude Code or Hermes skills, an MCP server, or Claude through a proxy.",
      ja: "Pi上のLinux版Muse。下のコミュニティの作例では、Claude CodeやHermesのスキル、MCPサーバー、プロキシ経由のClaudeが使われています。",
    },
    featured: "raspberry-pi-zero-2w",
    untimed: true,
    alternatives: [
      {
        device: "raspberry-pi-4b",
        fit: "prototype",
        href: "/muse/raspberry-pi-4b",
        note: { en: "The Pi 4 has full-size USB-A ports. Check printer compatibility and test your own script before scheduling a job.", ja: "Pi 4には標準サイズのUSB-Aポートがあります。自動化の前にプリンターの対応状況を調べ、機種に合うスクリプトを試してください。" },
      },
    ],
    extras: {
      en: [
        "A microSD card and a 5 V micro-USB power supply for the Pi.",
        "A USB thermal receipt printer and paper. Hackshop hasn't tested a printer and has no checked price for one.",
        "A micro-USB OTG adapter for the printer's cable.",
      ],
      ja: [
        "Pi用のmicroSDカードと、5VのmicroUSB電源。",
        "USB接続のサーマルレシートプリンターと用紙。Hackshopではプリンターを試しておらず、価格も確認していません。",
        "プリンターのケーブルをつなぐmicroUSBのOTGアダプター。",
      ],
    },
    caveats: {
      en: [
        "Hackshop hasn't printed from this setup yet. Printer commands differ between models; the community builds below show ones that work.",
        "Muse's commands run as the user that installed it, so give that user only the access it needs.",
      ],
      ja: [
        "Hackshopはまだこの構成で印刷していません。プリンターへの命令は機種によって違うので、下のコミュニティの作例を参考にしてください。",
        "Museのコマンドはインストールしたユーザーの権限で動きます。そのユーザーには必要な権限だけを与えてください。",
      ],
    },
    difficulty: {
      level: "blue",
      note: {
        en: "Muse's Linux install is simple; the printer script is yours to write and test.",
        ja: "Linux版Museのインストールは簡単ですが、プリンター用のスクリプトは自分で書いて試す必要があります。",
      },
    },
    build: [
      { href: "/build/raspberry-pi-zero-2w", label: { en: "Set up Muse on a Pi Zero 2 W", ja: "Pi Zero 2 WにMuseを入れる" } },
      { href: "/muse/raspberry-pi-zero-2w", label: { en: "Board specs and Muse support", ja: "ボードの仕様とMuse対応状況" } },
    ],
    image: scene("morning-printer", "a small black receipt printer on a wooden kitchen counter with a printed Good morning list, wired to a Raspberry Pi Zero 2 W beside a mug of coffee (the printer has no maker's name)", "木のキッチンカウンターに置いた小さな黒いレシートプリンターと印刷された「Good morning」のリスト、ケーブルでつないだ Raspberry Pi Zero 2 W、コーヒーのマグカップ（プリンターのメーカー名は省略）"),
    community: [100, 101, 102],
    related: ["fridge-calendar", "agent-status-board", "room-air-sensor"],
  },
  {
    slug: "agent-status-board",
    word: { en: "on a status board", ja: "ステータスボードに" },
    title: { en: "An LED status board for your AI agents.", ja: "AIエージェントの状況を、LEDボードに。" },
    projectTitle: { en: "Watch your agent on a pixel clock", ja: "エージェントの様子をピクセル時計に出す" },
    tagline: {
      en: "A pixel clock on your desk that shows what Claude Code is doing and when it needs you.",
      ja: "Claude Codeが何をしているか、いつ呼んでいるかを、机の上のピクセル時計に表示します。",
    },
    metaTitle: {
      en: "AI agent status board on a Ulanzi pixel clock (AWTRIX) · Hackshop",
      ja: "AIエージェントの状況をLED表示｜Ulanzi TC001とAWTRIX · Hackshop",
    },
    description: {
      en: "Show Claude Code's state on a 32 × 8 LED pixel clock: the Ulanzi TC001 with AWTRIX NG over local HTTP or MQTT, and status boards by other makers.",
      ja: "Claude Codeの状況を32×8ドットのLEDピクセル時計に。AWTRIX NGを入れたUlanzi TC001をローカルのHTTPやMQTTで動かします。ほかのメイカーの作例も紹介します。",
    },
    whatYouGet: {
      en: [
        "A 32 × 8 LED matrix clock on your desk that you can read from across the room.",
        "Short status text and icons: working, done, waiting for you, or how much of your plan's limit is left.",
        "No cloud in between: AWTRIX NG takes messages over your local network by HTTP or MQTT.",
      ],
      ja: [
        "部屋の向こうからでも読める、32×8ドットのLEDマトリクス時計。",
        "作業中、完了、確認待ち、プランの残り使用量などを、短い文字とアイコンで表示します。",
        "クラウドを通しません。AWTRIX NGはローカルネットワークのHTTPやMQTTでメッセージを受け取ります。",
      ],
    },
    howItWorks: {
      en: [
        "Back up the stock firmware, then flash AWTRIX NG from the browser or with esptool.",
        "A small script on your computer posts messages to the clock over HTTP or MQTT.",
        "Claude Code's hooks or status line run that script when a session starts, finishes or waits for you. The community builds below show the idea, but none was written for a TC001 with AWTRIX NG, so expect to adapt them: one is for AWTRIX 3, which has a different API, one for the larger TC002 and one for a Tidbyt.",
        "The clock has no AI of its own. It shows what your agent sends it.",
      ],
      ja: [
        "純正ファームウェアをバックアップしてから、ブラウザーまたはesptoolでAWTRIX NGを書き込みます。",
        "パソコン上の小さなスクリプトが、HTTPやMQTTで時計にメッセージを送ります。",
        "Claude Codeのフックやステータスラインから、セッションの開始、完了、確認待ちのたびにそのスクリプトを実行します。下のコミュニティの作例は参考になりますが、AWTRIX NGを入れたTC001向けのものはないため、手直しが必要です。1つはAPIの異なるAWTRIX 3用、1つは画面の大きいTC002用、もう1つはTidbyt用です。",
        "時計自体にAIはありません。エージェントが送った内容を表示します。",
      ],
    },
    ai: {
      en: "Claude Code, through its hooks or status line. Not Muse: the clock only shows what your computer sends.",
      ja: "Claude Code（フックまたはステータスライン経由）。Museではありません。時計はパソコンから送られた内容を表示するだけです。",
    },
    featured: "ulanzi-tc001-awtrix-ng",
    untimed: true,
    priceNote: {
      short: { en: "US$45.99 at Ulanzi (Oct 2026)", ja: "約US$45.99（米ドル）" },
      long: {
        en: "Ulanzi listed it new at US$45.99 on Oct 14, 2026, before shipping and tax.",
        ja: "Ulanziでの新品価格はUS$45.99でした（2026年10月14日確認、送料・税別）。",
      },
    },
    alternatives: [
      {
        device: "tidbyt-gen1",
        href: "/devices/tidbyt-gen1",
        note: { en: "For a Tidbyt, follow the separate Tronbyt community example below. The AWTRIX instructions here are for the TC001.", ja: "Tidbytには下のコミュニティ作例にあるTronbytを使います。このページのAWTRIXの手順はTC001用です。" },
      },
    ],
    extras: {
      en: [
        "A USB data cable and a computer for the backup and the first flash.",
        "A computer that runs your agent and can reach the clock on your local network.",
      ],
      ja: [
        "バックアップと最初の書き込みに使う、パソコンとデータ通信対応のUSBケーブル。",
        "エージェントを動かし、ローカルネットワークで時計とつながるパソコン。",
      ],
    },
    caveats: {
      en: [
        "AWTRIX NG uses the PolyForm Noncommercial license. Check it before any commercial use.",
        "Hackshop hasn't flashed a TC001. Back up the stock firmware before you write anything.",
        "Want a bigger panel? Hackshop's Colorlight 5A-75B record drives LED wall panels, with more wiring.",
      ],
      ja: [
        "AWTRIX NGはPolyForm Noncommercialライセンスです。業務で使う前に条件を確認してください。",
        "HackshopではまだTC001に書き込んでいません。書き換える前に、純正ファームウェアをバックアップしてください。",
        "もっと大きな表示にしたい場合は、HackshopのColorlight 5A-75Bの記録で、配線を増やしてLEDパネルを動かせます。",
      ],
    },
    difficulty: {
      level: "blue",
      note: {
        en: "A firmware backup, a browser or esptool flash, and a short script for your agent's hooks.",
        ja: "ファームウェアのバックアップ、ブラウザーかesptoolでの書き込み、エージェントのフック用の短いスクリプトが必要です。",
      },
    },
    build: [
      { href: "/reverse-engineering/ulanzi-tc001-awtrix-ng-designs", label: { en: "Reflash a Ulanzi pixel clock into a ticker", ja: "Ulanziのピクセル時計を表示板に書き換える" } },
      { href: "/devices/ulanzi-tc001-awtrix-ng", label: { en: "Ulanzi TC001 specs and firmware links", ja: "Ulanzi TC001の仕様とファームウェア" } },
      { href: "/reverse-engineering/colorlight-5a-75b-led-stock-ticker", label: { en: "Bigger panels: the Colorlight 5A-75B ticker", ja: "大きなパネルに：Colorlight 5A-75Bの表示板" } },
      { href: "https://github.com/Blueforcer/awtrix-ng", label: { en: "AWTRIX NG firmware", ja: "AWTRIX NGのファームウェア（英語）" } },
    ],
    image: scene("agent-status-board", "a white Ulanzi TC001 pixel clock on a wooden desk below a monitor and behind a white keyboard, showing an amber dot and the word BUSY", "モニターの下、白いキーボードの奥に置き、オレンジの丸と「BUSY」を表示した白い Ulanzi TC001"),
    community: [103, 104, 105],
    related: ["claude-lamp", "morning-printer", "desk-buddy"],
  },
  {
    slug: "plane-radar",
    word: { en: "on your windowsill", ja: "窓辺に" },
    title: { en: "See the planes flying over your home.", ja: "家の上を飛ぶ飛行機を、窓辺の画面に。" },
    projectTitle: { en: "See the planes flying overhead", ja: "頭上を飛ぶ飛行機を見る" },
    tagline: {
      en: "A cheap 2.8-inch touch screen on the windowsill that shows the flights overhead.",
      ja: "窓辺に置いた安価な2.8インチのタッチ画面に、頭上を飛ぶ飛行機を表示します。",
    },
    metaTitle: {
      en: "Plane radar on a Cheap Yellow Display (ESP32-2432S028R) · Hackshop",
      ja: "頭上の飛行機を表示｜Cheap Yellow Displayのフライトレーダー · Hackshop",
    },
    description: {
      en: "A flight radar on the ESP32 Cheap Yellow Display with the free adsb.lol feed: what it shows, the board, the data limits and open-source builds to start from.",
      ja: "ESP32のCheap Yellow Displayと無料のadsb.lolで作るフライトレーダー。表示できること、ボード、データの利用制限、元にできるオープンソースの作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A 2.8-inch touch screen with a radar view and the flights nearby, by callsign and altitude.",
        "It runs on its own over Wi-Fi. No computer is needed once it's flashed.",
        "Data from adsb.lol, a free, community-run ADS-B feed.",
      ],
      ja: [
        "2.8インチのタッチ画面に、レーダー表示と近くを飛ぶ便のコールサインと高度。",
        "書き込んだ後はWi-Fiだけで単独で動き、パソコンは要りません。",
        "データは、無料でコミュニティが運営するADS-Bのフィード、adsb.lolから取得します。",
      ],
    },
    howItWorks: {
      en: [
        "Check your board's PCB revision, then flash one of the open-source trackers below over USB with your Wi-Fi and location set.",
        "The board asks adsb.lol for the aircraft within a radius of your location and draws them.",
        "Without a key, adsb.lol allows 500 requests a day per IP address (checked Dec 19, 2026), so poll every few minutes. The trackers below ask every 10 to 30 seconds as shipped: at 30 seconds the day's allowance is gone in about 4 hours. Lengthen the interval, or use one that switches between feeds.",
        "Want your own design? A coding agent such as Claude Code can write the firmware. The board itself runs no AI.",
      ],
      ja: [
        "ボードの基板リビジョンを確認してから、下のオープンソースのトラッカーにWi-Fiと位置を設定し、USBで書き込みます。",
        "ボードがadsb.lolに、現在地から一定の範囲内にいる航空機を問い合わせて表示します。",
        "キーなしの場合、adsb.lolの上限はIPアドレスごとに1日500リクエストです（2026年12月19日確認）。数分おきに問い合わせてください。下のトラッカーの初期設定は10〜30秒おきで、30秒おきでも約4時間で1日分を使い切ります。間隔を延ばすか、複数のデータ元を切り替えるものを選んでください。",
        "自分でデザインしたい場合は、Claude Codeなどのコーディングエージェントにファームウェアを書かせられます。ボード自体はAIを動かしません。",
      ],
    },
    ai: {
      en: "None on the board. A coding agent such as Claude Code can write the firmware; the flight data comes from adsb.lol.",
      ja: "ボード上のAIはありません。ファームウェアはClaude Codeなどのコーディングエージェントに書かせられます。飛行データはadsb.lolから取得します。",
    },
    featured: "sunton-esp32-2432s028r",
    untimed: true,
    priceNote: CYD_PRICE,
    alternatives: [
      {
        device: "freenove-fnk0104b",
        fit: "comparison",
        href: "/muse/fnk0104b",
        note: { en: "A 2.8-inch ESP32-S3 touch board with a full Muse build. These trackers are written for the CYD, not this board.", ja: "Museに正式対応した2.8インチのESP32-S3タッチボード。上のトラッカーはCYD用で、このボードには対応していません。" },
      },
    ],
    extras: {
      en: [
        "A USB data cable and a computer for the first flash.",
        "A 5 V USB power supply where it will sit.",
        "Optional: a printed stand. Hackshop hasn't tested one.",
      ],
      ja: [
        "最初の書き込みに使う、パソコンとデータ通信対応のUSBケーブル。",
        "置き場所で使う5VのUSB電源。",
        "任意：3Dプリントのスタンド。Hackshopでは試していません。",
      ],
    },
    caveats: {
      en: [
        "adsb.lol's data is under the ODbL 1.0 license. Credit it if you publish screenshots or data.",
        "Over the free limit, adsb.lol answers 429 with a Retry-After header. Good firmware waits that long before asking again.",
        "OpenSky is another source, with 400 anonymous credits a day.",
      ],
      ja: [
        "adsb.lolのデータはODbL 1.0ライセンスです。画面写真やデータを公開するときは出典を示してください。",
        "無料の上限を超えると、adsb.lolはRetry-Afterヘッダー付きで429を返します。ファームウェアはその時間だけ待ってから問い合わせ直すようにします。",
        "別のデータ源として、匿名で1日400クレジットまで使えるOpenSkyもあります。",
      ],
    },
    difficulty: {
      level: "blue",
      note: {
        en: "Building open-source firmware with your Wi-Fi and location, after a PCB revision check.",
        ja: "基板リビジョンを確認したうえで、Wi-Fiと位置を設定したオープンソースのファームウェアをビルドします。",
      },
    },
    build: [
      { href: "https://github.com/CaptD0nuts/Flight-Tracker-CYD", label: { en: "Start from Flight-Tracker-CYD (MIT, adsb.lol)", ja: "Flight-Tracker-CYDから始める（MIT、adsb.lol、英語）" } },
      { href: "/devices/sunton-esp32-2432s028r", label: { en: "Board specs and revision notes", ja: "ボードの仕様とリビジョンの注意" } },
      { href: "/reverse-engineering/sunton-cyd-native-panel", label: { en: "Build a native touch UI on a CYD", ja: "CYDで独自のタッチ画面を作る" } },
    ],
    image: scene("plane-radar", "a Cheap Yellow Display (ESP32-2432S028R) on a black stand on a windowsill at dusk, showing a radar circle and three flights overhead, next to a potted plant (the stand and flights are illustrative)", "夕暮れの窓辺で黒いスタンドに立て、レーダー表示と頭上の3便を表示した Cheap Yellow Display（ESP32-2432S028R、スタンドと便名は想定）。横に鉢植え"),
    community: [106, 107, 108],
    related: ["touchscreen-chess", "room-air-sensor", "agent-status-board"],
  },
  {
    slug: "touchscreen-chess",
    word: { en: "on a chessboard", ja: "チェス盤に" },
    title: { en: "Play chess on a cheap touch screen.", ja: "小さなタッチ画面で、チェスを。" },
    projectTitle: { en: "Play chess on a pocket touchscreen", ja: "手のひらの画面でチェスを指す" },
    tagline: {
      en: "The same Cheap Yellow Display as a chessboard you can carry. Tap to move; the computer answers.",
      ja: "同じCheap Yellow Displayを、持ち運べるチェス盤に。タップで指すと、コンピューターが応じます。",
    },
    metaTitle: {
      en: "Touchscreen chess on a Cheap Yellow Display (ESP32) · Hackshop",
      ja: "小さなタッチ画面でチェス｜Cheap Yellow Display · Hackshop",
    },
    description: {
      en: "Play chess against the computer on the ESP32 Cheap Yellow Display, with the engine on the board itself. The board, what to check and open-source builds to flash.",
      ja: "ESP32のCheap Yellow Displayで、コンピューターとチェス。思考エンジンはボード上で動きます。ボード、確認すること、書き込めるオープンソースの作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A chessboard on a 2.8-inch touch screen: tap a piece, then tap a square.",
        "A computer opponent that runs on the ESP32 itself, with no internet or account.",
        "CYD Classic Games, one of the community builds, adds checkers, Othello, Connect Four and more, and can play other CYD owners.",
      ],
      ja: [
        "2.8インチのタッチ画面がチェス盤に。駒をタップしてから、マスをタップします。",
        "相手のコンピューターはESP32の上で動くので、ネット接続もアカウントも要りません。",
        "コミュニティの作例の一つは、チェッカー、オセロ、四目並べなども入っていて、ほかのCYDの持ち主とも対戦できます。",
      ],
    },
    howItWorks: {
      en: [
        "Check your board's PCB revision, then flash one of the open-source builds below over USB.",
        "The chess engine runs on the ESP32. One build uses a small minimax search; no AI service is involved.",
        "The touch screen is resistive: press firmly, or use a stylus.",
        "Want a different game or look? A coding agent such as Claude Code can change the firmware for you.",
      ],
      ja: [
        "ボードの基板リビジョンを確認してから、下のオープンソースの作例をUSBで書き込みます。",
        "チェスのエンジンはESP32の上で動きます。作例の一つは小さなミニマックス探索で、AIサービスは使いません。",
        "タッチ画面は抵抗膜式です。しっかり押すか、スタイラスを使ってください。",
        "ほかのゲームや見た目にしたい場合は、Claude Codeなどのコーディングエージェントにファームウェアを書き換えさせられます。",
      ],
    },
    ai: {
      en: "A small chess engine on the board, not an AI service. A coding agent can help you change the firmware.",
      ja: "ボード上の小さなチェスエンジンで、AIサービスではありません。ファームウェアの書き換えにはコーディングエージェントが使えます。",
    },
    featured: "sunton-esp32-2432s028r",
    untimed: true,
    priceNote: CYD_PRICE,
    alternatives: [
      {
        device: "freenove-fnk0104b",
        fit: "comparison",
        href: "/muse/fnk0104b",
        note: { en: "A 2.8-inch ESP32-S3 touch board with a full Muse build. These chess builds are written for the CYD, not this board.", ja: "Museに正式対応した2.8インチのESP32-S3タッチボード。下のチェスの作例はCYD用で、このボードには対応していません。" },
      },
    ],
    extras: {
      en: ["A USB data cable and a computer for the first flash.", "Optional: a stylus for the resistive screen."],
      ja: ["最初の書き込みに使う、パソコンとデータ通信対応のUSBケーブル。", "任意：抵抗膜式の画面用のスタイラス。"],
    },
    caveats: {
      en: ["Hackshop hasn't flashed these games. They're written for the CYD's exact pins, so check your board's revision first.", "CYD Classic Games is MIT licensed. CYD_Chess publishes its code without a license, so ask its author before you share a changed version. It also mirrors the board on a 16×16 NeoPixel LED matrix, and its README doesn't say whether that is optional. If you add one, don't power it from the ESP32's 3.3 V pin."],
      ja: ["Hackshopではまだこれらのゲームを書き込んでいません。CYDのピン配置に合わせて書かれているので、先にボードのリビジョンを確認してください。", "CYD Classic GamesはMITライセンスです。CYD_Chessにはライセンスの記載がないため、改変版を公開する前に作者に確認してください。CYD_Chessは盤面を16×16のNeoPixel LEDマトリクスにも表示しますが、省略できるかはREADMEに書かれていません。追加する場合、ESP32の3.3Vピンから給電しないでください。"],
    },
    difficulty: {
      level: "blue",
      note: {
        en: "Building open-source firmware after a PCB revision check.",
        ja: "基板リビジョンを確認したうえで、オープンソースのファームウェアをビルドします。",
      },
    },
    build: [
      { href: "https://github.com/tomtombombadil/CYD-Classic-Games", label: { en: "Start from CYD Classic Games (MIT)", ja: "CYD Classic Gamesから始める（MIT、英語）" } },
      { href: "/devices/sunton-esp32-2432s028r", label: { en: "Board specs and revision notes", ja: "ボードの仕様とリビジョンの注意" } },
      { href: "/reverse-engineering/sunton-cyd-native-panel", label: { en: "Build a native touch UI on a CYD", ja: "CYDで独自のタッチ画面を作る" } },
    ],
    image: scene("touchscreen-chess", "a Cheap Yellow Display (ESP32-2432S028R) on a wooden table with a chess game in progress on its screen, beside a cup of tea and two wooden chess pieces", "木のテーブルに置き、対局中のチェスを表示した Cheap Yellow Display（ESP32-2432S028R）と、紅茶のカップ、木製の駒2つ"),
    community: [109, 110],
    related: ["plane-radar", "desk-buddy", "pocket-muse-phone"],
  },
  {
    slug: "room-air-sensor",
    word: { en: "in your room's air", ja: "部屋の空気に" },
    title: { en: "Let your AI watch the air in your room.", ja: "部屋の空気を、AIが見守る。" },
    projectTitle: { en: "Check the air in your room", ja: "部屋の空気を見える化する" },
    tagline: {
      en: "A 4-inch screen on the desk with a real CO₂ sensor inside. Ask Muse about the air and it reads the sensor.",
      ja: "CO₂センサーを内蔵した、机に置く4インチ画面。部屋の空気についてMuseに聞くと、センサーの値を読み取ります。",
    },
    metaTitle: {
      en: "CO2 and air-quality sensor for Muse (SenseCAP Indicator) · Hackshop",
      ja: "CO2と空気の質をMuseで｜SenseCAP Indicator · Hackshop",
    },
    description: {
      en: "A SenseCAP Indicator D1S or D1Pro on your desk: CO2, tVOC, temperature and humidity that Muse can read and show. The board, the build and community builds.",
      ja: "SenseCAP Indicator D1SまたはD1Proを机に。CO2、tVOC、温度、湿度をMuseが読み取って表示します。ボード、作り方、コミュニティの作例を紹介します。",
    },
    whatYouGet: {
      en: [
        "A 4-inch 480 × 480 touch screen in a finished case with a kickstand.",
        "CO2 and tVOC sensors built into the D1S and D1Pro, plus a small plug-in sensor in the box for temperature and humidity. The plain D1 has none.",
        "Muse reads the sensors (sensors.read) and can put the numbers or a short status on the screen.",
        "A buzzer, but no microphone or speaker: you talk to Muse on your phone.",
      ],
      ja: [
        "スタンド付きのケースに入った、4インチ480×480のタッチ画面。",
        "D1SとD1ProはCO2とtVOCのセンサーを内蔵し、温度と湿度を測る小さな外付けセンサーが付属します。無印のD1にはセンサーがありません。",
        "Museがセンサーを読み取り（sensors.read）、数値や短い状態を画面に表示できます。",
        "ブザーはありますが、マイクとスピーカーはありません。Museにはスマートフォンで話しかけます。",
      ],
    },
    howItWorks: {
      en: [
        "Plug the small temperature and humidity sensor from the box into the back, and keep Seeed's stock RP2040 firmware: it reads the air sensors.",
        "Flash the Muse gadget firmware to the ESP32-S3 and pair the Indicator in the Muse app. This replaces Seeed's own air-quality screen, so the readings no longer show all the time.",
        "Ask Muse how the air is. It reads CO2, tVOC, temperature and humidity and can show them on the screen.",
        "Want the readings in Home Assistant instead? The community builds below use ESPHome or a JSON config.",
      ],
      ja: [
        "付属の温度・湿度センサーを背面に差し込みます。Seeed純正のRP2040のファームウェアは、空気センサーを読み取るのでそのまま残します。",
        "ESP32-S3にMuse用のファームウェアを書き込み、Museアプリでペアリングします。Seeed純正の空気質の画面は置き換わるので、値の常時表示はなくなります。",
        "Museに部屋の空気について聞くと、CO2、tVOC、温度、湿度を読み取り、画面にも表示できます。",
        "Home Assistantで値を使いたい場合は、ESPHomeやJSONの設定を使った下のコミュニティの作例があります。",
      ],
    },
    ai: {
      en: "Muse through the Muse Gadget SDK, reading the sensors with sensors.read. The community builds below feed Home Assistant instead.",
      ja: "Muse Gadget SDK経由のMuse（sensors.readでセンサーを読み取り）。下のコミュニティの作例は、代わりにHome Assistantに値を送ります。",
    },
    featured: "seeed-sensecap-indicator",
    buy: { url: "https://www.seeedstudio.com/SenseCAP-Indicator-D1S-p-5645.html", priceUsd: 79, checked: "2026-12-22" },
    alternatives: [],
    extras: {
      en: [DATA_CABLE.en, "Buy the D1S or D1Pro. The Seeed link on this page opens the D1S. The plain D1 has no air sensors."],
      ja: [DATA_CABLE.ja, "D1SかD1Proを選んでください。このページの海外ストアのリンクはD1Sのページです。無印のD1には空気センサーがありません。"],
    },
    caveats: {
      en: ["Hackshop hasn't checked the sensors' accuracy against a reference meter."],
      ja: ["Hackshopでは、センサーの精度を基準の測定器と比べて確かめていません。"],
    },
    difficulty: {
      level: "blue",
      note: {
        en: "Its air sensors need Seeed's stock RP2040 firmware, which you keep while flashing the ESP32-S3.",
        ja: "空気センサーにはSeeed純正のRP2040ファームウェアが必要です。ESP32-S3に書き込むときも、そのまま残します。",
      },
    },
    build: [
      { href: "/build/seeed-sensecap-indicator", label: { en: "Open the SenseCAP Indicator build", ja: "SenseCAP Indicatorの作り方を見る" } },
      { href: "/muse/sensecap-indicator", label: { en: "Board specs and Muse support", ja: "ボードの仕様とMuse対応状況" } },
    ],
    image: { ...scene("room-air-sensor", "a white Seeed SenseCAP Indicator on a wooden desk between a stack of books and a potted plant, its screen showing Office air, CO2 at 812 ppm, 21.4 degrees and 43% humidity", "木の机で本の山と鉢植えのあいだに置き、画面に「Office air」、CO2 812 ppm、21.4度・湿度43%を表示した白い Seeed SenseCAP Indicator"), credit: INDICATOR_MODEL_CREDIT },
    community: [111, 112],
    related: ["fridge-calendar", "morning-printer", "plane-radar"],
  },
];

export function useCaseFor(slug: string): UseCase | undefined {
  return USE_CASES.find((u) => u.slug === slug);
}
