import type { FirmwarePlaybook } from "@/lib/core/firmware";

export const families: Record<string, string> = {
  "zigbee-lighting": "Zigbee 照明", "bose-soundtouch": "Bose SoundTouch スピーカー",
  "robot-vacuum": "ロボット掃除機", "amazon-echo": "Amazon Echo シリーズ",
  "openwrt-router": "OpenWrt ルーター", "tasmota-iot": "Tasmota 対象のリレー",
  "ip-camera": "ネットワークカメラ",
};
export const compatibility = {
  verified: "記録上の対象で確認済み", community_confirmed: "コミュニティで確認",
  experimental: "実験段階", unsupported: "非対応", unknown: "対応条件が未確定",
};
export const identifiers = {
  model_number: "型番", codename: "コードネーム", hardware_revision: "ハードウェアの版",
  soc: "SoC / MCU", sensor: "センサー", wifi_module: "Wi-Fi モジュール", firmware_version: "ファームウェアの版",
};
export const interventions = {
  official_local_api: "公式ローカル API", protocol_replacement: "ローカル通信方式の変更",
  cloud_replacement: "クラウドサービスの置き換え", stock_firmware_overlay: "純正ファームウェアへの機能追加",
  custom_userspace: "独自の Linux ユーザー環境", full_replacement: "ファームウェアの置き換え", research_only: "調査のみ",
};
const projectNotes: Record<string, string> = {
  "techo5-echo-dot-2": "この記録が扱うのは第2世代の Echo Dot（RS03QR）だけです。TECHO5 Dot の資料には第3〜第5世代の Echo Dot も掲載されていますが、導入方法が異なり、Hackshop には記録がありません。この記録をほかの世代に当てはめることはできません。",
  "techo5-echo-show-5-2": "TECHO5 の作者が日常利用を報告しているのは、この2021年モデルです。世代とコードネームの両方を照合します。",
  "techo5-echo-show-5-1": "TECHO5 の作者による実機報告の対象は2019年モデルです。2021年モデルとは別のハードウェアとして記録されています。",
  "techo5-echo-show-8-1": "TECHO5 の資料は、初代 Echo Show 8 を日常的に使用していると報告しています。「実験段階」は Hackshop 独自の区分で、Hackshop が自ら確認できるまで据え置いています。",
  "techo5-echo-spot-1": "TECHO5 の資料が扱うのは2017年発売の初代 Echo Spot です。後年の同名製品は対象外です。",
  "openwrt-archer-c7-v5": "OpenWrt のこの記録は Archer C7 の v5 系に限られます。購入時の商品名に加え、本体ラベルのハードウェア版を確認してください。",
  "openwrt-gl-mt3000": "OpenWrt の対象は GL-MT3000 です。Beryl や Slate というシリーズ名だけでは機種を特定できません。",
  "tasmota-sonoff-basic-r2": "Tasmota の資料では SONOFF Basic R2 の基板と搭載チップが識別条件です。商用電源を扱う機器なので、電気的な安全性も選定条件に含めます。",
  "tasmota-shelly-1": "Tasmota のこの資料は初代 Shelly 1 向けです。Shelly Plus、Pro、Gen3 は対象に含まれません。",
  "thingino-atom-cam-2": "Thingino の対象を決めるには、型番に加えて SoC、撮像センサー、Wi-Fi モジュールの三つが一致する必要があります。",
  "wz-mini-hacks-wyze-cam-v3": "wz_mini_hacks のこの記録は 4.36.9.139 に限られます。後続のファームウェアで同じ挙動になるかは確認されていません。",
  "zigbee-hue-a19-gen1-2": "Zigbee2MQTT や diyHue を検討する際は電球の Zigbee 型番を確認します。ペアリング時の動作や利用できる機能は型番に依存します。",
  "streborn-soundtouch-10": "SoundTouch Reborn のこの記録は Bose のファームウェア 27.0.6 が対象です。別のバージョンには適用できません。",
  "dorita980-roomba-980": "dorita980 は Roomba 980 のローカル通信に関するプロジェクトです。Matter を前提とする v4 世代はこの記録の対象外です。",
  "valetudo-dreame-l10-pro": "Valetudo の対応には製造時の版と純正ファームウェアの版が関わります。この記録では後者を特定していないため、RLS5L の表記だけでは対応を判断できません。",
};
export function firmwareNote(p: FirmwarePlaybook) { return projectNotes[p.id]; }
// Echo generations share a product name. Keep the generation and any year
// from the reviewed catalog in both the article heading and the search result.
function echoLabel(p: FirmwarePlaybook) {
  return p.targets[0].marketing_name.replace(
    / \((\d+)(?:st|nd|rd|th) Generation(?:, (\d{4}))?\)/,
    (_, generation, year) => `（第${generation}世代${year ? "、" + year + "年" : ""}）`,
  );
}
export function firmwareTitle(p: FirmwarePlaybook) {
  if (p.id.startsWith("techo5-echo-")) return echoLabel(p) + "とTECHO5の対応条件";
  return p.targets[0].marketing_name + " の対応条件";
}
export function firmwareDescription(p: FirmwarePlaybook) {
  if (p.id.startsWith("techo5-echo-")) {
    return `${echoLabel(p)}はTECHO5の対象？ 機種の見分け方と照合に必要な情報、注意点、出典の確認日をまとめました。互換性の資料区分は「${compatibility[p.compatibility]}」です。`;
  }
  return p.targets[0].marketing_name + " を対象とする「" + interventions[p.intervention] + "」の記録です。互換性の資料区分は「" + compatibility[p.compatibility] + "」。対象の識別情報と出典の確認日を掲載します。";
}
