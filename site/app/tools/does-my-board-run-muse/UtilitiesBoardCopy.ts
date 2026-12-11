import type { BoardEntry } from "@/lib/tools/board-lookup";

export function japaneseFeatures(entry: BoardEntry) {
  if (entry.status === "not-listed") return [["対応状況", "SDK の対応一覧にないため、機能は未確認です。"]];
  if (entry.family === "linux") return [
    ["必要な環境", "Bluetooth LE、sudo を利用できるアカウント、Raspberry Pi OS Bullseye 以降、Debian 11 以降、または Ubuntu 22.04 以降"],
    ["機能", "端末の状態確認やファイル操作。画面・音声・カメラの機能は Linux SDK に含まれません。"],
  ];
  return [
    ["表示", { "full-ui": "アバター・プッシュトゥトーク・設定画面", light: "状態ランプ", screen: "状態表示画面", "e-paper": "電子ペーパー", "led-ring": "LED リング", "rgb-led": "RGB LED", linux: "画面不要", unknown: "未確認" }[entry.shows]],
    ["音声", { "push-to-talk": "ボタンを押して入力、画面に文字で返答", buzzer: "音声入力、文字で返答（ブザー搭載）", "text-replies": "音声入力、文字で返答", "app-replies": "Muse アプリに返答を表示", "needs-mic": "別途 I2S マイクが必要", none: "非対応", unknown: "未確認" }[entry.voice]],
    ["タッチ入力", entry.touch === null ? "未確認" : entry.touch ? "対応" : "非対応"],
    ["カメラ", { "off-by-default": "対応（初期設定では無効）", unused: "搭載していますが SDK では未使用", none: "非対応", unknown: "未確認" }[entry.camera]],
  ];
}
