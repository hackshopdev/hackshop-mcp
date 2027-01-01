/**
 * External hardware evidence for the lesson pages, the public API and MCP.
 * The demo, report or specification, and setup guide are cited separately.
 * A published result never upgrades the proof state of a Hackshop build.
 */
type Copy = { en: string; ja: string };

export interface LessonCitation {
  publisher: string;
  url: string;
  label: Copy;
}

export interface LessonEvidence {
  /** Date the links and reports were checked, not the hardware test date. */
  checked: string;
  hackshop_hardware_test: false;
  kind: "power_measurement" | "developer_report" | "manufacturer_reference";
  model: string;
  title: Copy;
  observation: Copy;
  conditions: Copy;
  recovery: Copy;
  demo: LessonCitation;
  source: LessonCitation;
  guide: LessonCitation;
}

const checked = "2027-01-01";
const citation = (publisher: string, url: string, en: string, ja: string): LessonCitation => ({
  publisher, url, label: { en, ja },
});

const piPower = citation(
  "Raspberry Pi",
  "https://www.raspberrypi.com/news/reducing-raspberry-pis-carbon-footprint-with-the-right-low-power-modes/",
  "Power measurements", "消費電力の測定結果",
);
const piGuide = citation(
  "Raspberry Pi", "https://www.raspberrypi.com/documentation/computers/getting-started.html",
  "Cables and setup", "接続と初期設定",
);
const piConditions = {
  en: "One board at 24 °C with Ethernet, HDMI, a keyboard hub and a mouse. Readings exclude the monitor and power supply losses. The report does not specify the OS build.",
  ja: "室温24℃で基板1台に有線LAN、HDMI、ハブ付きキーボード、マウスを接続。モニターの消費電力と電源の損失は含みません。OSのビルド番号は非公表です。",
};

const records: ReadonlyMap<string, LessonEvidence> = new Map<string, LessonEvidence>([
  ["brilliant-labs-halo", {
    checked, hackshop_hardware_test: false, kind: "manufacturer_reference",
    model: "Brilliant Labs Halo",
    title: { en: "A round 256 × 256 drawing area", ja: "描画できるのは256 × 256画素の円形領域" },
    observation: {
      en: "The OLED panel has 640 × 480 pixels. Apps draw in a smaller circle. A line fits best across the middle, where the circle is widest.",
      ja: "有機ELパネル全体は640 × 480画素ですが、アプリが使えるのはその一部です。円の中央は左右の幅が最も広く、1行の文字を配置しやすい位置です。",
    },
    conditions: {
      en: "Brilliant Labs documents the display geometry. The video shows the display mount. This browser preview uses its own font and sends no notification to the glasses.",
      ja: "表示範囲はBrilliant Labsの公式仕様です。動画ではディスプレイの取り付け部を紹介しています。このプレビューはブラウザーのフォントを使い、メガネに通知を送りません。",
    },
    recovery: {
      en: "If an edge is missing even with short text, check the display alignment in the fitting guide. Stop at the end of the mount’s travel. Turning the lens too far can unscrew it.",
      ja: "短い文でも端が欠ける場合は、公式ガイドで表示位置の合わせ方を確認します。取り付け部が止まったら、それ以上押さないでください。レンズは回しすぎると外れます。",
    },
    demo: citation("Brilliant Labs", "https://www.youtube.com/watch?v=5nvhO4gLKZ4",
      "See the Halo display mount", "Haloのディスプレイ取り付け部を見る"),
    source: citation("Brilliant Labs", "https://docs.brilliant.xyz/halo/hardware/#display",
      "Halo display specifications", "Haloのディスプレイ仕様"),
    guide: citation("Brilliant Labs", "https://docs.brilliant.xyz/halo/using-halo/#fitting-and-focusing-the-display",
      "Fit and focus the display", "表示位置とピントの調整"),
  }],
  ["raspberry-pi-zero-2w", {
    checked, hackshop_hardware_test: false, kind: "power_measurement",
    model: "Raspberry Pi Zero 2 W",
    title: { en: "120 mA with Wi-Fi on", ja: "Wi-Fi接続時は120 mA" },
    observation: {
      en: "Pi Dramble measured this idle current with both HDMI and the activity LED off. A USB keyboard would change the load.",
      ja: "Pi DrambleがHDMIと動作LEDを切って測定した待機時の電流です。USBキーボードをつなぐと条件が変わります。",
    },
    conditions: {
      en: "Raspbian Lite, one minute at idle, built-in Wi-Fi and no USB accessories. The OS revision was unspecified.",
      ja: "Raspbian Liteで1分間待機。内蔵Wi-Fiを使い、USB機器は未接続です。OSの版は記載されていません。",
    },
    recovery: {
      en: "Keyboard silent? Check that the OTG adapter is in the socket marked USB. The other socket is the power input.",
      ja: "キーが反応しなければ、OTGアダプターが「USB」の端子に入っているか確認します。もう一方は電源用です。",
    },
    demo: citation("ExplainingComputers", "https://www.youtube.com/watch?v=Qxcyb5z2HDM&t=334s",
      "Boot test · 5:34", "起動テスト · 5:34"),
    source: citation("Pi Dramble", "https://www.pidramble.com/wiki/benchmarks/power-consumption.html",
      "USB meter readings", "USB電流計の測定結果"),
    guide: citation("Raspberry Pi", "https://www.raspberrypi.com/products/raspberry-pi-zero-2-w/",
      "Zero 2 W connectors", "Zero 2 Wの端子"),
  }],
  ["raspberry-pi-4b", {
    checked, hackshop_hardware_test: false, kind: "power_measurement",
    model: "Raspberry Pi 4 Model B",
    title: { en: "2.6 W at the desktop", ja: "デスクトップ待機時は2.6 W" },
    observation: {
      en: "Raspberry Pi measured 6.2 W in its heaviest CPU test on the same Pi 4. The processor slowed as it heated up.",
      ja: "Raspberry Piの測定では、同じPi 4に最も重いCPU負荷をかけたときは6.2 Wでした。発熱により動作速度が下がりました。",
    },
    conditions: piConditions,
    recovery: {
      en: "Blank screen? With the Pi shut down, connect the monitor to the micro HDMI port marked HDMI0. Connect power last.",
      ja: "画面が映らなければ、電源を切った状態でマイクロHDMIの「HDMI0」にモニターをつなぎます。電源は最後に接続します。",
    },
    demo: citation("RonsTechHub", "https://www.youtube.com/watch?v=jyK5pV9AoKY&t=1029s",
      "Connect a Pi 4B · 17:09", "Pi 4Bの配線 · 17:09"),
    source: piPower, guide: piGuide,
  }],
  ["raspberry-pi-5", {
    checked, hackshop_hardware_test: false, kind: "power_measurement",
    model: "Raspberry Pi 5",
    title: { en: "3.0 W at idle without a cooler", ja: "クーラーなしの待機時は3.0 W" },
    observation: {
      en: "The keyboard with its built-in USB hub alone added over 0.4 W at idle in Raspberry Pi’s test.",
      ja: "Raspberry Piの測定では、USBハブ内蔵のキーボードを接続したとき、待機時の消費電力の増加分は0.4 Wを超えました。",
    },
    conditions: piConditions,
    recovery: {
      en: "If USB devices lose power, check the supply. With a 5 V, 3 A supply, the Pi 5 limits USB accessories to 600 mA in total.",
      ja: "USB機器の電源が切れたら電源アダプターを確認します。Pi 5を5 V・3 Aで動かす場合、USB機器への給電は合計600 mAまでです。",
    },
    demo: citation("element14 presents", "https://www.youtube.com/watch?v=gL6NudUi1F0",
      "Hardware and first boot", "本体と初回起動"),
    source: piPower, guide: piGuide,
  }],
  ["m5stack-cardputer-adv", {
    checked, hackshop_hardware_test: false, kind: "developer_report",
    model: "M5Stack Cardputer ADV",
    title: { en: "A keypress wakes the ADV", ja: "キー入力でスリープから復帰" },
    observation: {
      en: "Developer tszarzynski tested the keyboard interrupt and wake from light sleep on an ADV. The driver reads the key that woke the board.",
      ja: "開発者のtszarzynskiは、ADV実機でキーボード割り込みとライトスリープからの復帰を確認しました。このドライバーでは復帰に使ったキーも読み取れます。",
    },
    conditions: {
      en: "October 2026 test using the Rust driver for esp-hal 1.x. This behavior depends on the firmware. The video uses UIFlow 2.0.",
      ja: "2026年10月にesp-hal 1.x向けのRustドライバーで検証。挙動はファームウェアによって変わります。動画はUIFlow 2.0の例です。",
    },
    recovery: {
      en: "If the display works but the keys do not, check for the ADV keyboard driver. It uses the TCA8418 controller. A v1.1 key map alone won’t drive it.",
      ja: "画面は映るのにキーが反応しなければ、ADVのTCA8418に対応するドライバーを確認します。v1.1のキー配列を移すだけでは動きません。",
    },
    demo: citation("M5Stack", "https://www.youtube.com/watch?v=7lvcqZ0K_Uw",
      "Cardputer ADV in UIFlow", "UIFlowでADVを動かす"),
    source: citation("tszarzynski", "https://github.com/tszarzynski/cardputer-adv/blob/326f92550a52f3df1e27b29a5af44c07c0c5e968/README.md#status",
      "Keyboard test notes", "キーボードの動作確認"),
    guide: citation("M5Stack", "https://docs.m5stack.com/en/core/Cardputer-Adv",
      "ADV pin map", "ADVのピン配置"),
  }],
  ["m5stack-stackchan", {
    checked, hackshop_hardware_test: false, kind: "developer_report",
    model: "M5Stack Stack-Chan · CoreS3",
    title: { en: "How far does a nod move?", ja: "うなずきの角度と速さ" },
    observation: {
      en: "In lbrenman’s Controls demo, a nod uses a 15° step and requests 300 ms per move. These are software settings. Actual travel time was unreported.",
      ja: "lbrenmanの実機デモでは、うなずきの角度を15°、1回の移動時間を300ミリ秒に設定しています。実際に動く時間の測定値は未公表です。",
    },
    conditions: {
      en: "UIFlow 2.0 v2.5.3 on a CoreS3 with the motorized body. In the separate factory test, watch for the display to return upright between the feet.",
      ja: "電動の台座を付けたCoreS3でUIFlow 2.0 v2.5.3を使用。別の例として、工場出荷時のテストでは最後に画面が左右の足の中央で垂直に戻るか見てください。",
    },
    recovery: {
      en: "If the face lights up but stays still, check that the app detects the body. Keep the base on a firm surface and let the test move the head freely.",
      ja: "顔が表示されても動かなければ、アプリが台座を認識しているか確認します。安定した台に置き、テスト中は頭に触れないでください。",
    },
    demo: citation("Valleytech Custom Solutions", "https://www.youtube.com/watch?v=QJGy43q6Kpo&t=322s",
      "Servo check · 5:22", "サーボの確認 · 5:22"),
    source: citation("lbrenman", "https://github.com/lbrenman/m5-stackchan-kitchen-sink-demo/blob/b5912e29c1a8feeb2340bb5887cf572b17b8059a/README.md#tested-on",
      "Tested setup and nod settings", "実機の構成とうなずきの設定"),
    guide: citation("M5Stack", "https://docs.m5stack.com/en/StackChan/",
      "Factory servo test", "出荷時のサーボテスト"),
  }],
  ["m5stack-stopwatch", {
    checked, hackshop_hardware_test: false, kind: "developer_report",
    model: "M5Stack StopWatch C152",
    title: { en: "One press, one button event", ja: "ボタン1回につき入力は1回" },
    observation: {
      en: "On one C152, jacobe603 recorded yellow as A and blue as B, with no duplicate presses. The report and video use different software from Hackshop’s counter.",
      ja: "jacobe603のC152実機では、黄色がA、青がBとして認識され、二重入力はありませんでした。検証と動画はどちらもHackshopのカウンターとは別の例です。",
    },
    conditions: {
      en: "The developer ran validate.ino on August 15, 2026. The report cites M5Unified 0.2.19. Verify your own button events before relying on the count.",
      ja: "2026年8月15日にvalidate.inoで確認。報告にはM5Unified 0.2.19の記載があります。実際の集計前に、手元の機器でも入力を確認してください。",
    },
    recovery: {
      en: "Use the built-in battery or USB-C. Leave the battery pin disconnected. On some v1.0 units the label says BAT on a 5 V input. M5Stack changed this pin in v1.0.1.",
      ja: "内蔵電池かUSB-Cを使い、電池端子には接続しないでください。v1.0の一部は5 V入力に「BAT」と誤記されています。v1.0.1で端子の仕様が変わりました。",
    },
    demo: citation("Valleytech Custom Solutions", "https://www.youtube.com/watch?v=p-kzJ5sOMvU",
      "StopWatch hardware demo", "StopWatchの実機紹介"),
    source: citation("jacobe603", "https://github.com/jacobe603/m5stack-stopwatch-reference/blob/4e3e564c535cfbf519674e7e2049b93e184b5c97/README.md#status",
      "Button test results", "ボタンのテスト結果"),
    guide: citation("M5Stack", "https://docs.m5stack.com/en/core/StopWatch",
      "Check the BAT label warning", "BAT印字に関する注意"),
  }],
]);

export function lessonEvidence(deviceId: string): LessonEvidence | undefined {
  return records.get(deviceId);
}
