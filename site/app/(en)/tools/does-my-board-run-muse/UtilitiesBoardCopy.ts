import type { BoardEntry } from "@/lib/tools/board-lookup";

export function japaneseFeatures(entry: BoardEntry) {
  if (entry.status === "not-listed") return [["対応状況", "SDK の対応一覧にないため、機能は未確認です。"]];
  if (entry.indexOnly) return [["対応状況", "SDK の対応一覧に掲載されています。機能の詳細は SDK の機種別資料で確認してください。"]];
  if (entry.family === "linux") return [
    ["OS", entry.id === "raspberry-pi-zero-w"
      ? "初代 Zero W（ARMv6）には 32ビット版 Raspberry Pi OS（Bullseye 以降）を使います。64ビット版や Debian の armhf 版では動作しません。"
      : "機種に合う Raspberry Pi OS（Bullseye 以降）、Debian 11 以降、Ubuntu 22.04 以降など、SDK 対応の OS を使います。"],
    ["事前準備", "Bluetooth LE、信頼できるネットワーク、Python 3.9 以降、インストール用の管理者権限、ペアリング用の Muse アプリが必要です。"],
    ["標準機能", "コマンドの実行、ファイル操作、端末の状態確認ができます。"],
    ["音声通話（任意）", "ペアリング後に voice-call を使うには、割り当てられた VM の ID が必要です。マイクとスピーカーを使うリアルタイム通話には musegadget[voice] と PortAudio も必要です。"],
  ];
  return [
    ...(entry.family === "ble" ? [["接続", "Muse アプリと Bluetooth LE で接続（試験対応）"]] : []),
    ["表示", { "full-ui": "アバター・プッシュトゥトーク・設定画面", light: "状態ランプ", screen: "状態表示画面", "e-paper": "電子ペーパー", "led-ring": "LED リング", "rgb-led": "RGB LED", eyes: "2 枚の丸型画面にアバターの目を表示", linux: "画面不要", unknown: "未確認" }[entry.shows]],
    ["音声", { "push-to-talk": "ボタンを押して入力、初期設定では画面に文字で返答", buzzer: "音声入力、文字で返答（ブザー搭載）", "text-replies": "音声入力、文字で返答", "app-replies": "Muse アプリに返答を表示", "spoken-replies": "ボタンを押して入力、スピーカーから音声で返答", "needs-mic": "別途 PDM または I2S マイクが必要", none: "非対応", unknown: "未確認" }[entry.voice]],
    ["タッチ入力", entry.touch === null ? "未確認" : entry.touch ? "対応" : "非対応"],
    ["カメラ", { on: "対応", "off-by-default": "対応（初期設定では無効）", "add-on": "別売りのカメラモジュールとビルド設定で対応（初期設定では無効）", unused: "搭載していますが SDK では未使用", none: "非対応", unknown: "未確認" }[entry.camera]],
  ];
}
