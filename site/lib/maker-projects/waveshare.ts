import type { MakerProjectGuide } from "./types";

const waveshare: MakerProjectGuide = {
  deviceId: "waveshare-esp32-s3-touch-lcd-4-3b",
  slug: "waveshare-4-3b-desk-dashboard",
  credit: "ClawPal · MinimalPulse (Kaayoos on GitHub)",
  download: "/samples/waveshare-4-3b/desk-check.mp3",
  sourceLinks: [
    { label: "Waveshare · ESP32-S3-Touch-LCD-4.3B", labelJa: "Waveshareの基板仕様", url: "https://docs.waveshare.com/ESP32-S3-Touch-LCD-4.3B" },
    { label: "Waveshare Store · SKU 27848", labelJa: "Waveshare公式ストア（SKU 27848）", url: "https://www.waveshare.com/esp32-s3-touch-lcd-4.3b.htm?sku=27848" },
    { label: "ClawPal v0.16.0 · GitHub Releases", labelJa: "ClawPal v0.16.0の配布ページ", url: "https://github.com/Kaayoos/ClawPal/releases/tag/v0.16.0" },
    { label: "MinimalPulse · ClawPal README", labelJa: "MinimalPulseの導入ガイド", url: "https://github.com/Kaayoos/ClawPal/blob/v0.16.0/README.md" },
    { label: "ClawPal · Board profiles", labelJa: "ClawPalの対応基板と復旧手順", url: "https://github.com/Kaayoos/ClawPal/blob/v0.16.0/boards/README.md" },
    { label: "ClawPal Slim · MakerWorld", labelJa: "MakerWorldのSlimケース印刷データ", url: "https://makerworld.com/en/models/3546648-esp32-s3-pc-monitor-spotify-weather-desk-buddy#profileId-4057099" },
    { label: "@ahm3dhub · X", labelJa: "@ahm3dhubによるXの紹介", url: "https://x.com/ahm3dhub/status/2129797081317408977" },
  ],
  en: {
    title: "Build a ClawPal desk dashboard on the Waveshare 4.3B",
    summary: "See your PC’s CPU and memory load on a 4.3-inch touchscreen, then pause a song with a tap. MinimalPulse’s ClawPal pairs the screen with a Windows companion over your local network.",
    parts: [
      "Waveshare ESP32-S3-Touch-LCD-4.3B, standard board without a case (SKU 27848). Waveshare listed it at US$36.99 on December 11, 2026, before shipping and tax.",
      "Windows x64 PC, USB-C data cable and a 2.4 GHz Wi-Fi network. The PC can use Ethernet on the same network.",
      "Optional enclosure and stand. The maker’s Slim case is sized for this B board with no battery installed.",
    ],
    steps: [
      { title: "Match the board before choosing a profile", text: "Check the board label for ESP32-S3-Touch-LCD-4.3B. Look for the final B, an 800 × 480 landscape display and the USB-C connector. USB detection checks the chip and flash capacity. The printed model identifies the display wiring and case fit." },
      { title: "Back up and install ClawPal", text: "Power the board from the PC with the data cable. Open ClawPal-Setup.exe from the linked v0.16.0 release. Confirm the 4.3B profile and keep “Save a full device backup” selected. Installation replaces the board’s current firmware. Keep USB connected while the installer backs up, writes and verifies it." },
      { title: "Check PC Monitor", text: "Join the display to your 2.4 GHz Wi-Fi in setup. Keep the Windows companion running. From the display’s Apps screen, open PC Monitor and watch the CPU chart advance. Memory usage gives a second reading you can compare with Task Manager." },
      { title: "Try play and pause", text: "Download the 24-second Desk check MP3 and open it in Windows Media Player. While it plays, open Media on the touchscreen. Tap pause, check that the time indicator on the PC stops, then tap play to resume from the same point." },
      { title: "Fit the optional case", text: "After the checks, disconnect power and try the maker’s 4.3B Slim case. Check that the USB plug seats fully and the touch area is clear before reconnecting power. Keep the original device backup if you plan to restore the earlier application." },
    ],
    checks: [
      "PC Monitor shows a changing CPU trace and a memory reading while the Windows companion is running.",
      "Media shows the Desk check track. Pausing and resuming on the display changes playback on the PC.",
      "The powered board sits securely on the desk and the USB plug is accessible.",
    ],
    evidence: "The ClawPal maintainer lists the 4.3B as tested on hardware. Hackshop checked the release, board profile and test audio. The render and walkthrough illustrate the build. A Hackshop bench test is pending.",
    downloadLabel: "Download the 24-second test track (MP3)",
  },
  ja: {
    title: "Waveshare 4.3Bで作る、PCの状態と音楽を操作する卓上パネル",
    summary: "PCのCPU使用率とメモリ使用量を4.3インチの画面で確認し、曲をタップで一時停止できます。MinimalPulseのClawPalを使い、タッチ画面とWindows PCを同じネットワークでつなぎます。",
    parts: [
      "Waveshare ESP32-S3-Touch-LCD-4.3Bのケースなし標準版（SKU 27848）。2026年12月11日時点のメーカー価格は36.99米ドルで、送料・税は別です。",
      "Windows x64のPC、データ通信対応のUSB-Cケーブル、2.4 GHzのWi-Fi。PCは同じネットワークに有線LANで接続しても使えます。",
      "必要に応じて3Dプリントするケースとスタンド。作者のSlimケースは、バッテリーを取り付けていない4.3B基板に対応します。",
    ],
    steps: [
      { title: "基板の型番と末尾のBを確認する", text: "基板の表記がESP32-S3-Touch-LCD-4.3Bであることを確認します。横長の800 × 480画面とUSB-C端子が目印です。USBで判別できるのはチップとフラッシュ容量です。画面の配線やケースの適合は基板に印刷された型番で判断します。" },
      { title: "バックアップを取ってClawPalを導入する", text: "USBデータケーブルでPCと基板を接続し、リンク先のv0.16.0リリースにあるClawPal-Setup.exeを開きます。4.3Bを選び、「Save a full device backup」を有効にします。書き込みを始めると現在のファームウェアが置き換わります。バックアップ、書き込み、検証がすべて終わるまでUSBを接続したままにしてください。" },
      { title: "PC Monitorで表示を確かめる", text: "セットアップ中に画面を2.4 GHzのWi-Fiに接続し、Windows側のコンパニオンアプリを起動したままにします。画面の「Apps」から「PC Monitor」を開き、CPUのグラフが更新されるか確認します。メモリ使用量はWindowsのタスクマネージャーとも見比べられます。" },
      { title: "テスト曲を再生して画面から止める", text: "24秒のテスト音源「Desk check」をダウンロードし、Windowsのメディアプレーヤーで再生します。再生中にタッチ画面の「Media」を開いて一時停止をタップします。PC側の再生位置が止まり、再生をタップすると同じ位置から続くことを確認します。" },
      { title: "動作を確認してからケースに収める", text: "電源を外し、必要に応じて作者の4.3B用Slimケースに基板を収めます。USBプラグが奥まで入り、ケースの縁がタッチ操作を妨げないことを確認してから電源をつなぎます。元のアプリに戻すためのバックアップはPCに保管してください。" },
    ],
    checks: [
      "Windows側のコンパニオンアプリを起動すると、「PC Monitor」のCPUグラフが更新され、メモリ使用量が表示される。",
      "「Media」に「Desk check」が表示され、タッチ操作でPCの再生を一時停止・再開できる。",
      "基板が机の上で安定し、USBプラグを抜き差しできる。",
    ],
    evidence: "ClawPalの開発元は4.3Bを実機検証済みとしています。Hackshopではリリース、基板プロファイル、テスト音源を確認しました。画像と動画は製作例のイメージです。Hackshopでの実機確認は今後行う予定です。",
    downloadLabel: "24秒のテスト音源をダウンロード（MP3）",
  },
};
export default waveshare;
