import type { DeviceEntry } from "./types.js";

// These are examples of observable checks, never claims of compatibility.
// Use a stock function only when the manufacturer's instructions support it.
type Example = readonly [string, string];
const everydayChecks: Record<string, Example> = {
  display: [
    "Use the normal viewer or a documented demo to show one sample item, such as ‘09:00 · Walk’. Can you read it at the intended viewing distance?",
    "標準の表示機能や資料にあるデモで「9時　散歩」などの見本を1件表示し、使う場所から読める距離を確かめます。",
  ],
  speaker: [
    "At a low volume, play a short sample using the normal controls. Check that you can hear it and stop it again.",
    "通常の操作で短い音を小さな音量で再生し、使う場所で聞こえるか、停止できるかを確かめます。",
  ],
  handheld: [
    "Open a menu with the usual controls, select a harmless item such as Help, then go back. Which action would your project reuse?",
    "普段の操作でメニューを開き、ヘルプなどを表示して元に戻ります。作りたいものに使えそうな操作を一つ選びます。",
  ],
  bulb: [
    "If brightness control is already available, change it a little with the normal control. Check the light, then restore the original setting.",
    "すでに調光できる場合は、いつもの操作で明るさを少し変えます。変化を確認したら元に戻します。",
  ],
  wearable: [
    "Open the normal watch display and read one value at a glance. Check whether it is large enough for the intended use.",
    "いつもの表示画面を開き、一目で時刻などの値を読めるか確かめます。使いたい場面に合う文字の大きさを考えます。",
  ],
  router: [
    "On equipment you manage, compare the model and revision on the label with the read-only status page. Leave network settings unchanged.",
    "自分で管理している機器で、本体ラベルの型番と版を読み取り専用の状態画面と照合します。ネットワーク設定は変更しません。",
  ],
  sensor: [
    "Use a manufacturer sample or a harmless object, away from people. Check whether the intended input produces a visible change, without saving or sharing recordings.",
    "メーカーの見本か人のいない場所に置いた小物を使い、入力に応じて表示が変わるかを確かめます。録画や共有はしません。",
  ],
  input: [
    "Use the normal controls to move a selection by one item, then back. Check for a single response to each press.",
    "いつもの操作で選択位置を一つ動かしてから元に戻し、1回の操作に対して1回だけ反応するか確かめます。",
  ],
  sbc: [
    "Compare one documented startup indicator with what you see on an existing setup. If setup is incomplete, note which prerequisite is missing.",
    "設定済みの機器で、起動時の表示を資料と1点照合します。まだ起動できない場合は、足りないものを記録します。",
  ],
  "mini-pc": [
    "On an existing setup, open the usual system information screen. Check the installed model against the project requirements.",
    "設定済みの機器でシステム情報を開き、表示される型番をプロジェクトの要件と照合します。",
  ],
};
const hostCheck: Example = [
  "Look up the required host and interface. Compare both with the computer you already have and flag any mismatch before ordering.",
  "必要な本体の機種と接続方式を資料で確認し、手元の機器と照合します。違いがあれば注文前に書き出します。",
];
const fallback: Example = [
  "Choose a read-only check from the manual, such as comparing the model label with the supported models. Record what matches and what is still missing.",
  "対応機種の一覧と本体の型番を照合するなど、設定を変えずにできる確認を説明書から一つ選びます。一致した点と不明な点を書き出します。",
];

// Keep compatibility checks alongside the source links, before the first test.
export function modelRequirement(id: string): readonly [string, string] | undefined {
  if (id === "gopro-hero4") return [
    "Match HERO4 Black or Silver to its own manual. The two models have different controls. Open GoPro does not support HERO4.",
    "HERO4はBlackとSilverで操作方法が異なります。機種名と取扱説明書を照合します。HERO4はOpen GoProの対象外です。",
  ];
  if (id === "gopro-hero567") return [
    "Match the Black model number to its manual. Open GoPro does not support HERO5, HERO6 or HERO7. Use the archived community notes only as background.",
    "Blackの機種名と取扱説明書を照合します。HERO5・6・7はOpen GoProの対象外です。更新を終了した有志の資料は参考情報としてお読みください。",
  ];
  if (id === "lifx-a19-aiolifx") return [
    "Check the bulb in the Home Assistant LIFX integration. For a Python project, use lifx-async. The older aiolifx library is archived.",
    "Home AssistantのLIFX連携で使える機能を電球の種類ごとに確認します。Pythonではlifx-asyncが使えます。旧ライブラリのaiolifxは更新を終了しています。",
  ];
}

export function firstCheck(device: Pick<DeviceEntry, "id" | "category">): Example {
  if (device.id === "gopro-hero4") return [
    "With the camera on, find the Photo and Video icons in the manual. Which one matches the camera status screen? Leave recording off.",
    "電源を入れた状態で、取扱説明書の写真と動画のアイコンを見比べます。カメラのステータス画面にはどちらが表示されていますか。録画は不要です。",
  ];
  if (device.id === "gopro-hero567") return [
    "Frame a small object on the table. Can you see both ends on the camera’s rear screen? Leave recording off.",
    "卓上の小物にカメラを向け、背面のプレビュー画面で小物の両端が収まるか確かめます。録画は不要です。",
  ];
  if (device.id === "lifx-a19-aiolifx") return [
    "Test a quiet reminder on a light you control. Note its brightness, dim it one step, then restore it. If you use Home Assistant, check that its readout follows both changes.",
    "音を鳴らさずに合図を送れるか、自分が操作できる照明で試します。元の明るさをメモし、1段階暗くしてから元に戻します。Home Assistantを使っている場合は、画面の値も変わってから元に戻るか確認します。",
  ];
  if (device.id === "raspberry-pi-ai-hat-plus" || device.id === "raspberry-pi-ai-hat-plus-2") return hostCheck;
  if (!device.category || !Object.hasOwn(everydayChecks, device.category)) return fallback;
  return everydayChecks[device.category] ?? fallback;
}
