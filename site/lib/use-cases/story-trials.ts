// Each trial runs on a separate device. Keep the story's publication edits
// separate from the date on which the hardware evidence was last verified.
const trials = {
  "skylight-calendar-15-local-dashboard": {
    source: "teardown", test: "calendar", updated: "2026-12-31",
    en: "Try a day on your phone before changing the Skylight. Move practice to 5 pm. Can everyone still spot the piano lesson?",
    ja: "Skylightに手を加える前に、スマホで予定の見本を開いてみましょう。練習を17時にずらしても、ピアノの時間がひと目で分かりますか？",
  },
  "lenovo-smart-clock-2-helios": {
    source: "teardown", test: "calendar", updated: "2026-12-31",
    en: "Would a bedside agenda be readable from your pillow? Put your phone where the Lenovo clock sits and try a day with long event names.",
    ja: "枕元のLenovoの時計と同じ位置にスマホを置き、長い予定名を表示してみましょう。横になったままでも読めますか？",
  },
  "aimor-pf1007l-photo-frame": {
    source: "teardown", test: "calendar", updated: "2026-12-31",
    en: "Before changing the PF1007L, put your phone or tablet where the frame would go. Check whether you can read the next event from across the room.",
    ja: "PF1007Lを改造する前に、フォトフレームを置く場所にスマホやタブレットを置いてみましょう。離れた場所から次の予定が読めますか？",
  },
  "echo-dot-3rd-gen-localdot-board": {
    source: "teardown", test: "speaker", updated: "2026-12-31",
    en: "Just want to use the speaker? Leave the Echo Dot intact. Pair your phone over Bluetooth, lower the volume and play a short test tone.",
    ja: "スピーカーとして使いたいだけなら、Echo Dotを分解せずに試せます。スマホとBluetoothで接続し、音量を下げてからテスト音を鳴らしてみましょう。",
  },
  "echo-dot-and-echo-2-local-assist": {
    source: "teardown", test: "assist", updated: "2027-01-01",
    en: "Already use Home Assistant? On your phone, ask Assist whether a light you’ve shared with it is on. Check the answer against the light. You can leave the Echo unplugged.",
    ja: "すでにHome Assistantをお使いなら、Echoの電源は切ったままで大丈夫です。スマホでAssistに、公開済みの照明がついているか尋ねてみましょう。実際の照明と答えは合っていますか？",
  },
  "techo5-echo-spot-1": {
    source: "firmware", test: "bedside", updated: "2027-01-01",
    en: "Put your phone beside the Echo Spot. From your pillow, can you tell what time the piano lesson starts? The sample calendar runs on your phone. Leave the Spot as it is.",
    ja: "Echo Spotの隣にスマホを置き、予定の見本を開いてみましょう。横になったまま、ピアノの開始時刻が読めますか？ Echo Spotの設定は変えずに試せます。",
  },
} as const;

export type TrialSource = typeof trials[keyof typeof trials]["source"];

export function storyTrial(id: string, source: TrialSource) {
  if (!Object.hasOwn(trials, id)) return;
  const trial = trials[id as keyof typeof trials];
  return trial.source === source ? trial : undefined;
}

export function storyUpdated(id: string, source: TrialSource, verified: string) {
  const published = storyTrial(id, source)?.updated;
  return published && published > verified ? published : verified;
}
