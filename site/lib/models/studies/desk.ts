import { COLORS as C } from "../palette";
import type { Study, StudyPart } from "./study";

// Feature studies rather than fabrication drawings. Component sizes and positions
// are approximate. Each device names the source of its overall dimensions.
type Point = StudyPart["size"];
type Detail = Pick<StudyPart, "shape" | "axis" | "hollow" | "cutouts" | "radius" | "windows" |
  "finish" | "display" | "displayResolution" | "glow" | "opens" | "keypad" | "path" | "thickness">;

function part(
  id: string, kind: StudyPart["kind"], name: string, nameJa: string,
  size: Point, position: Point, explode: Point, color: string,
  lesson: string, lessonJa: string, detail: Detail = {},
): StudyPart {
  return { id, kind, name, nameJa, size, position, explode, color, lesson, lessonJa, ...detail };
}

function dimensions(url: string, w: number, h: number, t: number): Study["dimensions"] {
  return { w: { value: w, url }, h: { value: h, url }, t: { value: t, url } };
}

const busySpec = "https://busy.app/products/busy-bar";
const busySize = "https://www.cnx-software.com/2026/07/01/flipper-busy-bar-open-source-productivity-multitool-features-led-pixel-display-supports-matter-connectivity/?amp=1";
function busyEstimate(value: number) {
  return { value, url: busySize, approx: true, note: "Reported overall size. The manufacturer illustrates the controls without a dimensioned drawing." };
}

// A sample focus countdown in a 72 × 16 field. Coalesce neighboring lit
// pixels into runs so the illustration stays light on a phone.
function countdown(): NonNullable<StudyPart["windows"]> {
  const marks: NonNullable<StudyPart["windows"]> = [];
  const digits = [
    ["11111", "00001", "00001", "11111", "10000", "10000", "11111"],
    ["11111", "10000", "10000", "11111", "00001", "00001", "11111"],
    ["11111", "10001", "10001", "10001", "10001", "10001", "11111"],
  ];
  [0, 1, 2, 2].forEach((glyph, column) => {
    digits[glyph].forEach((row, y) => {
      for (const match of row.matchAll(/1+/g)) {
        const x = [-27, -2, 32, 57][column] + (match.index + match[0].length / 2 - 2.5) * 4.4;
        marks.push({ size: [match[0].length * 4.4 - 0.8, 3.6], offset: [x, (3 - y) * 4.4], color: "#fff3e4" });
      }
    });
  });
  for (const y of [-5.5, 5.5]) marks.push({ size: [4, 4], offset: [15, y], color: "#ff794b" });
  [10, 18, 26, 30, 26, 18, 10].forEach((height, i) =>
    marks.push({ size: [3.5, height], offset: [-59 + (i - 3) * 4.4, 0], color: i < 4 ? "#ff443e" : "#ff7251" }));
  return marks;
}

const busy: Study = {
  deviceId: "busy-bar", name: "BUSY Bar", shape: "box", orientation: "upright", cornerRadius: 8,
  dimensions: { w: busyEstimate(168.6), h: busyEstimate(55.2), t: busyEstimate(40.8) },
  sources: [busySpec, "https://busy.app/", "https://blog.busy.app/new-design-busy-bar/", "https://blogdice.com/articles/marius/flipper-busy-bar/"],
  parts: [
    part("case", "shell-back", "Two-sided housing", "両面表示の筐体",
      [168.6, 44, 37.8], [0, -3, -1.5], [0, 0, -53], C.caseWhite,
      "The broad display faces the room. The smaller display faces the person at the desk.",
      "大きな画面は周囲の人に、小さな画面はデスクにいる本人に向けます。",
      { radius: 8, hollow: { wall: 2, floor: "back" }, cutouts: [{ shape: "rect", size: [40, 23], radius: 2, offset: [0, 0] }] }),
    part("matrix", "led", "72 × 16 RGB matrix", "72 × 16 の RGB 表示板",
      [168, 43.6, 3], [0, -3, 18.9], [0, 0, 53], "#101116",
      "The 6.35-inch front panel refreshes at 60 Hz. This sample countdown uses just a few colors to stay readable at a distance.",
      "前面の6.35インチの表示板は毎秒60回更新されます。作例では遠くからでも残り時間が読めるように色数を絞りました。",
      { radius: 7.7, finish: "matte-plastic", windows: countdown() }),
    part("rear-oled", "screen", "Rear OLED", "背面の有機EL画面",
      [39.8, 22.8, 3], [0, -3, -18.9], [0, 0, -87], C.glass,
      "The 1.54-inch OLED mirrors the public status in 16 shades of gray at 160 × 80 pixels.",
      "背面の1.54インチ有機EL画面は、正面に出ている状態を160 × 80画素、16階調で表示します。", { radius: 2 }),
    part("start", "button", "Start and pause bar", "開始・一時停止キー",
      [79, 8.6, 28], [0, 23.3, 0], [0, 29, 7], "#f8f6ee",
      "A Kailh Choc V2 switch under the broad key lets you change your status even while offline.",
      "幅の広いキーの下にKailh Choc V2スイッチがあります。ネット接続がなくても表示を切り替えられます。",
      { radius: 2.5, windows: [{ size: [73, 1], offset: [0, -2.3], color: "#f87938" }] }),
    part("selector", "button", "Five-position selector", "5段階のモード切替つまみ",
      [9, 7.7, 23], [-56, 22.85, 0], [-30, 25, 3], "#ff8948",
      "This selector picks the mode. The wheel on the opposite end adjusts its settings.",
      "このつまみでモードを選び、反対側のホイールで設定値を変えます。", { radius: 3 }),
    part("wheel", "button", "Pressable timer wheel", "押し込み式タイマーホイール",
      [26, 6.7, 26], [65, 22.35, 0], [24, 30, 0], C.caseLight,
      "Turn the wheel to set a timer or browse the menu. Press it to confirm.",
      "回すとタイマーの時間やメニュー項目が変わり、押すと確定します。", { shape: "cylinder", axis: "y" }),
    part("back", "button", "Back button", "戻るボタン",
      [7, 3.5, 7], [45.5, 20.75, 3], [6, 40, 15], "#fc6c27",
      "This small button takes you back one level in a menu or lets you quit an app.",
      "この小さなボタンで一つ前のメニューに戻ったり、アプリを終了したりできます。", { shape: "cylinder", axis: "y" }),
    part("mount", "stand", "Monitor mount", "モニター用マウント",
      [84, 2.6, 32], [0, -26.3, -2], [0, -24, -8], "#c8c8c6",
      "The monitor mount puts the signal above the display where colleagues can see it.",
      "モニターの上に取り付けると、周囲の人からも表示が見えやすくなります。", { radius: 1 }),
    part("logic", "pcb", "Controller board", "制御基板",
      [152, 36, 1.8], [0, -3, 6], [0, 0, 12], C.pcbDark,
      "The board links the two displays and physical controls. An additional 8 GB of eMMC provides local storage.",
      "2つの画面と操作部をつなぐ基板です。8 GBのeMMCも搭載しています。"),
    part("stm32", "chip", "STM32U5 processor", "STM32U5 メインプロセッサー",
      [17, 17, 2], [-30, -3, 7.9], [-22, 0, 28], C.chip,
      "The 160 MHz Cortex-M33 is the main processor. A second chip handles the wireless links.",
      "160 MHzのCortex-M33が本体を制御します。無線通信は別のチップが担当します。"),
    part("radio", "chip", "SiWG917 wireless processor", "SiWG917 無線プロセッサー",
      [17, 17, 2], [30, -3, 7.9], [22, 0, 28], C.shield,
      "The SiWG917 supports Wi-Fi 6 on 2.4 GHz and Bluetooth Low Energy 5.4.",
      "SiWG917は2.4 GHz帯のWi-Fi 6とBluetooth Low Energy 5.4に対応します。"),
    part("cell", "battery", "18650 cell", "18650型リチウムイオン電池",
      [65, 18, 18], [-35, -3, -6], [-34, -9, -22], "#40827e",
      "This cylindrical cell stores 3,250 mAh, so the bar can show a status away from a USB supply.",
      "容量3,250 mAhの円筒形電池を使い、USB電源がない場所でも状態を表示できます。", { shape: "cylinder", axis: "x" }),
    part("usb-c", "port", "USB-C network and power", "給電・通信用USB-C端子",
      [8, 4, 9], [-80.3, -6, -5], [-36, 0, -8], C.connector,
      "The same connection can charge the bar and provide a virtual LAN for its HTTP API.",
      "充電に使う端子から仮想LAN経由でHTTP APIにもアクセスできます。", { opens: "x" }),
  ],
};

const paperSpec = "https://docs.m5stack.com/en/core/PaperS3";
const paperDrawing = "https://m5stack-doc.oss-cn-shenzhen.aliyuncs.com/517/C139.pdf";
const paper: Study = {
  deviceId: "m5stack-papers3-c139", name: "M5Stack PaperS3 C139", shape: "box", orientation: "upright", cornerRadius: 3,
  dimensions: {
    w: { value: 67.7, url: paperDrawing, note: "67 mm housing plus the 0.7 mm button projection." },
    h: { value: 127.5, url: paperDrawing, note: "The housing measures 121.5 mm. The hanging loop adds 6 mm." },
    t: { value: 7.7, url: paperSpec },
  },
  sources: [paperSpec, "https://shop.m5stack.com/products/m5papers3-esp32s3-development-kit"],
  parts: [
    part("case", "shell-back", "Reader housing", "リーダー本体のケース",
      [67, 121.5, 6.2], [-0.35, 3, -0.75], [0, 0, -34], C.caseWhite,
      "The case measures 121.5 mm along its long edge. The loop extends beyond this outline.",
      "ケースの長辺は121.5 mmです。下端にはさらにストラップ用のループが付いています。",
      { radius: 3, hollow: { wall: 0.85, floor: "back" } }),
    part("rim", "shell-front", "White display frame", "白い画面枠",
      [67, 121.5, 1.5], [-0.35, 3, 3.1], [0, 0, 42], "#f6f4ed",
      "The wider margin below the screen leaves space to hold the reader without touching the active area.",
      "画面の下に広い余白があり、表示部分に指をかけずに持てます。",
      { radius: 3, cutouts: [{ shape: "rect", size: [59, 104.7], offset: [0, 4], radius: 0.6 }] }),
    part("paper", "screen", "4.7-inch e-paper panel", "4.7インチ電子ペーパー",
      [58.7, 104.4, 1.45], [-0.35, 7, 2.875], [0, 0, 27], C.epaper,
      "The ET047TC1 panel has 16 gray levels. In this portrait view its image is 540 pixels across and 960 tall.",
      "ET047TC1は16階調のパネルです。縦向きでは横540画素、縦960画素で表示します。",
      { display: "epaper-bw", displayResolution: [540, 960], finish: "epaper", radius: 0.5 }),
    part("loop", "stand", "Hanging loop", "ストラップ用ループ",
      [30, 6, 4], [-0.35, -60.75, 0], [0, -18, 0], C.caseLight,
      "The loop projects 6 mm below the housing. A fitted holder needs clearance for it.",
      "ループは本体の下に6 mm突き出しています。専用ホルダーにはこの分の余裕が必要です。",
      { radius: 2.7, cutouts: [{ shape: "rect", size: [24, 2.4], radius: 1.1 }] }),
    part("logic", "pcb", "Main board", "メイン基板",
      [60, 43, 0.9], [-0.35, -31, -1.1], [0, -9, -12], C.pcbGreen,
      "This board links the reader, its touch controller and a passive buzzer for short audible cues.",
      "表示部とタッチ制御チップをつなぐ基板です。短い通知音を鳴らせるパッシブブザーもあります。"),
    part("processor", "chip", "ESP32-S3R8 processor", "ESP32-S3R8 プロセッサー",
      [13, 13, 1.2], [-7, -25, -0.05], [-7, -2, 10], C.chip,
      "The processor has 8 MB of PSRAM for working data. The board adds 16 MB of flash for persistent storage.",
      "作業領域には8 MBのPSRAMを、電源を切っても残すデータには16 MBのフラッシュメモリを使えます。"),
    part("touch", "chip", "GT911 touch controller", "GT911 タッチ制御チップ",
      [8, 8, 1.2], [16, -23, -0.05], [22, 2, 10], C.chip,
      "The GT911 tracks two touch points. Gestures can use both contact positions.",
      "GT911は2点を同時に検出します。2本の指の位置を使ったジェスチャーにも対応します。"),
    part("imu", "sensor", "BMI270 motion sensor", "BMI270 モーションセンサー",
      [6, 6, 1.2], [3, -40, -0.05], [13, -20, 10], C.sensor,
      "The gyroscope senses rotation, giving a reader app another input besides touch.",
      "ジャイロセンサーが回転を検出します。タッチ操作に加えて本体の動きも入力に使えます。"),
    part("clock", "chip", "BM8563 real-time clock", "BM8563 リアルタイムクロック",
      [6, 6, 1.2], [-12, -42, -0.05], [-15, -21, 10], C.chip,
      "The clock supports timed wake-ups. A dashboard can sleep between scheduled updates.",
      "時計を使って指定時刻に復帰できます。定期更新する表示器なら、次の更新までスリープできます。"),
    part("battery", "battery", "1,800 mAh battery", "1,800 mAhの内蔵電池",
      [54, 61, 4], [-0.35, 26, -0.65], [0, 9, -15], C.battery,
      "The built-in 3.7 V cell powers the reader when it is away from a cable.",
      "内蔵の3.7 V電池により、ケーブルを外した状態でも使用できます。"),
    part("power", "button", "Side button", "側面の電源ボタン",
      [0.7, 7, 3], [33.5, -36, 0], [22, 0, 0], C.rubber,
      "A single physical button handles both power and reset. It adds 0.7 mm to the overall width.",
      "電源とリセットを兼ねるボタンです。ケース側面から0.7 mm出ています。", { radius: 0.3 }),
    part("card", "port", "microSD slot", "microSDカードスロット",
      [13, 13, 1.7], [-27.35, -38, 0.25], [-24, 0, 0], C.connector,
      "The card slot adds removable storage for files such as page images.",
      "ページ画像などを取り外し可能なカードに保存できます。", { opens: "x" }),
    part("usb", "port", "USB-C port", "USB-C端子",
      [9, 4.8, 3.4], [-22.35, -55.35, -0.15], [-10, -21, 0], C.connector,
      "The USB connection supports serial communication and mass storage as well as power.",
      "USB端子は給電のほか、シリアル通信やマスストレージにも対応します。", { opens: "y" }),
  ],
};

const trmnlSpec = "https://trmnl.com/products/og/spec-sheet";
const trmnl: Study = {
  deviceId: "trmnl-og", name: "TRMNL OG", shape: "box", orientation: "upright", cornerRadius: 4,
  dimensions: dimensions(trmnlSpec, 171, 116, 10),
  sources: [trmnlSpec, "https://shop.trmnl.com/collections/devices/products/trmnl"],
  parts: [
    part("frame", "shell-front", "Sage ABS frame", "セージ色のABS樹脂フレーム",
      [171, 116, 3], [0, 0, 3.5], [0, 0, 50], "#aab6a9",
      "The OG uses a landscape frame. In the sage finish the case is ABS plastic.",
      "OGは横長のフレームを採用しています。セージ色のケースの素材はABS樹脂です。",
      { radius: 4, cutouts: [{ shape: "rect", size: [162.5, 97.7], offset: [0, 3], radius: 1.4 }] }),
    part("epd", "screen", "7.5-inch e-paper display", "7.5インチ電子ペーパー",
      [162.2, 97.4, 2.7], [0, 3, 3.35], [0, 0, 27], C.epaper,
      "This 800 × 480 panel draws four gray levels. Each refresh takes about two seconds, a good fit for schedules and weather reports.",
      "800 × 480画素、4階調のパネルです。更新には約2秒かかるため、予定表や天気予報の表示に向いています。",
      { radius: 1.3, finish: "epaper", display: "epaper-bw", displayResolution: [800, 480] }),
    part("panel-back", "shell-back", "Display back", "画面の背板",
      [170, 115, 1.5], [0, 0, 1.25], [0, 0, 7], "#99a99a",
      "The broad back supports the panel. The smaller enclosure in the middle houses the electronics.",
      "広い背板がパネルを支え、中央の小さなケースが電子部品を収めます。", { radius: 3.7 }),
    part("housing", "shell-back", "Rear housing and hook recess", "背面ケースと壁掛け用のくぼみ",
      [70, 100, 5.5], [0, -1, -2.25], [0, 0, -57], "#aab6a9",
      "The recessed hanging point lets the display sit on a wall as well as on its desk stand.",
      "背面のくぼみをフックに掛ければ、卓上のほか壁面にも設置できます。",
      { radius: 6, hollow: { wall: 0.7, floor: "back" }, cutouts: [
        { shape: "rect", size: [12, 9], offset: [0, 39], radius: 3 },
        { shape: "circle", size: [4.5, 4.5], offset: [21, -35] },
        { shape: "circle", size: [2.8, 2.8], offset: [12, -35] },
      ] }),
    part("stand", "stand", "Folded desk stand", "折りたたんだ卓上スタンド",
      [86, 80, 2.6], [0, -17, -2.9], [0, -33, -84], C.aluminum,
      "The included stand supports the wide panel on a desk. It is shown folded against the back here.",
      "付属のスタンドで横長の画面を机に立てられます。ここでは背面に沿わせた状態を示しています。",
      { shape: "tube", thickness: 1.25, path: [[-36, 38, 0], [-40, 35, 0], [-40, 31, 0], [-40, -30, 0], [-40, -34, 0], [-37, -38, 0], [-33, -38, 0], [33, -38, 0], [37, -38, 0], [40, -34, 0], [40, -30, 0], [40, 31, 0], [40, 35, 0], [36, 38, 0]] }),
    part("board", "pcb", "Display controller board", "表示制御基板",
      [57, 22, 0.9], [-2, -24, -0.2], [0, -13, -14], C.pcbGreen,
      "The OG has 400 KB of RAM and 4 MB of flash. A compact grayscale image leaves more room for other tasks.",
      "OGのメモリはRAMが400 KB、フラッシュが4 MBです。画像の階調数を抑えるとほかの処理に使える領域が増えます。"),
    part("radio", "chip", "ESP32-C3", "ESP32-C3 無線マイコン",
      [15, 14, 1.6], [-12, -24, -1.45], [-20, -14, -35], C.shield,
      "The ESP32-C3 gets fresh dashboard content over 2.4 GHz Wi-Fi.",
      "ESP32-C3が2.4 GHz帯のWi-Fiを使ってダッシュボードの新しい表示内容を取得します。"),
    part("cell", "battery", "Standard battery", "標準容量の電池",
      [56, 38, 4], [0, 9, -1.8], [0, 21, -22], C.battery,
      "This study represents the 1,800 mAh configuration. TRMNL also offers a 2,500 mAh option.",
      "このモデルでは1,800 mAh版を示しています。2,500 mAh版も選べます。"),
    part("reset", "button", "Reset button", "リセットボタン",
      [4, 4, 3], [21, -36, -3.5], [23, 0, -73], C.rubber,
      "The OG has one reset button. The panel has no touch sensor.",
      "OGにはリセットボタンが1個あります。画面はタッチ入力に対応していません。", { shape: "cylinder" }),
    part("charge-led", "led", "Charging indicator", "充電表示ランプ",
      [2.4, 2.4, 3], [12, -36, -3.5], [5, -15, -73], "#efa451",
      "This indicator reports charging status only. It cannot tell you when the dashboard last refreshed.",
      "ランプが示すのは充電状態だけです。ダッシュボードの更新時刻は分かりません。", { shape: "cylinder" }),
    part("usb", "port", "USB-C charging port", "充電用USB-C端子",
      [9, 7, 3.5], [1, -47.5, -2.1], [0, -27, -32], C.connector,
      "The rechargeable lithium-ion cell gets power through this USB-C port.",
      "このUSB-C端子から内蔵リチウムイオン電池を充電します。", { opens: "y" }),
  ],
};

const watchySpec = "https://watchy.sqfmi.com/docs/hardware/";
const watchy: Study = {
  deviceId: "sqfmi-watchy", name: "SQFMI Watchy Kit · v3.0", shape: "board", orientation: "upright", cornerRadius: 3,
  dimensions: dimensions(watchySpec, 35.5, 46, 9.5),
  sources: [watchySpec, "https://watchy.sqfmi.com/", "https://watchy.sqfmi.com/docs/getting-started/", "https://shop.sqfmi.com/products/watchy-kit"],
  parts: [
    part("pcb", "pcb", "Watchy v3 board", "Watchy v3の基板",
      [32, 46, 1.1], [0, 0, -0.15], [0, 0, -6], C.pcbBlack,
      "This is the v3 watch head without a strap or accessory case. Slots at each end take the band.",
      "バンドと外装ケースを除いたv3の本体です。上下のスリットにバンドを通します。",
      { radius: 3, cutouts: [-20.2, 20.2].map(y => ({ shape: "rect", size: [23.5, 2.6], offset: [0, y], radius: 1.2 })) }),
    part("bezel", "shell-front", "Display surround", "表示部の縁取り",
      [32, 35, 2.4], [0, 0, 3.55], [0, 0, 22], "#292930",
      "The square image sits slightly above the center of the watch face, leaving room for the panel connection below.",
      "表示領域は正方形です。下側にはパネルの接続部を収める余白があります。",
      { radius: 2.4, cutouts: [{ shape: "rect", size: [27.9, 27.9], offset: [0, 1.5], radius: 1 }] }),
    part("panel", "screen", "1.54-inch e-paper panel", "1.54インチ電子ペーパー",
      [27.6, 27.6, 2.2], [0, 1.5, 3.45], [0, 0, 14], C.epaper,
      "Watchy v3 uses a GDEY0154D67 panel. Its 200 × 200 grid gives the watch face the same resolution in both directions.",
      "v3はGDEY0154D67パネルを採用しています。縦横ともに200画素の正方形の文字盤を描けます。",
      { display: "epaper-bw", displayResolution: [200, 200], finish: "epaper", radius: 0.8 }),
    part("main", "chip", "ESP32-S3FN8", "ESP32-S3FN8 マイコン",
      [7.5, 7.5, 1.3], [-7, 5, 1.05], [-10, 3, 7], C.chip,
      "The v3 board uses an ESP32-S3FN8 with native USB. Earlier Watchy boards used an ESP32-PICO-D4.",
      "v3のESP32-S3FN8はUSB機能を内蔵しています。旧版のマイコンはESP32-PICO-D4です。"),
    part("crystal", "chip", "32 kHz crystal", "32 kHz水晶振動子",
      [4.6, 2.2, 1.2], [6, 8, 1], [7, 8, 6], C.aluminum,
      "The external crystal gives the v3 clock its timing reference. Older revisions used separate real-time clock chips.",
      "v3では外付けの水晶振動子を時計の基準に使います。旧版は独立した時計用チップを搭載していました。"),
    part("accelerometer", "sensor", "BMA423 accelerometer", "BMA423 加速度センサー",
      [3, 3, 1.3], [6, -6, 1.05], [10, -6, 6], C.sensor,
      "Three axes of acceleration give the watch a way to sense the movement of your wrist.",
      "3軸の加速度を測定し、腕の動きを捉えます。"),
    part("battery", "battery", "200 mAh LiPo cell", "200 mAhのリチウムポリマー電池",
      [20, 30, 4], [-5, 0, -2.75], [-4, 0, -16], C.battery,
      "A flat 3.7 V cell supplies power between charges. Its broad face fits behind the watch board.",
      "平たい3.7 Vの電池が腕時計の基板の裏側に収まります。"),
    part("motor", "motor", "Vibration motor", "振動モーター",
      [9.5, 9.5, 2.2], [10.3, 2, -1.8], [11, 1, -15], C.aluminum,
      "A brief vibration can signal an alert without making the wearer look at the screen.",
      "画面を見ていなくても短い振動で通知に気付けます。", { shape: "cylinder" }),
    part("back", "button", "Back key", "戻るボタン",
      [1.75, 7, 3.6], [-16.875, 9, 0], [-13, 4, 1], C.rubber,
      "The upper left button takes you back from a menu.", "左上のボタンで一つ前の画面に戻ります。", { radius: 0.7 }),
    part("menu", "button", "Menu key", "メニューボタン",
      [1.75, 7, 3.6], [-16.875, -9, 0], [-13, -4, 1], C.rubber,
      "The lower left button opens the watch menu.", "左下のボタンでメニューを開きます。", { radius: 0.7 }),
    part("up", "button", "Up key", "上ボタン",
      [1.75, 7, 3.6], [16.875, 9, 0], [13, 4, 1], C.rubber,
      "The upper right key moves up through the menu.", "右上のボタンでメニューを上に移動します。", { radius: 0.7 }),
    part("down", "button", "Down key", "下ボタン",
      [1.75, 7, 3.6], [16.875, -9, 0], [13, -4, 1], C.rubber,
      "The lower right key moves down through the menu.", "右下のボタンでメニューを下に移動します。", { radius: 0.7 }),
    part("usb", "port", "USB connection", "USB接続端子",
      [6.8, 5, 2.7], [11.75, -14.5, -2.2], [11, -11, -9], C.connector,
      "USB charges the watch and lets v3 act as a keyboard or MIDI device with suitable software.",
      "充電に使うUSB端子です。v3ではソフトウェア次第でキーボードやMIDI機器としても使えます。", { opens: "y" }),
  ],
};

const deckSpec = "https://www.elgato.com/us/en/p/stream-deck-module-15-keys";
const columns = [-40, -20, 0, 20, 40];
const mountingHoles: StudyPart["cutouts"] = [-48, 48].flatMap(x =>
  [-30, 30].map(y => ({ shape: "circle" as const, size: [2.6, 2.6] as [number, number], offset: [x, y] as [number, number] })));

// The three illustration layers group the graphics by row. Each narrow
// bridge is a modeling convenience, not a claim about LCD construction.
function keyArt(id: string, name: string, nameJa: string, y: number, color: string, lesson: string, lessonJa: string) {
  const windows: NonNullable<StudyPart["windows"]> = [];
  columns.forEach((x, i) => {
    const bars = [[3, 7, 5], [7, 5, 3], [5, 3, 7], [4, 7, 4], [3, 5, 7]][i];
    bars.forEach((h, j) =>
      windows.push({ size: [1.6, h], offset: [x + 2.8 * (j - 1), 0], color: j === 1 ? "#f5faff" : color }));
  });
  return part(id, "glass", name, nameJa, [92, 12, 0.3], [0, y, 9.85], [0, y * 0.6, 43], "#101b27", lesson, lessonJa,
    { radius: 1.2, finish: "matte-plastic", windows,
      cutouts: [-30, -10, 10, 30].map(x => ({ shape: "rect", size: [8, 11.8], offset: [x, 0], radius: 1 })) });
}

const deck: Study = {
  deviceId: "elgato-stream-deck-module-15-classic", name: "Elgato Stream Deck Module · 15 Classic Keys",
  shape: "board", orientation: "flat", cornerRadius: 2.5,
  dimensions: dimensions(deckSpec, 107, 70, 20),
  sources: [deckSpec, "https://help.elgato.com/hc/en-us/articles/35727078024081-Stream-Deck-Module-General-Info"],
  parts: [
    part("board", "pcb", "Exposed circuit board", "背面の露出した基板",
      [104, 67, 1.5], [0, 0, -5], [0, 0, -24], "#007b59",
      "The 15-key module ships bare. A custom enclosure needs room for this board and its rear components.",
      "15キー版のモジュールには外装ケースが付属しません。専用ケースを設計するときは基板と背面部品のスペースが必要です。",
      { radius: 2, cutouts: mountingHoles }),
    part("controller", "chip", "ARM controller", "ARMマイコン",
      [12, 12, 1.8], [-7, 4, -6.65], [-14, 6, -43], C.chip,
      "The ARM controller connects key events to the host. Elgato documents both its plugin SDK and direct HID control.",
      "ARMマイコンがキー操作をホストに伝えます。Elgatoはプラグイン用SDKとHIDによる直接制御の両方を公開しています。"),
    part("usb-c", "port", "USB-C host connection", "パソコン接続用USB-C端子",
      [9.2, 4, 4.25], [36, 21, -7.875], [17, 8, -43], C.connector,
      "The connector carries USB 2.0. The 15-key module is sold without the cable.",
      "この端子はUSB 2.0に対応します。15キー版にはケーブルが付属しません。", { opens: "z", radius: 1.7 }),
    part("carrier", "stand", "Mounting frame", "組み込み用フレーム",
      [107, 70, 3], [0, 0, -2.75], [0, 0, -8], C.aluminum,
      "The frame measures 107 × 70 mm overall. Elgato supplies CAD files for precise mounting dimensions.",
      "外形は107 × 70 mmです。正確な取り付け位置はElgatoが配布しているCADデータで確認できます。",
      { radius: 2.5, finish: "metal", cutouts: [...mountingHoles, { shape: "rect", size: [96, 55], radius: 1.8 }] }),
    part("keypad", "button", "15 Classic keys", "クラシックキー15個",
      [106, 69, 2], [0, 0, -0.25], [0, 0, 8], C.caseBlack,
      "Five columns and three rows give each action a physical location. This is the Classic key variant.",
      "横5列、縦3段のキーに操作を割り当てます。このモデルはクラシックキー版です。",
      { radius: 2.5, keypad: { rows: 3, columns: 5, pitch: [20, 20], keySize: [15.3, 15.3, 8.95] } }),
    part("faceplate", "shell-front", "Key guide plate", "キーガイドプレート",
      [107, 70, 4.1], [0, 0, 2.8], [0, 0, 23], "#292b30",
      "Fifteen openings leave the key tops raised above the faceplate so you can feel the edges.",
      "プレートに15個の開口部があり、指先で各キーの境目を確認できます。",
      { radius: 2.5, cutouts: [-20, 0, 20].flatMap(y => columns.map(x =>
        ({ shape: "rect" as const, size: [16.2, 16.2] as [number, number], offset: [x, y] as [number, number], radius: 2 }))) }),
    keyArt("top-row", "Top row · LCD icons", "上段の液晶アイコン", 20, "#60befd",
      "Each key shows a 72 × 72 pixel image. These blue symbols are sample graphics.",
      "各キーに72 × 72画素の画像を表示できます。青い記号は表示例です。"),
    keyArt("middle-row", "Middle row · action feedback", "中段の動作表示", 0, "#ce91ff",
      "An action can update its icon to show a state change, such as a muted microphone.",
      "マイクをミュートしたときなど、状態に合わせてアクションのアイコンを変えられます。"),
    keyArt("bottom-row", "Bottom row · profile example", "下段のプロファイル例", -20, "#4ae4af",
      "Profiles let one set of physical keys show different shortcuts as you switch apps.",
      "プロファイルを使うと、アプリを切り替えるたびに同じキーに別のショートカットを表示できます。"),
  ],
};

const tabSpec = "https://docs.m5stack.com/en/core/Tab5";
const tab: Study = {
  deviceId: "m5stack-tab5-k145", name: "M5Stack Tab5 Kit K145", shape: "box", orientation: "upright", cornerRadius: 4.5,
  dimensions: dimensions(tabSpec, 80, 128, 26.7),
  sources: [tabSpec, "https://shop.m5stack.com/products/m5stack-tab5-iot-development-kit-esp32-p4",
    "https://m5stack-doc.oss-cn-shenzhen.aliyuncs.com/1132/C145_Model_Size_page_01.png"],
  parts: [
    part("housing", "shell-back", "Tablet housing", "タブレットのケース",
      [80, 128, 10.4], [0, 0, 6.55], [0, 0, -44], C.caseWhite,
      "The tablet by itself is 12 mm thick including the front face. The K145 kit adds the removable battery on the back.",
      "前面を含めたタブレット単体の厚さは12 mmです。K145キットには背面に取り付ける電池も付属します。",
      { radius: 4.5, hollow: { wall: 1.3, floor: "back" } }),
    part("battery", "battery", "NP-F550 removable pack", "着脱式NP-F550バッテリー",
      [70, 43, 14.7], [0, 34, -6], [0, 17, -75], C.caseBlack,
      "The 7.4 V, 2,000 mAh pack stores 14.8 Wh. With the battery in place the kit is 26.7 mm thick.",
      "7.4 V、2,000 mAhのバッテリーの電力量は14.8 Whです。装着時の厚さは26.7 mmになります。",
      { radius: 2.7, finish: "matte-plastic" }),
    part("bezel", "shell-front", "Black front bezel", "黒い前面ベゼル",
      [79.8, 127.8, 1.6], [0, 0, 12.55], [0, 0, 53], "#101114",
      "The camera looks through the upper border, outside the active area of the touch panel.",
      "カメラの開口部はタッチパネルの表示領域より上にあります。",
      { radius: 4.4, cutouts: [{ shape: "rect", size: [62.6, 111.1], offset: [0, -2.6], radius: 0.7 },
        { shape: "circle", size: [5.7, 5.7], offset: [0, 59] }] }),
    part("display", "screen", "5-inch IPS touchscreen", "5インチIPSタッチパネル",
      [62.3, 110.7, 2.6], [0, -2.6, 11.9], [0, 0, 30], C.glass,
      "This portrait layout uses 720 × 1,280 pixels. The panel combines display and touch control in one driver.",
      "縦向きでは横720画素、縦1,280画素です。1つのドライバーICで表示とタッチ入力を制御します。",
      { radius: 0.5, display: "status", displayResolution: [720, 1280] }),
    part("camera", "camera", "SC2356 camera", "SC2356 カメラ",
      [5.4, 5.4, 5.2], [0, 59, 10.6], [0, 22, 27], "#323c4b",
      "The front camera sends 1,600 × 1,200 pixel frames over MIPI CSI. Its image has a different aspect ratio from the screen.",
      "前面カメラはMIPI CSI経由で1,600 × 1,200画素の映像を送ります。画面とは縦横比が異なります。", { shape: "cylinder" }),
    part("board", "pcb", "Tab5 system board", "Tab5 メイン基板",
      [72, 106, 1.5], [0, 1, 4.15], [0, 0, -16], C.pcbDark,
      "This board pairs an application processor with a separate radio. A BMI270 provides six axes of motion data.",
      "メインプロセッサーと無線モジュールを搭載した基板です。BMI270から6軸のモーションデータを取得できます。"),
    part("processor", "chip", "ESP32-P4NRW32", "ESP32-P4NRW32 メインプロセッサー",
      [16, 16, 2.5], [-11, 9, 6.15], [-13, 9, 10], C.chip,
      "Two 360 MHz RISC-V cores handle applications. The Tab5 provides 32 MB of PSRAM and 16 MB of flash.",
      "360 MHzのRISC-Vコア2個がアプリを実行します。PSRAMは32 MB、フラッシュは16 MBです。"),
    part("radio", "chip", "ESP32-C6-MINI-1U", "ESP32-C6-MINI-1U 無線モジュール",
      [16, 17, 2.5], [17, 31, 6.15], [20, 10, 10], C.shield,
      "The C6 module adds 2.4 GHz Wi-Fi 6, Thread and Zigbee to the tablet.",
      "C6モジュールが2.4 GHz帯のWi-Fi 6、Thread、Zigbeeの通信を担当します。"),
    part("mic", "mic", "Dual microphone front end", "デュアルマイクの音声入力部",
      [7, 16, 2.5], [-29, 28, 6.15], [-19, 13, 11], C.mic,
      "The ES7210 front end works with two microphones for acoustic echo cancellation.",
      "ES7210と2個のマイクで音声を取り込み、音響エコーを抑えます。",
      { windows: [-4, 4].map(y => ({ size: [3, 3], offset: [0, y], color: C.header })) }),
    part("speaker", "speaker", "1 W speaker", "1 Wスピーカー",
      [19, 19, 4.5], [16, -24, 7.15], [18, -12, 10], C.speaker,
      "An NS4150B amplifier drives the 8-ohm speaker. The tablet also has a separate headphone jack.",
      "NS4150Bアンプで8 Ωのスピーカーを駆動します。ヘッドホン用の端子もあります。", { shape: "cylinder" }),
    part("host", "port", "USB-A host", "USB-Aホスト端子",
      [15, 10, 6.5], [-25, -59, 6.25], [-18, -22, 0], C.connector,
      "The tablet is the USB host on this port, so an input device such as a keyboard can be a peripheral.",
      "この端子ではタブレットがUSBホストになります。キーボードなどを周辺機器として接続できます。", { opens: "y" }),
    part("usb-c", "port", "USB-C device port", "USB-Cデバイス端子",
      [9, 8, 3.4], [-5, -60, 6.25], [-5, -27, 0], C.connector,
      "This USB 2.0 connection lets the Tab5 act as a device and also accepts charging power.",
      "このUSB 2.0端子ではTab5がデバイスとして動作します。充電にも使えます。", { opens: "y" }),
    part("jack", "port", "3.5 mm headphone jack", "3.5 mmヘッドホン端子",
      [6, 9, 6], [10, -59.5, 6.25], [9, -26, 0], C.caseBlack,
      "The analog output lets you listen through headphones instead of the built-in speaker.",
      "アナログ音声をヘッドホンで聴くための端子です。", { shape: "cylinder", axis: "y", opens: "y" }),
    part("expansion", "port", "HY2.0-4P expansion port", "HY2.0-4P拡張端子",
      [12, 8, 5.5], [26, -60, 6.25], [20, -21, 0], "#d74138",
      "The red four-pin connector is one of several expansion options. The tablet also exposes an M5-Bus interface.",
      "赤い4ピン端子は拡張端子の一つです。ほかにM5-Busインターフェースも備えています。", { opens: "y" }),
  ],
};

export const deskStudies: Study[] = [busy, paper, trmnl, watchy, deck, tab];
