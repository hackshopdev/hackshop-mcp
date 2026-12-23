import type { Locale } from "./ui/nav";

/**
 * The vertical films in public/shorts (9:16, English voice and burned-in
 * captions). `ja` is the length of the Japanese version, `<key>-ja`, where one
 * exists. Each is a 3D render; `note` is the disclosure shown beside it.
 */
export interface BuildShort {
  key: string;
  seconds: number;
  ja?: number;
  title: Record<Locale, string>;
  note: Record<Locale, string>;
}

const PROTOTYPE = {
  en: "3D render of a digital prototype. Hackshop has not built one yet.",
  ja: "デジタル試作の3D映像です。Hackshopではまだ実機を製作していません。",
};
const RENDER = {
  en: "3D render, not footage of a real unit. Screens show examples.",
  ja: "実機の映像ではなく3D映像です。画面の内容は例です。",
};

/** Films with a Japanese voice and captions, in seconds. */
const JAPANESE: Readonly<Record<string, number>> = { pi: 36, echo: 37, stopwatch: 38, watch3: 39 };

const short = (key: string, seconds: number, en: string, ja: string, note = RENDER): BuildShort => ({
  key,
  seconds,
  title: { en, ja },
  note,
  ja: JAPANESE[key],
});

/** English page path (without /ja) to its film. */
export const SHORTS: Readonly<Record<string, BuildShort>> = {
  "/guides/twin-arm-table": short("arms", 33, "Two robot arms, one table", "1台のテーブルに2本のロボットアーム", PROTOTYPE),
  "/guides/voice-assistant": short("voice", 36, "Inside the desktop voice assistant", "卓上音声アシスタントの中身", PROTOTYPE),
  "/guides/3d-scanner": short("scanner", 34, "Turn an object into a 3D model", "手元の物を3Dモデルに", PROTOTYPE),
  "/guides/plant-caretaker": short("plant", 35, "Two taps and the plant gets a drink", "2回のタップで鉢植えに水やり", PROTOTYPE),
  "/guides/tracking-camera": short("tracker", 33, "The camera that follows one color", "1つの色を追いかけるカメラ", PROTOTYPE),
  "/uses/old-echo-muse-speaker": short("echo", 36, "An old Echo Show 5 becomes a Muse speaker", "古いEcho Show 5をMuseのスピーカーに"),
  "/uses/plane-radar": short("radar", 33, "Which plane is overhead?", "頭上を飛んでいるのはどの便？"),
  "/uses/touchscreen-chess": short("chess", 32, "A chess opponent on the board itself", "ボードの上で動くチェスの相手"),
  "/uses/room-air-sensor": short("co2", 33, "Ask Muse about the air", "Museに部屋の空気を聞く"),
  "/displays/sticky-calendar": short("sticky", 33, "A family calendar for the fridge door", "冷蔵庫に貼る家族カレンダー", {
    en: "3D render with demo data. Hackshop has not yet run this on a real Sticky.",
    ja: "デモデータを使った3D映像です。Hackshopではまだ実機のStickyで動作を確認していません。",
  }),
  "/muse/stackchan": short("stackchan", 38, "A desk robot that moves while Muse thinks", "Museが考えるあいだ動く卓上ロボット"),
  "/muse/stopwatch": short("stopwatch", 37, "Hold one button and ask", "ボタンを押して質問"),
  "/reverse-engineering/m5stack-stopwatch-bench-counter": short("watch3", 38, "One StopWatch, three more gadgets", "StopWatchで作れる3つの道具", {
    en: "3D render with example screens. The trackpad and the globe are other makers' projects that run on their own units. Hackshop's counter compiles but has not been tested on a real StopWatch.",
    ja: "画面の内容が例の3D映像です。トラックパッドと地球儀は、それぞれの作者が実機で確認した作品です。Hackshopのカウンターはコンパイル確認のみで、実機では未検証です。",
  }),
  "/reverse-engineering/biuframe-synergy-10x1-dashboard": short("frame", 38, "The $50 photo frame that is an Android tablet", "50ドルのフォトフレームの中身はAndroidタブレット", {
    en: "3D render with example screens. The hack is Wes Bos's; Hackshop has not tested it on a real frame.",
    ja: "画面の内容が例の3D映像です。改造はWes Bosによるもので、Hackshopでは実機で未検証です。",
  }),
  "/resources/muse-on-a-raspberry-pi": short("pi", 35, "One sentence turns on the lamp", "ひと言でランプを点ける"),
};

/** Pages about a device whose film sits on another page. */
const SAME_FILM: Readonly<Record<string, string>> = {
  "/uses/muse-stopwatch": "/muse/stopwatch",
  "/reverse-engineering/skylight-calendar-15-local-dashboard": "/reverse-engineering/biuframe-synergy-10x1-dashboard",
};

export const shortFor = (path: string): BuildShort | null => SHORTS[SAME_FILM[path] ?? path] ?? null;
