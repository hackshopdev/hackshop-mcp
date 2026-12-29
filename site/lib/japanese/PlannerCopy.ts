import { REFUSED_JAPANESE_FEATURES } from "../core/japanese-terms";
import { japaneseSellersSentence } from "../japanese-sellers";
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
  ["linux", /ラズパイ|ラズベリーパイ/],
  ["voice", /話しかけ|音声入力|会話したい/], ["touch", /タッチ式|タッチ操作|タッチ画面/],
  ["screen", /表示したい|画面を使|タッチ式|タッチ画面/], ["air-sensors", /空気質を測|空気の汚れ|換気の目安/],
  ["camera", /カメラで|撮影したい/], ["battery", /ポケットに入|電池で|バッテリーで/],
  ["e-ink", /電子ペーパーで|電子ペーパーに/], ["big-screen", /冷蔵庫に.*表示|大画面で/],
];

export function japanesePlanFields(text: string, selected: PlanRequestFromAnswers): PlanRequestFromAnswers {
  const phrases = text.normalize("NFKC").replace(REFUSED_JAPANESE_FEATURES, " ").split(/[。、！？,;\n]|けれど|けど/);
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
// 機材からではなく「AIに何をしてほしいか」から聞き始める。
export const generalPromptJa = "hackshopのツールを使ってください。まず、AIに何をしてほしいか、どこで使いたいかを聞いてから、https://www.hackshop.dev/ja/uses の使い方の中から合うものとボードを提案してください。ツールが使えない場合は https://www.hackshop.dev/agents.md を読んでください。そのあと、まだ決まっていないこと（話しかけ方、センサー、予算）だけを聞き、ボードを選んだ理由と必要な部品を日本語で説明してください。" + purchasePrompt;
/** 「動作を確認する」用の短い依頼文。 */
export const testPromptJa = "hackshopのツールを使ってください。まず、AIに何をしてほしいか、どこで使いたいかを私に聞いてから、合う使い方とボードを提案してください。";
export function boardPromptJa(name: string, deviceId: string, idea = "") {
  const goal = idea.trim() ? `やりたいこと：${[...idea.trim()].slice(0, 45).join("")}${[...idea.trim()].length > 45 ? "…" : ""}。` : "";
  return `${name} を使う計画です。${goal}https://www.hackshop.dev/build/${deviceId}/build.md を読み、必要な部品と組み立て前の注意点を日本語で説明してください。${japaneseSellersSentence(deviceId)}${purchasePrompt}`;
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
  return gapLabels[gap] ?? gap.replace(/^over budget by about (\$[\d.]+)$/, "予算を約$1超過").replace(/^out of stock when checked (\S+)$/, "$1 の確認時点で在庫切れ");
}


// One natural line per planner warning type, keyed by how the English warning starts.
const WARNING_SUMMARIES_JA: Array<[string, string]> = [
  ["These agent-gadget boards can't drive around", "この一覧のボードは走り回ったりアームを動かしたりできません（M5Stack Stack-Chan の頭は向きを変えてうなずくだけです）。移動するロボットは、ビルドガイドやコミュニティ作例に一部の例があります。"],
  ["These agent-gadget boards can't move", "この一覧のボードは移動やアーム操作ができません。移動するロボットは、ビルドガイドやコミュニティ作例に一部の例があります。"],
  ["These Muse boards can't move", "この一覧のボードには、移動やアーム操作の機構がありません。"],
  ["These boards can't 3D-scan", "このボードでは3Dスキャンはできません。Hackshop の卓上3Dスキャナーのビルドガイドを参照してください。"],
  ["These boards have no pump", "このボードにはポンプ・バルブ・モーターの出力がありません。水やり・給餌・施錠には別の駆動回路が必要です。"],
  ["Switching a garage door", "ガレージの開閉やリレー、商用電源の切り替えはできません。感電や火災の危険があるため、認証済みのスマートリレーを使い、配線は電気工事士に任せてください。"],
  ["These boards can't cut or restore", "このボードは家電の電源を直接切り替えられません。認証済みのスマートプラグや電球を使い、ホームネットワーク経由で操作してください。"],
  ["Muse needs the internet", "Muse にはインターネット接続と Meta のクラウドが必要です。下の Muse 用ボードはオフラインでは使えません。"],
  ["To keep voice off the cloud", "クラウドを使わないよう、Muse ではなく Home Assistant 用のボードを選びました。音声認識と言語モデルは、手持ちのパソコンで動かします。"],
  ["The planner only covers small boards", "プランナーの対象は Muse と Home Assistant 用の小型ボードです。Jetson・Hailo・Coral は、下の機器ページをご覧ください。"],
  ["These boards drive their own small screen", "このボードは LED テープや LED マトリクスを駆動できません。LED コントローラーと十分な容量の電源が必要です。"],
  ["A smart mirror needs", "スマートミラーには鏡の裏に置く大型モニターが必要です。この一覧の画面は数インチです。"],
  ["These boards are indoor devices", "このボードは屋内用です。屋外では防水・通気のあるケースに入れるか、屋外センサーの値を屋内で読み取ってください。"],
  ["This idea reuses hardware", "手持ちの機器を再利用するアイデアです。下の候補は新しいボードです。再利用や書き換えは、ファームウェアの手順集と解析事例を参照してください。"],
  ["The idea didn't name a need", "必要な機能（音声・画面・カメラ・センサーなど）が読み取れなかったため、下の候補は汎用ボードです。上の質問に答えると絞り込めます。"],
  ["This project runs its own firmware", "この作品は Muse ではなく専用のファームウェアで動きます。下のボードは Muse 用で、この用途には使えません。対応するボードと手順は作品のページで確認してください。"],
  ["This project also needs a USB thermal", "この作品には、USB接続のサーマルプリンター、用紙、microUSBのOTGアダプターも必要です。部品表と合計額は Raspberry Pi の分だけです。"],
  ["Unknown device id", "カタログにない機器 ID が指定されたため、無視しました。"],
];

export function warningSummaryJa(warning: string) {
  const known = WARNING_SUMMARIES_JA.find(([prefix]) => warning.startsWith(prefix));
  if (known) return known[1];
  if (warning.includes("the idea says no microphone")) return "最上位の候補の基板にはマイクが付いています。マイクなしを希望する場合は、購入前に仕様を確認してください。";
  if (warning.includes("the idea says no camera")) return "最上位の候補にはカメラが付いています。カメラなしを希望する場合は、別の候補を選んでください。";
  if (warning.includes("may be hard to buy")) return "最上位の候補は、確認時点で在庫切れまたは販売終了でした。購入前に販売ページを確認してください。";
  const speaker = warning.match(/as an (.+) speaker\./);
  if (speaker) return `この候補は Muse 用です。${speaker[1]} のスピーカーとしては使えません。`;
  if (/^No (pocket|desk|wall|hidden) board /.test(warning)) return "希望の設置場所と必要な機能を同時に満たす候補がありません。";
  if (warning.includes("No single board here")) return "最上位の候補でも必須機能が一部足りません。各ボードの「条件との差」を確認してください。";
  return "選定条件についての注意があります。";
}

export function noteSummaryJa(note: string): string {
  if (note.startsWith("The budget isn't in US dollars")) return "予算は米ドルで入力してください。円などの金額は換算されないため、絞り込みに使っていません。";
  if (note.startsWith("Nothing on")) return "予算内で条件に合う候補がありません。";
  if (note.includes("would come first")) return "条件に最も合うボードは、確認時点で在庫切れまたは販売終了のため候補から外しました。";
  return "すべての機能を備えたボードはありません。";
}
