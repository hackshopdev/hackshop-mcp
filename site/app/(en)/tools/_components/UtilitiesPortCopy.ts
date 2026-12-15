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

const exampleNames: Record<string, string> = {
  "/dev/cu.usbmodem* (two of them; use the one ending in 3)": "/dev/cu.usbmodem*（末尾が 3 のポート）",
  "A new /dev/cu.usbserial or /dev/cu.usbmodem name": "新しく増えた /dev/cu.usbserial または /dev/cu.usbmodem",
  "Two new ports. Use the second one; the first is the camera chip.": "追加された 2 番目のポート（1 番目はカメラ用）",
  "COM3, COM4 and so on. The number changes from computer to computer.": "COM3、COM4 など（番号は環境によって異なります）",
  "Two /dev/cu.usbmodem* ports — use the one ending in 3": "/dev/cu.usbmodem* のうち末尾が 3 のポート",
  "Two /dev/ttyACM* ports — use the second one": "2 番目の /dev/ttyACM*",
  "Two COM ports — use the second one": "2 番目の COM ポート",
  "COM port under Ports (COM & LPT)": "「ポート (COM と LPT)」に表示される COM ポート",
  "/dev/cu.wchusbserial* (with WCH's driver)": "/dev/cu.wchusbserial*（WCH のドライバー導入時）",
};

export function portExample(name: string) {
  return exampleNames[name] ?? name.replaceAll(" or ", " または ").replace("COM port", "COM ポート");
}

export const chipAdvice: Record<import("@/lib/tools/serial-ports").UsbChipId, [string, string]> = {
  "espressif-native": ["macOS と Linux ではドライバーの追加は不要です。Windows 10 以降はインターネット接続時に自動で入り、Windows 7 と 8 では Espressif のドライバーが必要です。", "ボードを接続し直し、ポート一覧に新しく表示された名前を選びます。"],
  "espressif-s2": ["Espressif の表では 303a:0002 は ESP32-S2 内蔵の USB-OTG ポートです。ドライバーの要否はボードの資料で確認してください。", "書き込みで接続できない場合は、機種の資料にあるダウンロードモードの手順を確認します。"],
  "espressif-other": ["ベンダー ID は Espressif のものですが、このプロダクト ID は Espressif のチップ内蔵 ID 一覧にありません。ボードの資料でドライバーを確認してください。", "書き込みで接続できない場合は、機種の資料にあるダウンロードモードの手順を確認します。"],
  "wch-ch340": ["Linux は ch341、最近の macOS は標準ドライバーを使用します。Windows で警告が出る場合は WCH の資料を確認してください。", "書き込み前に、同じポートを使用しているシリアルモニターを閉じます。"],
  "wch-ch342": ["WCH は CH342 が USB CDC 規格に準拠していると説明しており、Linux では標準の cdc-acm ドライバーで動作します。macOS も標準ドライバーで 2 つのポートを表示します。Windows で両方のポートが「ほかのデバイス」に表示される場合は、WCH からドライバーを入手してください。", "Watcher は 2 番目のポートが ESP32-S3 用です。書き込み前に SDK の手順で nvsfactory をバックアップしてください。"],
  "wch-ch343": ["WCH はこのチップが USB CDC 規格に準拠していると説明しており、Linux では標準の cdc-acm ドライバーで動作します。Windows や macOS でポートが出ない場合は WCH のドライバーを確認してください。", "WCH のドライバーでは、この ID は 2 ポートの CH342 ではなく単体のチップです。SenseCAP Watcher の場合は機種一覧で Watcher を選び、末尾が 3 のポートを使い、書き込み前に nvsfactory をバックアップしてください。"],
  "wch-ch9102": ["WCH は CH9102 が USB CDC 規格に準拠していると説明しており、Linux では標準の cdc-acm ドライバーで動作します。Windows や macOS でポートが出ない場合は、WCH からドライバーを入手してください。", "SDK の推奨に従い通信速度を 230400 baud 以下にします。"],
  "wch-other": ["ベンダー ID は WCH のものですが、このプロダクト ID は当サイトの表にありません。Windows の「ほかのデバイス」に表示される場合は、基板上のチップ名を確認し、WCH からドライバーを入手してください。", "データ通信対応のケーブルと機種別の通信速度を確認します。"],
  "silabs-cp210x": ["Windows でドライバーが不足する場合は Silicon Labs の CP210x Universal Windows Driver を確認してください。", "シリアルモニターを閉じ、機種の SDK 資料で通信速度を確認します。"],
  ftdi: ["COM ポートが割り当てられない場合は FTDI の VCP ドライバー資料を確認してください。", "モジュール単体を接続する場合はメーカー指定の電源を使用してください。"],
  unknown: ["抜き差しで変わるポートを探し、デバイス マネージャーまたは lsusb でチップ名を確認してください。", "機種の資料で USB 接続方法を確認してください。"],
};
