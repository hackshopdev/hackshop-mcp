import { makerProjects } from "@/lib/maker-projects";
import summaries from "@/lib/japanese/teardown-summaries.json";
import type { ReverseEngineeringExample } from "@/lib/core/reverse-engineering";

const topics: Record<string, string> = {
  "ipad-mini-4-browser-dashboard": "iPad mini 4 を卓上ダッシュボードにする",
  "m5stack-stopwatch-bench-counter": "M5Stack StopWatch で作る卓上カウンター",
  "geekmagic-ultra-desk-signal": "GeekMagic SmallTV Ultra で作る集中サイン",
  "biuframe-synergy-10x1-dashboard": "BIUFRAME Synergy 10X1 の家庭用ダッシュボード",
  "skylight-calendar-15-local-dashboard": "Skylight Calendar 15 インチを自作ダッシュボードとして再利用",
  "aimor-pf1007l-photo-frame": "PF1007L 写真フレームの機種差と Linux 表示環境",
  "echo-show-5-2nd-gen-hey-muse": "Echo Show 5 第2世代での Muse 表示の記録",
  "echo-dot-and-echo-2-local-assist": "Echo Dot と Echo 2 の音声端末としての再利用",
  "lenovo-smart-clock-2-helios": "Lenovo Smart Clock 2 の表示端末としての再利用",
  "roborock-s8-local-server": "Roborock S8 とローカルサーバーの対応記録",
  "lg-thinq-rethink-local-cloud": "LG ThinQ エアコンのローカル環境に関する記録",
  "haier-hs25vrb03-local-control": "Haier HS-25VRB03 の通信仕様に関する記録",
  "rainy75-pro-zmk": "Rainy 75 Pro キーボードと ZMK の対応記録",
  "airpods-pro-2-librepods": "AirPods Pro 2 USB-C と LibrePods の対応記録",
  "sengled-z01-z02-hub-reclaim": "Sengled Element Hub の Zigbee 対応記録",
  "geekmagic-open-firmware": "GeekMagic 小型画面と公開ファームウェア",
  "anycubic-kobra-3-rinkhals": "Anycubic Kobra 3 と Rinkhals の対象バージョン",
  "xiaomi-xiaoai-lx06-patch": "Xiaomi XiaoAI Speaker Pro のローカル音声に関する記録",
  "vestaboard-cm4-offline": "CM4 搭載 Vestaboard のオフライン表示",
  "ulanzi-tc002-custom-runtime": "Ulanzi TC002 の表示環境に関する記録",
  "aciq-k18w-uart-local-control": "ACiQ ミニスプリットの通信モジュールに関する記録",
  "tapo-p110-local-protocol": "Tapo P110 のローカル通信と対象バージョン",
  "orbit-bhyve-local-ble": "Orbit B-Hyve 散水タイマーと BLE の対応記録",
  "quietcool-it-af-smt-esphome": "QuietCool 換気ファンのコントローラーに関する記録",
  "lifebreath-rnc6-es-proxy": "LifeBreath RNC6-ES の換気制御に関する記録",
  "charnwood-aire-300-openwood": "Charnwood Aire 300 と OpenWood に関する記録",
  "microair-398ulbt-local-ble": "Micro-Air EasyStart Flex 398ULBT の BLE 通信",
  "govee-h7172-local-ble": "Govee H7172 製氷機の BLE 連携",
  "roomba-692-local-mqtt": "Roomba 692 のローカル MQTT 通信",
  "wii-nunchuk-i2c-capture": "Wii Nunchuk の保存済み I2C 信号の解析資料",
  "archer-c7-v5-rea-firmware-scan": "Archer C7 v5 向け OpenWrt イメージの解析資料",
  "max3232e-rea-uart-capture": "MAX3232E の保存済み UART 信号の解析資料",
  "rea-saved-hardware-analysis": "REA の保存済み信号とファームウェアの解析資料",
  "ilter-della-ac-control-demo": "DELLA エアコンのメニューバーと眼鏡型 UI のデモ",
  "apartment-iot-3d-menu-demo": "House Control で部屋を表示する 3D メニュー",
  "blue-star-ac-mcp-demo": "Blue Star エアコンの MCP 連携デモ",
  "apple-watch-ultra-2-android-companion": "Apple Watch Ultra 2 と Android の連携記録",
  "hue-lca003-openhue-ble-schedules": "Hue LCA003 の Bluetooth スケジュール",
  "hue-lca006-hueble-local-control": "Hue LCA006 と HueBLE の対象機種",
  "hue-bulbs-zigbee2mqtt-direct-control": "Hue 電球と Zigbee2MQTT の機種別対応",
  "hue-bridge-v2-local-api": "Hue Bridge V2 の公式ローカル API",
  "lilygo-t-display-s3-designs": "LILYGO T-Display-S3 の小型カラー表示パネル",
  "waveshare-esp32-s3-touch-lcd-7-designs": "Waveshare ESP32-S3 の7インチ室内パネル",
  "lilygo-t5-epaper-s3-designs": "LILYGO T5 ePaper S3 の電子ペーパーカレンダー",
  "m5stack-coreink-designs": "M5Stack CoreInk の磁石付き電子ペーパー表示器",
  "ulanzi-tc001-awtrix-ng-designs": "Ulanzi TC001 のドット表示と AWTRIX NG",
  "sunton-cyd-native-panel": "Sunton Cheap Yellow Display のタッチ UI",
  "sonoff-nspanel-original-local-dashboard": "初代 SONOFF NSPanel の室内ダッシュボード",
  "onn-7-2024-stock-kiosk": "onn 7インチタブレット（2024年版）のブラウザー表示",
  "solum-st-gr29000-openepaperlink": "SOLUM ST-GR29000 電子棚札の室内表示",
  "alexa-jukebox-personal-music-radio": "Alexa AudioPlayer と自分の音楽ライブラリ",
  "siri-remote-a1962-linux-events": "初代 Siri Remote A1962 の Linux 入力イベント",
  "echo-dot-3rd-gen-localdot-board": "Echo Dot 第3世代の基板を LocalDot に替えて Home Assistant で使う",
  "m5stack-stackchan-muse-body": "M5Stack StackChan を Muse の動く体にする",
  "waveshare-esp32-s3-rlcd-4-2-muse-display": "4.2インチ反射型液晶ボードに Muse を表示する",
  "colorlight-5a-75b-led-stock-ticker": "Colorlight 5A-75B の LED 受信カードで作る株価ティッカー",
  "openhaystack-esp32-find-my-tag": "OpenHaystack で ESP32 を「探す」(Find My) 対応タグにする",
};
export const evidence = {
  reproduced: ["第三者による再現記録あり", "原著者とは別の人による再現記録があります。同一の販売名でも部品や基板の版が異なる場合があります。"],
  documented: ["公開資料あり", "実装またはガイドを参照できます。この区分だけでは、第三者による再現や他の機種での動作までは確認できません。"],
  author_demo: ["作者によるデモ", "作者が実機で示した動作の記録です。同じ条件で再現できることや、異なる型番での対応は確認されていません。"],
  analysis_method: ["保存資料の解析", "保存済みのイメージや信号を対象とした記録です。実機からの取得、書き込み、実行時の動作を実証するものではありません。"],
};
export const categories = {
  display: "ディスプレイ", speaker: "スピーカー", input: "入力機器", sensor: "センサー",
  bulb: "照明", sbc: "シングルボードコンピューター", handheld: "携帯端末", "mini-pc": "小型 PC",
  wearable: "ウェアラブル", router: "ルーター・ハブ", other: "家電・その他",
};
export function recordTitle(p: ReverseEngineeringExample) { return makerProjects.find(item => item.slug === p.id)?.ja.title ?? topics[p.id] ?? p.title; }
const descriptions: Record<string, string> = summaries;

export function recordDescription(p: ReverseEngineeringExample) {
  const maker = makerProjects.find(item => item.slug === p.id);
  if (maker) return maker.ja.summary;
  if (p.id === "m5stack-stackchan-muse-body") return "M5Stack のスタックチャン（K151）に専用の Muse ファームウェアを入れると、話を聞いている間は首の向きを保ち、考えるときに首をかしげ、話すときにうなずきます。";
  if (p.id === "ipad-mini-4-browser-dashboard") return "PhilさんのiPad活用例をもとに、A1538・A1550のSafariで時計とショートカットを表示する作例を試せます。";
  return descriptions[p.id] ?? recordTitle(p);
}
