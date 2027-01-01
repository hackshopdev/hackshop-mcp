import type { DirectoryText } from "./directory.js";

export type LessonSlug = "raspberry-pi" | "cardputer" | "stack-chan" | "stopwatch" | "halo";
export interface HardwareLesson {
  id: LessonSlug;
  device_id: string;
  kind: "simulation";
  label: DirectoryText;
  steps: DirectoryText[];
  note: DirectoryText;
  page_url: string;
  page_url_ja: string;
  guide_url: string;
  guide_url_ja: string;
  sources: string[];
}

type Lesson = Pick<HardwareLesson, "id" | "label" | "steps" | "note" | "sources"> & { guide: string };
const text = (en: string, ja: string): DirectoryText => ({ en, ja });
const site = "https://www.hackshop.dev";
const sdk = "https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/";

function pi(product: string, zero = false): Lesson {
  return {
    id: "raspberry-pi",
    label: text("Find the three Pi ports", "ラズパイの端子を3つ探す"),
    guide: "/resources/muse-on-a-raspberry-pi#setup",
    note: text("Use Zoom to read the markings. The illustration cannot detect which board you own.",
      "「拡大」で印字を確認できます。図から手元の基板の機種を自動判定することはできません。"),
    steps: zero ? [
      text("Find the dedicated Micro USB power input marked PWR IN.", "PWR INと印字された電源用のマイクロUSB端子を探します。"),
      text("Select the wider mini HDMI display socket.", "幅の広いミニHDMI映像端子を選びます。"),
      text("Choose the other Micro USB port for a USB OTG adapter.", "USB OTGアダプターをつなぐ、もう一方のマイクロUSB端子を選びます。"),
    ] : [
      text("Find the oval USB-C power input.", "楕円形のUSB-C電源端子を探します。"),
      text("Select the marked micro HDMI display output.", "印の付いたマイクロHDMI映像端子を選びます。"),
      text("Choose the rectangular USB-A sockets for a keyboard.", "キーボードをつなぐ長方形のUSB-A端子を選びます。"),
    ],
    sources: [
      "https://www.raspberrypi.com/products/" + product + "/",
      "https://www.raspberrypi.com/documentation/computers/getting-started.html",
    ],
  };
}

// Exact IDs only. Never attach a nearby board's task or firmware instructions.
const lessons = new Map<string, Lesson>([
  ["raspberry-pi-zero-2w", pi("raspberry-pi-zero-2-w", true)],
  ["raspberry-pi-4b", pi("raspberry-pi-4-model-b")],
  ["raspberry-pi-5", pi("raspberry-pi-5")],
  ["m5stack-cardputer-adv", {
    id: "cardputer",
    label: text("Fix a typo on the Cardputer ADV", "Cardputer ADVで入力ミスを直す"),
    guide: "/build/m5stack-cardputer-adv",
    note: text("The local keyboard exercise is for K132-ADV. Muse does not support typing chat messages. K132-V11 uses a separate port.",
      "K132-ADVのキー操作をブラウザー内で練習します。Museのチャットには文字を入力できません。K132-V11は別の機種用の設定を使います。"),
    steps: [
      text("Enter LEF on the simulated keyboard.", "画面のキーボードでLEFと入力します。"),
      text("Press Backspace once to remove F.", "Backspaceを1回押してFを消します。"),
      text("Type D and press Enter to confirm LED.", "Dを入力し、EnterでLEDを確定します。"),
    ],
    sources: [
      "https://shop.m5stack.com/products/m5stack-cardputer-adv-version-esp32-s3",
      sdk + "README.md#cardputer-adv-port",
    ],
  }],
  ["m5stack-stackchan", {
    id: "stack-chan",
    label: text("Make Stack-Chan turn and nod", "スタックチャンの顔を動かす"),
    guide: "/reverse-engineering/m5stack-stackchan-muse-body",
    note: text("These angles describe a browser illustration from the viewer’s perspective. Never send them to a servo.",
      "角度は画面を見る人を基準にした図の値です。サーボの制御値として使わないでください。"),
    steps: [
      text("Turn 30° to your right with the face level. Advance to the next pose.", "顔を水平に保ち、向かって右に30度回して次へ進みます。"),
      text("Keep that turn and tilt up by 20°. Advance again.", "右を向いたまま20度上を向かせ、次へ進みます。"),
      text("Return the tilt to zero without changing the turn. Finish the exercise.", "横向きの角度を保って上下の傾きを0度に戻し、練習を終えます。"),
    ],
    sources: [
      "https://shop.m5stack.com/products/stackchan-kawaii-co-created-open-source-ai-desktop-robot",
      sdk + "m5stack-stackchan.md",
    ],
  }],
  ["m5stack-stopwatch", {
    id: "stopwatch",
    label: text("Count and correct a batch on the C152", "C152で数を数えて訂正する"),
    guide: "/reverse-engineering/m5stack-stopwatch-bench-counter",
    note: text("This simulates the BenchCounter sketch, separate from Muse. Reset clears the simulated tally. The real sketch starts a new batch on boot.",
      "Museとは別のBenchCounterスケッチを画面で再現します。リセットは画面上の数を消します。実機のスケッチは起動時に0から始まります。"),
    steps: [
      text("Tap A to count one item.", "Aを押して1にします。"),
      text("Tap A again to reach two.", "もう一度Aを押して2にします。"),
      text("Tap B once to correct the count to one.", "Bを1回押して1に訂正します。"),
      text("Tap Reset in the browser to return to zero.", "ブラウザーのリセットを押して0に戻します。"),
    ],
    sources: [
      "https://docs.m5stack.com/en/core/StopWatch",
      site + "/bench/counter/BenchCounter.ino",
    ],
  }],
  ["brilliant-labs-halo", {
    id: "halo",
    label: text("Fit a notice on Halo’s display", "Haloの通知を1行に収める"),
    guide: "/models/brilliant-labs-halo#drawing=microdisplay",
    note: text("This is a local illustration. It saves no text, connects to no glasses and sends no notifications. Actual fonts may differ. Halo is a reference device with no Hackshop build plan, Muse setup or flashing step.",
      "ブラウザー内の図で練習します。入力した文は保存せず、眼鏡への接続や通知の送信もしません。実機とは書体が異なる場合があります。Haloは参考機種で、Hackshopの製作プランやMuseの設定、書き込み手順はありません。"),
    steps: [
      text("Read the long 3D printing reminder. Find the ellipsis where the round display cuts it off.",
        "3Dプリントの長いお知らせを読み、丸い画面で文が途中までしか見えないことを示す「…」を探します。"),
      text("Choose Shorten to try “Print ready”, or edit the notice locally until it fits on one line.",
        "「短くする」で「印刷完了」に変えるか、自分で1行に収まる文に直します。"),
      text("Choose Preview notice and check that the illustration shows the whole line.",
        "「通知を試す」を押し、図の中で文が最後まで読めることを確認します。"),
    ],
    sources: [
      "https://docs.brilliant.xyz/halo/hardware/#display",
      "https://docs.brilliant.xyz/halo/halo-sdk-lua/#display",
    ],
  }],
]);

export const LESSON_DEVICE_IDS: readonly string[] = [...lessons.keys()];

export function lessonPath(deviceId: string, locale: "en" | "ja"): string | null {
  const lesson = lessons.get(deviceId);
  if (!lesson) return null;
  const query = lesson.id === "raspberry-pi" ? "?device=" + deviceId : "";
  return (locale === "ja" ? "/ja" : "") + "/lessons/" + lesson.id + query;
}

export function lessonForDevice(deviceId: string): HardwareLesson | null {
  const lesson = lessons.get(deviceId);
  if (!lesson) return null;
  const { guide, ...task } = lesson;
  return {
    ...task, kind: "simulation", device_id: deviceId,
    page_url: site + lessonPath(deviceId, "en"),
    page_url_ja: site + lessonPath(deviceId, "ja"),
    guide_url: site + guide, guide_url_ja: site + "/ja" + guide,
  };
}
