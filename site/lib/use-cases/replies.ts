import { startableUse } from "../uses/build";

export const REPLIES_ADDED = "2027-01-01";

// Each first question mirrors the end check in the saved project. The second
// is another fixed example, so the reader can see the old answer disappear.
type Pair = readonly [readonly [string, string], readonly [string, string]];
type Example = ReturnType<typeof startableUse> & {
  id: string;
  model: string;
  label: { en: string; ja: string };
  check: { en: string; ja: string };
  pair: { en: Pair; ja: Pair };
};

export const REPLIES = [
  {
    ...startableUse("desk-buddy"), id: "desk", model: "CoreS3",
    label: { en: "Desk", ja: "机" },
    check: {
      en: "Set the screen on your desk. Can you read the answer from your chair without leaning in?",
      ja: "画面を机に置きます。椅子に座ったまま、前かがみにならずに答えを読めますか？",
    },
    pair: {
      en: [["What’s two plus three?", "5"], ["What’s three plus four?", "7"]],
      ja: [["2足す3は？", "5"], ["3足す4は？", "7"]],
    },
  },
  {
    ...startableUse("ai-charm"), id: "charm", model: "Waveshare 1.75C",
    label: { en: "Charm", ja: "チャーム" },
    check: {
      en: "Look at both ends of the greeting. Check again on a 1.75C before choosing a holder. The final C matters.",
      ja: "あいさつの両端が読めますか？ ケースを選ぶ前に、末尾にCが付く1.75Cの実機でも試しましょう。",
    },
    pair: {
      en: [["Say hello.", "Hello"], ["Say goodbye.", "Goodbye"]],
      ja: [["「こんにちは」と表示して", "こんにちは"], ["「さようなら」と表示して", "さようなら"]],
    },
  },
  {
    ...startableUse("muse-stopwatch"), id: "pocket", model: "M5Stack StopWatch",
    label: { en: "Pocket", ja: "ポケット" },
    check: {
      en: "Glance at the answer, then try a longer day of the week. Can you still read it in one glance?",
      ja: "返事をひと目で読めますか？ 質問を変えて、別の曜日もすぐに読み取れるか試しましょう。",
    },
    pair: {
      en: [["What comes after Monday?", "Tuesday"], ["What comes after Tuesday?", "Wednesday"]],
      ja: [["月曜の次は？", "火曜"], ["火曜の次は？", "水曜"]],
    },
  },
  {
    ...startableUse("push-to-talk-remote"), id: "remote", model: "M5StickS3",
    label: { en: "Remote", ja: "リモコン" },
    check: {
      en: "Try both questions. Check that the second answer replaces the first. Look for StickS3 on the case.",
      ja: "2つの質問を試します。古い答えが残らず、新しい答えに変わりますか？ 本体のStickS3の表記も確認しましょう。",
    },
    pair: {
      en: [["What’s one plus one?", "2"], ["What’s two plus two?", "4"]],
      ja: [["1足す1は？", "2"], ["2足す2は？", "4"]],
    },
  },
  {
    ...startableUse("fridge-calendar"), id: "fridge", model: "reTerminal E1001",
    label: { en: "Fridge", ja: "冷蔵庫" },
    check: {
      en: "Move the park visit by an hour. Can you read the new time from across the kitchen? This made-up event doesn’t sync with your calendar.",
      ja: "公園に行く時刻を1時間ずらします。キッチンの反対側から新しい時刻が読めますか？ 架空の予定で、カレンダーとは同期しません。",
    },
    pair: {
      en: [["Show the park visit at 9.", "09:00 Park"], ["Move the visit to 10.", "10:00 Park"]],
      ja: [["公園の予定を9時で表示して", "09:00 公園"], ["10時に変えて", "10:00 公園"]],
    },
  },
] as const satisfies readonly Example[];

export function replyAt(hash: string) {
  return REPLIES.find(item => hash === "#reply-" + item.id);
}

export function replyFor(slug: string) {
  return REPLIES.find(item => slug === item.slug);
}
