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
export function firmwareTitle(p: FirmwarePlaybook) {
  return p.targets[0].marketing_name + " の対応条件";
}
export function firmwareDescription(p: FirmwarePlaybook) {
  return p.targets[0].marketing_name + " を対象とする「" + interventions[p.intervention] + "」の記録です。互換性の資料区分は「" + compatibility[p.compatibility] + "」。対象の識別情報と出典の確認日を掲載します。";
}
