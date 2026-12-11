import type { OsId, PortFamily } from "@/lib/tools/serial-ports";

export const familyNames: Record<PortFamily, string> = {
  native: "ネイティブ USB（チップ内蔵）",
  ch340: "CH340 USB ブリッジ",
  ch342: "CH342 USB ブリッジ（2 ポート）",
  ch9102: "CH9102 USB ブリッジ",
  "cp2104-or-ch9102": "CP2104 または CH9102F USB ブリッジ",
  unknown: "USB の種類は不明",
};

export function portSummary(os: OsId, family: PortFamily) {
  if (os === "windows") return "デバイス マネージャーで「ポート (COM と LPT)」を展開します。USB を抜いたときに消える COM ポートが対象です。";
  if (family === "ch342") return os === "mac"
    ? "Watcher では usbmodem が 2 つ表示されます。ESP32-S3 には末尾が 3 のポートを使います。"
    : "Watcher を接続するとポートが 2 つ増えます。2 番目が ESP32-S3、最初のポートはカメラ用です。";
  return "ボードを外した状態と接続した状態で一覧を比べます。接続時に増えた名前がボードのポートです。";
}

export const checkCopy: Record<string, [string, string]> = {
  cable: ["データ通信に対応したケーブルを使う", "充電専用ケーブルでも電源ランプは点灯します。ファイル転送に使えるケーブルで試してください。"],
  "which-port": ["抜き差しして一覧を比較する", "ボードだけを一度外して一覧を確認し、再接続して増えたポートを探します。"],
  "watcher-port": ["Watcher のポートを区別する", "底面の USB-C から接続します。CH342 の 2 番目のポートが ESP32-S3 用です。"],
  "watcher-flash": ["Watcher の SDK 手順を確認する", "事前に nvsfactory のバックアップ手順を確認してください。専用スクリプトは数分間表示が止まることがあります。"],
  "download-mode": ["機種別の起動手順を確認する", "初回接続時のボタン操作やバックアップの要否は機種によって異なります。手元の機種の SDK 資料を確認してください。"],
  dialout: ["シリアルポートのアクセス権を確認する", "Linux では通常 dialout グループ（Arch では uucp）の権限が必要です。変更は再ログイン後に反映されます。"],
  driver: ["USB ドライバーを確認する", "Windows の「ほかのデバイス」に警告が出る場合は、USB チップのメーカー資料でドライバーを確認します。"],
  "port-busy": ["ポートを使用中のアプリを閉じる", "シリアルモニターや Arduino IDE などが同じポートを開いていないか確認します。"],
  baud: ["機種に合った通信速度を確認する", "転送の途中で接続が切れる場合は、SDK 資料に記載された通信速度を確認してください。"],
  power: ["電源仕様を確認する", "モジュール単体では USB アダプターの供給電流が足りない場合があります。メーカーの電源仕様を確認してください。"],
};
