import type { IntakeQuestionId, PlanRequestFromAnswers } from "../ui/intake";

export const questionLabels: Record<IntakeQuestionId, string> = {
  size: "どこで使いますか？", interaction: "どんな操作をしたいですか？",
  sensing: "周囲の様子を調べますか？", budget: "予算はいくらですか？（米ドル）",
};

export const optionLabels: Record<string, string> = {
  pocket: "ポケットに入れて", desk: "机の上で", wall: "壁や冷蔵庫に取り付けて", hidden: "目立たない場所で",
  voice: "話しかける", touch: "画面をタッチする", "light-button": "ランプとボタンを使う",
  camera: "カメラで見る", "air-quality": "空気質を測る", none: "センサーは不要",
  "under-25": "25ドルまで", "under-50": "50ドルまで", "under-100": "100ドルまで", "no-limit": "上限なし",
};

export const plannerExamplesJa = [
  "机に置いて話しかける端末", "冷蔵庫に家族の予定を表示したい", "空気の汚れを測りたい", "ポケットに入るタッチ式リモコン",
];

export const needsJa: Record<string, string> = {
  voice: "音声入力", screen: "画面表示", images: "画像表示", touch: "タッチ操作", camera: "カメラ",
  "air-sensors": "空気質センサー", "e-ink": "電子ペーパー", battery: "バッテリー駆動",
  round: "丸型画面", "home-tunnel": "ホームネットワーク", "big-screen": "大型画面", compute: "サーバー処理", linux: "Linux",
};

// Translate common positive requests into the existing structured API fields.
// The user's own description remains intact in both the request and saved build.
const cues: [string, RegExp][] = [
  ["voice", /話しかけ|音声入力|会話したい/], ["touch", /タッチ式|タッチ操作|タッチ画面/],
  ["screen", /表示したい|画面を使|タッチ式|タッチ画面/], ["air-sensors", /空気質を測|空気の汚れ|換気の目安/],
  ["camera", /カメラで|撮影したい/], ["battery", /ポケットに入|電池で|バッテリーで/],
  ["e-ink", /電子ペーパーで|電子ペーパーに/], ["big-screen", /冷蔵庫に.*表示|大画面で/],
];

export function japanesePlanFields(text: string, selected: PlanRequestFromAnswers): PlanRequestFromAnswers {
  const phrases = text.normalize("NFKC").split(/[。、！？,;\n]|けれど|けど/);
  const positive = phrases.filter((phrase) => !/不要|いらない|要らない|使わない|なし|なくて|なくても/.test(phrase)).join("、");
  const inferred = cues.filter(([, pattern]) => pattern.test(positive)).map(([need]) => need);
  const needs = [...new Set([...(selected.needs ?? []), ...inferred])];
  const size = selected.size ?? (/ポケット/.test(positive) ? "pocket" : /冷蔵庫|壁掛け/.test(positive) ? "wall" : /机|卓上/.test(positive) ? "desk" : undefined);
  const budget = positive.match(/(\d+(?:\.\d+)?)\s*(?:米ドル|ドル)(?:以内|まで|以下)/);
  return {
    ...selected,
    ...(size ? { size } : {}),
    ...(needs.length ? { needs } : {}),
    ...(selected.budget_usd === undefined && budget && Number(budget[1]) > 0 && Number(budget[1]) <= 100000 ? { budget_usd: Number(budget[1]) } : {}),
  };
}

const purchasePrompt = '購入前に品目・数量・販売店・合計額を示し、"Place this order for $<total> at <seller>?" と確認して明確な同意を待ってください。自動注文できない販売店はリンクを案内してください。';
export const generalPromptJa = "https://www.hackshop.dev/agents.md を読み、Muse 用の端末づくりを日本語で手伝ってください。置き場所、操作方法、センサー、予算を聞き、ボードを選んだ理由と必要な部品を説明してください。" + purchasePrompt;
export function boardPromptJa(name: string, deviceId: string) {
  return `${name} を使う計画です。https://www.hackshop.dev/build/${deviceId}/build.md を読み、必要な部品と組み立て前の注意点を日本語で説明してください。${purchasePrompt}`;
}

export const gapLabels: Record<string, string> = {
  "voice: voice notes only, no PSRAM for its own voice session or spoken replies": "音声メモのみ。PSRAM がなく、音声セッションや読み上げには非対応",
  "voice: buzzer only, so no spoken replies": "ブザーのみで音声応答は不可",
  "voice: no push-to-talk mic and speaker": "プッシュトゥトーク用のマイクとスピーカーの組み合わせなし",
  "screen: no display UI": "画面表示なし", "images: no image display": "画像表示なし",
  "touch: no touch input": "タッチ入力なし", "camera: no camera": "カメラなし",
  "air sensors: no air-quality sensors": "空気質センサーなし", "e-ink: not an e-paper board": "電子ペーパー非搭載",
  "battery: no portable power option": "携帯用電源の選択肢なし", "round: not a round display": "丸型画面ではありません",
  "home network: no Muse home-network tunnel": "Muse のホームネットワークトンネル非対応",
  "big screen: display under 3.5 inches": "画面は3.5インチ未満", "compute: too light for server workloads": "サーバー処理には性能不足",
  "linux: not a Linux gadget": "Linux 非対応", "End of life at the vendor": "メーカーでの取り扱い終了", "over budget": "予算超過",
};
export function gapJa(gap: string) {
  return gapLabels[gap] ?? gap.replace(/^over budget by about (\$[\d.]+)$/, "予算を約$1超過");
}


export function warningSummaryJa(warning: string) {
  if (warning.startsWith("These Muse boards can't move")) return "この一覧のボードには、移動やアーム操作の機構がありません。";
  const speaker = warning.match(/as an (.+) speaker\./);
  if (speaker) return `この候補は Muse 用です。${speaker[1]} のスピーカーとしては使えません。`;
  if (/^No (pocket|desk|wall|hidden) board /.test(warning)) return "希望の設置場所と必要な機能を同時に満たす候補がありません。";
  if (warning.includes("No single board here")) return "最上位の候補でも必須機能が一部足りません。各ボードの「条件との差」を確認してください。";
  return "選定条件についての注意があります。";
}
