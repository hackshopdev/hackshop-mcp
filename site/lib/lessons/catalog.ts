import type { LessonSlug } from "../core/hardware-lessons";
import type { Locale, Text } from "../ui/nav";

interface LessonCopy {
  name: string;
  title: Text;
  action: Text;
  description: Text;
  search: string;
  image: string;
}

const t = (en: string, ja: string): Text => ({ en, ja });
export const lessonIndex = {
  title: t("Interactive hardware lessons", "実機なしで試せるハードウェア講座"),
  description: t(
    "Find Pi ports, type on a Cardputer ADV, pose Stack-Chan, count parts or fit a message on Halo glasses. Five hands-on exercises in your browser.",
    "ラズパイの端子探し、Cardputer ADVのキー操作、スタックチャンの首振り、StopWatchでの数取り、Haloの通知表示をブラウザーで体験できます。",
  ),
};
export const lessonCopy: Record<LessonSlug, LessonCopy> = {
  "raspberry-pi": {
    name: "Raspberry Pi",
    title: t("Find the Raspberry Pi ports", "ラズパイの端子を探そう"),
    action: t("Find the power port", "電源端子を探す"),
    description: t(
      "Zoom in on the Zero 2 W, Pi 4B or Pi 5. Match power, video and USB cables to the right sockets.",
      "Zero 2 W、Pi 4B、Pi 5の基板を拡大して、電源・映像・USB機器の接続先を見分けます。",
    ),
    image: "raspberry-pi-zero-2w",
    search: "pi4 pi5 pi zero 2 w 4b micro usb otg power hdmi ports ケーブル 電源 端子 ラズベリーパイ",
  },
  cardputer: {
    name: "Cardputer ADV",
    title: t("Try the Cardputer keyboard", "Cardputerのキー操作を試そう"),
    action: t("Fix a typo on tiny keys", "ミニキーボードで入力を直す"),
    description: t(
      "Check the model marking, type a three-letter word and fix the last letter with Backspace on a simulated Cardputer ADV.",
      "型番を見分けたら、画面上のCardputer ADVで3文字を入力し、Backspaceで最後の文字を直します。",
    ),
    image: "m5stack-cardputer-adv",
    search: "k132-adv k132-v11 m5stack keyboard led カードピューター キーボード タイピング",
  },
  "stack-chan": {
    name: "Stack-Chan",
    title: t("Make Stack-Chan turn and nod", "スタックチャンを振り向かせよう"),
    action: t("Make a robot nod", "ロボットをうなずかせる"),
    description: t(
      "Turn and tilt a virtual Stack-Chan. Match three poses and see how two axes of motion work together.",
      "画面上のスタックチャンの顔を左右と上下に動かし、3つのポーズに合わせながら2軸の動きを確かめます。",
    ),
    image: "m5stack-stackchan",
    search: "stackchan cores3 k151 m5stack robot pan tilt servo 首振り スタックチャンを操作 ロボット",
  },
  stopwatch: {
    name: "StopWatch C152",
    title: t("Count parts with a StopWatch C152", "StopWatch C152で部品を数えよう"),
    action: t("Run a pocket counter", "部品カウンターを試す"),
    description: t(
      "Count up, correct a miscount and reset a simulated M5Stack StopWatch. Get the matching counter sketch for the C152.",
      "M5Stack StopWatchの図で加算・修正・リセットを練習できます。実機用のカウンターのスケッチも公開しています。",
    ),
    image: "m5stack-stopwatch",
    search: "m5stack stopwatch c152 counter sketch parts reset ストップウォッチ カウンター 数取り器",
  },
  halo: {
    name: "Brilliant Labs Halo",
    title: t("Fit a notification on Halo glasses", "Haloに収まる通知を作ろう"),
    action: t("Fit a message on one line", "通知を1行にまとめる"),
    description: t(
      "Shorten a reminder and see how it fits on a tiny circular display. Your text stays in this tab.",
      "リマインダーを短くして、小さな丸い画面での見え方を確認します。入力した文章はこのタブの外には送信されません。",
    ),
    image: "brilliant-labs-halo",
    search: "smart glasses notification heads up oled microdisplay スマートグラス 小型ディスプレイ お知らせ メガネ",
  },
};

export function lessonPoster(image: string) {
  return image === "brilliant-labs-halo" || image === "m5stack-cardputer-v1-1" ?
    "/directory-art/" + image + ".svg" : "/renders/" + image + "/poster.webp";
}

export function lessonsRoot(locale: Locale) {
  return locale === "ja" ? "/ja/lessons" : "/lessons";
}
