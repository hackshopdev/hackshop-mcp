import { COLORS as C } from "../palette";
import type { Cutout, Vec3 } from "../types";
import type { Study, StudyPart } from "./study";

// Functional layers. The panel, its border and its flexible tail are kept
// separate so a user can inspect their different roles in the signal path.
type Label = [name: string, nameJa: string, lesson: string, lessonJa: string];
type Detail = Pick<StudyPart, "finish" | "shape" | "radius" | "opens" | "cutouts" | "windows" | "hollow" | "display" | "displayResolution">;

function part(
  id: string, kind: StudyPart["kind"], color: string, size: Vec3, position: Vec3, explode: Vec3,
  [name, nameJa, lesson, lessonJa]: Label, detail: Detail = {},
): StudyPart {
  return { id, kind, color, size, position, explode, name, nameJa, lesson, lessonJa, ...detail };
}

function aperture(w: number, h: number, x = 0, y = 0): Cutout {
  return { shape: "rect", size: [w, h], offset: [x, y], radius: 0.45 };
}

function holes(xs: number[], ys: number[], diameter: number): Cutout[] {
  return xs.flatMap(x => ys.map((y): Cutout => ({
    shape: "circle", size: [diameter, diameter], offset: [x, y],
  })));
}

function pads(count: number, y: number, pitch = 2.54, x = 0): NonNullable<StudyPart["windows"]> {
  return Array.from({ length: count }, (_, i) => ({
    size: [1.4, 1.4], offset: [x + (i - (count - 1) / 2) * pitch, y], color: "#d9ae59",
  }));
}

const flex = "#ce812f";
const paper = { finish: "epaper", display: "epaper-bw", radius: 0.4 } as const;
const metal = { finish: "metal", radius: 0.65 } as const;
const e1003Spec = "https://wiki.seeedstudio.com/getting_started_with_reterminal_e1003/";
const stickySpec = "https://www.seeedstudio.com/reTerminal-Sticky-p-6861.html";

const e1003: Study = {
  deviceId: "seeed-reterminal-e1003",
  name: "Seeed reTerminal E1003",
  shape: "box", orientation: "upright", cornerRadius: 3,
  dimensions: {
    w: { value: 224, url: e1003Spec }, h: { value: 187, url: e1003Spec }, t: { value: 18.6, url: e1003Spec },
  },
  sources: [e1003Spec, "https://www.seeedstudio.com/reTerminal-E1003-p-6731.html"],
  parts: [
    part("frame", "shell-front", C.caseWhite, [224, 185, 3.5], [0, -1, 7.55], [0, 4, 96], [
      "Picture frame", "前面フレーム",
      "The wide lower border surrounds a 4∶3 picture. This landscape view rotates the panel’s native 1404 × 1872 grid.",
      "画面の下には広い余白があります。縦長の1404 × 1872画素のパネルを横向きにすると、縦横比は横4対縦3になります。",
    ], { radius: 3, cutouts: [aperture(209.4, 157.2, 0, 7)] }),
    part("paper", "screen", C.epaper, [209, 156.75, 3.4], [0, 6, 7.5], [0, 0, 58], [
      "10.3″ touch e-paper", "10.3インチのタッチ式電子ペーパー",
      "The panel can show 16 shades. A weather chart can distinguish cloudy hours from sunny ones with several greys instead of color.",
      "16階調の濃淡を表示できます。天気のグラフでは、晴れと曇りの時間帯を灰色の濃さで描き分けられます。",
    ], { ...paper, displayResolution: [1872, 1404] }),
    part("backing", "shell-back", C.caseLight, [224, 185, 2.4], [0, -1, 4.6], [0, 0, 27], [
      "Display backing", "画面の裏面パネル",
      "The display spans nearly the full width. A narrower housing on the back gives the electronics more depth.",
      "表示部は本体の幅いっぱいに広がり、背面中央の厚みのある部分に電子部品が収まります。",
    ], { radius: 3 }),
    part("rear", "shell-back", C.caseWhite, [112, 178, 12.7], [0, -1, -2.95], [0, -5, -85], [
      "Stand attachment housing", "スタンド取付部",
      "The rear attachment points support Seeed’s stand. This view shows only the terminal.",
      "背面の取付穴に専用スタンドを固定できる構造です。図では端末本体だけを示しています。",
    ], { radius: 3, hollow: { wall: 1.2, floor: "back" }, cutouts: holes([-49, 49], [-81, 81], 3.5) }),
    part("logic", "pcb", C.pcbGreen, [104, 67, 1.5], [0, 47, -5.9], [-16, 24, -46], [
      "Dashboard controller board", "表示制御基板",
      "The board brings the display, storage and sensor signals together. The expansion header also exposes I²C and general-purpose inputs and outputs.",
      "表示部、記憶装置、センサーの信号が集まる基板です。拡張端子にはI²Cと汎用入出力もあります。",
    ], { radius: 2, windows: pads(8, 29, 2.54, -33) }),
    part("processor", "chip", C.shield, [23, 24, 3.8], [-23, 49, -3.25], [-39, 21, -11], [
      "ESP32-S3", "ESP32-S3制御モジュール",
      "The ESP32-S3 has 8 MB of PSRAM for temporary data. A complete 16-shade image takes about 1.25 MiB at four bits per pixel.",
      "一時データ用のPSRAMは8 MBです。1画素を4ビットで表すと、16階調の画面1枚は約1.25 MiBになります。",
    ], metal),
    part("environment", "sensor", C.sensor, [9, 9, 3], [7, 65, -3.65], [-2, 39, -8], [
      "Room sensor", "温湿度センサー",
      "Temperature and humidity readings can come from the terminal itself. An outdoor forecast still needs a separate data source.",
      "室内の温度と湿度は端末自身で測れます。屋外の予報には別の情報源が必要です。",
    ], { windows: [{ size: [3.5, 3.5], offset: [0, 0], color: C.camera }] }),
    part("storage", "port", C.connector, [15, 14, 2.6], [46, 60, -3.85], [47, 27, -16], [
      "microSD slot", "マイクロSDカードスロット",
      "A photo collection can live on a removable card. Seeed specifies FAT32 media up to 64 GB for this model.",
      "写真を取り外し可能なカードに保存できます。この機種の対応範囲はFAT32形式で最大64 GBです。",
    ], { opens: "x" }),
    part("buzzer", "speaker", C.speaker, [13, 13, 5], [20, 30, -2.65], [28, 7, -10], [
      "Alert buzzer", "通知ブザー",
      "A brief tone can call attention to a timer even when the page stays still.",
      "画面が変わらなくても、短い音でタイマーの終了を知らせることができます。",
    ], { shape: "cylinder" }),
    part("cell", "battery", C.battery, [76, 77, 7], [-9, -36, -3.1], [-19, -27, -37], [
      "3000 mAh battery", "3000 mAhの充電池",
      "The screen keeps its last image between updates. How often the terminal wakes to fetch a new page affects battery life.",
      "電子ペーパーは次の更新まで画像を保持します。新しいページを取得するために端末が起きる頻度で電池の持ちが変わります。",
    ], { radius: 3 }),
    part("usb", "port", C.connector, [8, 10, 3.6], [49, -41, -3.1], [40, -27, -19], [
      "USB-C socket", "USB-C端子",
      "This port serves two roles on the E1003. It charges the battery and carries data.",
      "E1003では同じ端子で内蔵電池の充電とデータ通信ができます。",
    ], { opens: "x" }),
    part("pages", "button", C.caseLight, [21, 2, 5], [8, 92.5, 3], [3, 27, 29], [
      "Page keys", "ページ送り・戻しボタン",
      "The two white keys move between pages. This gives the dashboard a second way to navigate alongside touch.",
      "白い2つのボタンで前後のページに移動できます。タッチ操作と使い分けられます。",
    ], { radius: 0.85, windows: [{ size: [0.65, 1.9], offset: [0, 0], color: C.rubber }] }),
    part("refresh", "button", C.greenButton, [10, 2, 5], [26, 92.5, 3], [21, 30, 19], [
      "Refresh key", "更新ボタン",
      "The green key requests a fresh image without waiting for the next scheduled update.",
      "緑のボタンを使えば、次の定時更新を待たずに画面を更新できます。",
    ], { radius: 0.9 }),
  ],
};

const sticky: Study = {
  deviceId: "seeed-reterminal-sticky",
  name: "Seeed reTerminal Sticky",
  shape: "box", orientation: "upright", cornerRadius: 5,
  dimensions: {
    w: { value: 106, url: stickySpec }, h: { value: 65.5, url: stickySpec }, t: { value: 7.3, url: stickySpec },
  },
  sources: [stickySpec, "https://github.com/Seeed-Projects/OSHW-reTerminal-Sticky/blob/main/README.md"],
  parts: [
    part("rim", "shell-front", C.caseWhite, [106, 64.3, 1.8], [0, -0.6, 2.75], [0, 2, 49], [
      "Note frame", "メモ端末の外枠",
      "The 106 mm body is wider than the active picture. The frame gives a hand room to hold the note without covering the text.",
      "幅106 mmの本体は表示領域より少し大きく、縁を持つと文字が指で隠れにくくなります。",
    ], { radius: 5, cutouts: [aperture(86.8, 52.1, 0, 0.8)] }),
    part("touch-paper", "screen", C.epaper, [86.4, 51.84, 1.75], [0, 0.2, 2.725], [0, 0, 29], [
      "3.97″ touch display", "3.97インチのタッチ画面",
      "The 800 × 480 panel supports four shades of grey. The GT911 controller reports touches independently of the slow ink refresh.",
      "800 × 480画素で4階調を表示します。GT911は電子ペーパーの書き換えとは別に指の位置を検出します。",
    ], { ...paper, displayResolution: [800, 480] }),
    part("back", "shell-back", C.caseLight, [106, 64.3, 5.5], [0, -0.6, -0.9], [0, 0, -49], [
      "Rear cover", "背面カバー",
      "The whole terminal is 7.3 mm deep. This layer diagram groups the electronics by function inside that outline.",
      "端末全体の厚さは7.3 mmです。図ではその範囲内で部品を機能ごとにまとめています。",
    ], { radius: 5, hollow: { wall: 0.65, floor: "back" } }),
    part("magnet", "stand", "#555c62", [31, 19, 0.7], [-20, -2, -2.65], [-20, -2, -31], [
      "Magnetic mount", "取付用磁石",
      "The built-in magnet holds a note on a magnetic surface such as a steel fridge door.",
      "内蔵磁石で、鋼製の冷蔵庫の扉など磁石の付く面にメモを掲示できます。",
    ], { radius: 5, finish: "metal" }),
    part("cell", "battery", C.battery, [48, 44, 3.4], [-22, -2, -0.6], [-16, -11, -9], [
      "750 mAh cell", "750 mAhの充電池",
      "A fuel gauge estimates the charge left in the battery. A note can stay visible while the processor sleeps.",
      "残量計が電池の残りを推定します。制御チップの休止中も画面のメモは残ります。",
    ], { radius: 2.8 }),
    part("board", "pcb", C.pcbDark, [47, 54, 0.85], [27, -1, -2.45], [15, -1, -27], [
      "Control board", "制御基板",
      "The card reader and display share one SPI bus. Software schedules their transfers so they can take turns.",
      "カードリーダーと画面は同じSPIバスを共有します。制御側が順番を決めてデータを送受信します。",
    ], { radius: 2 }),
    part("mcu", "chip", C.shield, [16, 17, 2.55], [17, 5, -0.75], [3, 7, 6], [
      "ESP32-S3", "ESP32-S3制御モジュール",
      "The processor can fetch a shared note over Wi-Fi. It has 8 MB of working PSRAM and 32 MB of flash storage.",
      "無線LANで共有メモを取得できます。作業用のPSRAMは8 MB、保存用のフラッシュメモリーは32 MBです。",
    ], metal),
    part("clock", "chip", C.chip, [6, 5, 1.8], [15, -15, -1.1], [3, -17, 4], [
      "PCF8563 clock", "PCF8563時計回路",
      "The real-time clock keeps track of the time between screen updates. The display can show a reminder only when it is due.",
      "リアルタイムクロックは画面更新の間も時刻を刻みます。予定時刻に合わせてメモの表示を切り替えられます。",
    ]),
    part("motion", "sensor", C.sensor, [5, 5, 1.6], [26, -15, -1.2], [14, -17, 5], [
      "LSM6DS3TR-C motion sensor", "LSM6DS3TR-C慣性センサー",
      "The accelerometer senses tilt relative to gravity. The gyroscope measures how quickly the device turns.",
      "加速度計は重力に対する傾きを、ジャイロは端末が回転する速さを捉えます。",
    ]),
    part("mic", "mic", C.mic, [3.8, 3.8, 2.3], [34, 20, -0.86], [17, 13, 8], [
      "Digital microphone", "デジタルマイク",
      "The factory voice-note feature uses one microphone. Online processing turns spoken words into a note.",
      "標準の音声メモ機能はマイクを1つ使います。オンラインで声を文字に変え、メモにします。",
    ], { shape: "cylinder", windows: [{ size: [1, 1], offset: [0, 0], color: C.camera }] }),
    part("sd", "port", C.connector, [14, 13, 1.8], [45, 7, -1.1], [21, 9, -8], [
      "microSD socket", "マイクロSDカード端子",
      "A removable card can hold local files for a reader. Its contents remain separate from the controller’s built-in storage.",
      "電子書籍などのファイルを取り外し可能なカードに保存できます。内蔵メモリーとは別の記憶領域です。",
    ], { opens: "x" }),
    part("charge", "port", C.connector, [7, 9, 3.1], [48.5, -15, -0.45], [22, -10, -6], [
      "USB-C charging port", "USB-C充電端子",
      "The USB-C input supplies the charging circuit. The battery keeps the note portable after the cable is gone.",
      "USB-C端子から充電回路に電力が届きます。ケーブルを外した後は内蔵電池で動作します。",
    ], { opens: "x" }),
    part("keys", "button", C.caseLight, [17, 1.2, 2.4], [-10, 32.15, 0], [-5, 11, 13], [
      "Up and down keys", "上下ボタン",
      "The two navigation keys offer physical controls alongside the touch surface.",
      "画面に触れずに操作できるよう、上下移動用のボタンが2つあります。",
    ], { radius: 0.5, windows: [{ size: [0.4, 1.1], offset: [0, 0], color: C.sensor }] }),
    part("voice-key", "button", C.greenButton, [7.5, 1.2, 2.4], [6, 32.15, 0], [6, 14, 9], [
      "Voice and power key", "音声・電源ボタン",
      "One physical control doubles as the power and confirmation key. It also starts a voice note when the device is online.",
      "電源と決定を兼ねるボタンです。オンライン時には音声メモの入力にも使います。",
    ], { radius: 0.5 }),
  ],
};

const inkySpec = "https://thepihut.com/products/inky-impression-7-3-7-colour-epaper-e-ink-hat";
const inky: Study = {
  deviceId: "pimoroni-inky-impression-7-3",
  name: "Pimoroni Inky Impression 7.3″ · PIM667",
  shape: "board", orientation: "upright", cornerRadius: 1,
  dimensions: {
    w: { value: 170.2, url: inkySpec, note: "Overall display width of the original seven-color PIM667." },
    h: { value: 111.2, url: inkySpec },
    t: { value: 12, url: inkySpec, approx: true, note: "Illustrative depth for the glass, circuit board and rear socket. Excludes the booster and Pi." },
  },
  sources: [inkySpec, "https://core-electronics.com.au/inky-impression-73-7-colour-epapere-ink-hat.html"],
  parts: [
    part("border", "shell-front", C.caseLight, [170.2, 111.2, 2.5], [0, 0, 4.75], [0, 2, 63], [
      "Glass panel border", "ガラスパネルの縁",
      "The display and its usable picture have different dimensions. The bottom margin has space for the panel connection.",
      "パネルの外形と画像の表示範囲は異なります。下端の余白には画面の接続部があります。",
    ], { radius: 1, cutouts: [aperture(160.4, 96.4, 0, 3)] }),
    part("color-ink", "screen", C.epaper, [160, 96, 2.45], [0, 3, 4.725], [0, 0, 36], [
      "Seven-color e-paper", "7色の電子ペーパー",
      "This 800 × 480 panel uses seven ink colors. Dithering puts different colors next to each other so a photograph appears to contain more shades.",
      "800 × 480画素で使えるインクは7色です。異なる色の点を並べるディザリングで、写真により多くの色合いを表現できます。",
    ], { ...paper, display: "epaper-color", displayResolution: [800, 480] }),
    part("carrier", "pcb", C.pcbBlack, [168.6, 111.2, 1.6], [0.8, 0, 2.7], [0, 0, 0], [
      "Impression carrier", "表示パネル用基板",
      "This board carries the panel and its controls. A Raspberry Pi running the application supplies the picture.",
      "表示パネルと操作部を支える基板です。画像はアプリを動かすラズベリーパイから届きます。",
    ], { radius: 1, cutouts: holes([0, 58], [-14.5, 34.5], 2.8) }),
    part("ribbon", "cable", flex, [26, 19, 0.45], [0, -46, 1.675], [0, -18, -12], [
      "Panel flex", "画面用フレキシブルケーブル",
      "The flat tail carries the panel signals across a short bend at the bottom of the display.",
      "薄いケーブルが画面の下端で折り返し、表示信号をパネルに伝えます。",
    ], { radius: 0.5 }),
    part("socket", "port", C.caseWhite, [29, 5, 2], [0, -34, 0.9], [0, -9, -32], [
      "Ribbon socket", "フレキシブルケーブル端子",
      "A row of fine contacts joins the panel tail to the carrier. The wide socket matches the width of that contact strip.",
      "細かく並んだ接点でパネルのケーブルと基板をつなぎます。端子の幅は接点の列に合わせてあります。",
    ], { opens: "y", radius: 0.5 }),
    part("pi-header", "port", C.header, [51, 5.4, 7.9], [30, 34.5, -2.05], [12, 21, -40], [
      "40-pin Pi socket", "ラズベリーパイ用40ピン端子",
      "The computer sits behind the display. Its header gives the panel a data path without a separate video cable.",
      "表示部の背面にコンピューターが重なります。映像ケーブルを別に使わず、端子を通して表示データが届きます。",
    ], { opens: "z", finish: "matte-plastic", radius: 0.4 }),
    part("expansion", "port", C.header, [6.8, 19, 4], [79, -35, -0.1], [24, -15, -19], [
      "I²C breakout", "I²C拡張端子",
      "An external sensor could feed the next image with a fresh measurement. The picture can then stay visible until the next update.",
      "外付けセンサーの測定値を次の画像に反映できます。書き換えた画像は次回の更新まで残ります。",
    ], { opens: "z", finish: "matte-plastic" }),
    ...["A", "B", "C", "D"].map((key, i) => part("key-" + key.toLowerCase(), "button", C.caseWhite,
      [5.5, 6, 3.5], [-82.35, 39 - 25 * i, 0.15], [-27, 14 - i * 9, -17], [
        "Side button " + key, "側面ボタン" + key,
        "Button " + key + " is one of four independent inputs. A photo-frame app could assign it to " + ["the previous photo", "the next photo", "a calendar", "a weather page"][i] + ".",
        "独立した4つのボタンの1つです。写真立てのアプリなら、" + ["前の写真に戻る", "次の写真に進む", "カレンダーを表示する", "天気予報を開く"][i] + "操作を割り当てられます。",
      ], { radius: 0.75 })),
  ],
};

const pixelSpec = "https://shop.pimoroni.com/products/hyperpixel-4";
const pixelDrawing = "https://cdn.shopify.com/s/files/1/0174/1800/files/hyperpixel-rectangular-dimensional-drawing.png?v=1673364178";
const hyperPixel: Study = {
  deviceId: "pimoroni-hyperpixel-4",
  name: "Pimoroni HyperPixel 4.0 · Touch",
  shape: "board", orientation: "upright", cornerRadius: 0.8,
  dimensions: {
    w: { value: 97.85, url: pixelDrawing, note: "The board sets the longer outside edge in landscape." },
    h: { value: 58.44, url: pixelDrawing, note: "The panel extends slightly beyond the 58.14 mm board." },
    t: { value: 12, url: pixelSpec, note: "Includes the display and header." },
  },
  sources: [pixelSpec],
  parts: [
    part("glass", "glass", C.glass, [97.2, 58.44, 0.8], [0, 0, 5.6], [0, 0, 51], [
      "Touch cover glass", "タッチ画面のカバーガラス",
      "On the touch edition, a finger can operate the screen through the cover glass. The capacitive sensor can detect more than one touch at a time.",
      "タッチ対応版はガラス越しに指の位置を検出します。静電容量方式で複数の指を同時に認識できます。",
    ], { radius: 0.8 }),
    part("mask", "shell-front", C.caseBlack, [97.2, 58.44, 2.2], [0, 0, 4.1], [0, 0, 34], [
      "Display surround", "液晶の外枠",
      "The visible picture measures 86.4 × 51.8 mm. The wider panel border leaves space around those pixels.",
      "実際に画像を表示する部分は86.4 × 51.8 mmです。パネルの外縁までには余白があります。",
    ], { cutouts: [aperture(86.8, 52.2)], radius: 0.7 }),
    part("lcd", "screen", C.screenOff, [86.4, 51.8, 2.1], [0, 0, 4.05], [0, 0, 20], [
      "4″ IPS display", "4インチの広視野角液晶",
      "At 60 frames per second the 800 × 480 LCD can show live motion. Its 18-bit color gives each primary color 64 levels.",
      "800 × 480画素の液晶で毎秒60フレームの動きを表示できます。18ビットカラーでは赤・緑・青を各64段階で表します。",
    ], { display: "status", displayResolution: [800, 480], radius: 0.35 }),
    part("board", "pcb", C.pcbBlack, [97.85, 58.14, 1.14], [0, 0, 2.12], [0, 0, 0], [
      "DPI adapter board", "並列表示用の変換基板",
      "Parallel DPI carries several bits at once. That helps keep up with the constant stream of changing pixels.",
      "並列の表示インターフェースでは複数のビットを同時に運べます。変化し続ける画素データを速く送るための仕組みです。",
    ], { radius: 0.6, cutouts: holes([-24.425, 33.575], [-24.5, 24.5], 2.75) }),
    part("header", "port", C.header, [51, 5.6, 7.55], [4.575, 24, -2.225], [-3, 12, -23], [
      "40-pin display interface", "表示用40ピン端子",
      "This socket supplies a direct path to the Raspberry Pi’s GPIO. Display traffic uses many of those pins.",
      "ラズベリーパイの汎用入出力に直結する端子です。表示データの転送には多くのピンを使います。",
    ], { opens: "z", finish: "matte-plastic", radius: 0.4 }),
    part("lcd-tail", "cable", flex, [15, 27, 0.45], [41, -5, 1.325], [17, -1, -9], [
      "LCD ribbon", "液晶用フレキシブルケーブル",
      "The ribbon links the broad panel to a much smaller row of contacts behind it.",
      "大きな液晶パネルと背面に並ぶ小さな接点を薄いケーブルで結びます。",
    ], { radius: 0.5 }),
    part("flex-port", "port", C.caseWhite, [4, 30, 1.8], [31, -5, 0.65], [8, -4, -20], [
      "Panel connector", "液晶接続端子",
      "The fine-pitch panel connector serves the LCD itself. The much larger 40-pin socket faces the host computer.",
      "細かいピッチの端子は液晶用です。大きな40ピン端子はコンピューター側の接続に使います。",
    ], { opens: "x" }),
    part("i2c", "port", C.header, [10.5, 3.8, 3.8], [0, -26, -0.35], [0, -11, -18], [
      "Alternate I²C interface", "予備のI²C端子",
      "Pimoroni exposes an alternate bus for peripherals because the display occupies so many of the usual GPIO connections.",
      "画面が多くの汎用端子を使うため、周辺機器向けに別のI²Cバスが用意されています。",
    ], { opens: "z", finish: "matte-plastic" }),
    part("backlight", "led", "#e5e8eb", [86.4, 51.8, 0.3], [0, 0, 2.84], [0, 0, 10], [
      "LCD backlight", "液晶のバックライト",
      "Light from behind passes through the liquid crystal layer. The pixels control how much of each color reaches the eye.",
      "背面の光が液晶層を通ります。画素ごとに光の通り方を変えて色の強さを調整します。",
    ], { finish: "matte-plastic" }),
  ],
};

const s3Spec = "https://lilygo.cc/products/t5-4-7-inch-e-paper-v2-3";
const s3Drawing = "https://lilygo.cc/cdn/shop/products/T54.7InchE-paperV2.34.jpg?v=1715581318&width=1445";
const s3Code = "https://github.com/Xinyuan-LilyGO/LilyGo-EPD47/blob/esp32s3/README.MD";

const largeT5: Study = {
  deviceId: "lilygo-t5-epaper-s3",
  name: "LILYGO T5 ePaper S3 · H578",
  shape: "board", orientation: "upright", cornerRadius: 1,
  dimensions: {
    w: { value: 119, url: s3Drawing }, h: { value: 64, url: s3Drawing },
    t: { value: 7, url: s3Spec, approx: true, note: "Estimated stack of the bare H578 board, display and rear components without the optional header." },
  },
  sources: [s3Spec, s3Code, "https://github.com/Xinyuan-LilyGO/LilyGo-EPD47/blob/esp32s3/src/epd_driver.h"],
  parts: [
    part("screen", "screen", C.epaper, [104, 58.5, 1.9], [-3, 0, 2.45], [0, 0, 38], [
      "4.7″ grayscale panel", "4.7インチの電子ペーパー",
      "LILYGO’s S3 driver defines a 960 × 540 grid. The 16 shades give a graph room for both pale grid lines and dark readings.",
      "S3用の表示ドライバーでは960 × 540画素です。16階調を使えば、グラフの補助線は薄く、測定値は濃く描けます。",
    ], { ...paper, displayResolution: [960, 540] }),
    part("rim", "shell-front", "#c9d1d3", [114.5, 63, 2], [-2, 0, 2.5], [0, 1, 55], [
      "Panel edge", "パネルの外周",
      "The basic H578 leaves out the touch overlay. The page can still change when the program receives a button event.",
      "標準版のH578にはタッチ層がありません。ボタン入力を受けて表示を切り替えることができます。",
    ], { radius: 1.7, cutouts: [aperture(104.4, 58.9, -1)] }),
    part("logic", "pcb", C.pcbBlack, [118, 64, 1.5], [-0.5, 0, 0.75], [0, 0, 9], [
      "S3 carrier", "S3搭載基板",
      "The H578 leaves the expansion header unpopulated. This makes the hardware profile different from the soldered H580.",
      "H578は拡張端子の部品が未実装です。端子を取り付けたH580とは基板からの出っ張りが異なります。",
    ], { radius: 1, cutouts: holes([-54, 54], [-27, 27], 2.9) }),
    part("tail", "cable", flex, [4, 26, 0.45], [57.3, 0, 1.74], [19, 0, 20], [
      "Display flex", "表示用の薄型ケーブル",
      "The flexible tail bridges the short gap from the display edge to the driver circuit.",
      "パネルの縁から駆動回路までの短い区間を薄いケーブルがつなぎます。",
    ]),
    part("esp", "chip", C.shield, [18, 21, 3], [-39, 15, -1.5], [-17, 12, -22], [
      "ESP32-S3-WROOM-1", "ESP32-S3無線モジュール",
      "The module combines Wi-Fi and Bluetooth with 16 MB of flash and 8 MB of PSRAM. Images can be prepared in memory before the panel changes.",
      "無線通信機能に加え、16 MBのフラッシュと8 MBのPSRAMを備えます。表示の前にメモリー上で画像を準備できます。",
    ], metal),
    part("pads", "port", C.pcbDark, [52, 5.2, 0.24], [9, 29, -0.12], [5, 16, -18], [
      "Expansion pads", "拡張端子用ランド",
      "Two rows of copper contacts form the expansion footprint. The drawing shows the bare pads on this version.",
      "銅の接点が2列に並ぶ拡張用の部分です。この版では接点だけを示しています。",
    ], { opens: "z", windows: [...pads(20, -1.27), ...pads(20, 1.27)], finish: "pcb" }),
    part("rtc", "chip", C.chip, [6, 5, 1.4], [-14, 4, -0.7], [-7, 1, -15], [
      "PCF8563 clock", "PCF8563時計回路",
      "A separate clock can track time between updates. A calendar needs a new date much less often than a clock needs a new minute.",
      "専用の時計回路が時刻を刻みます。日付だけのカレンダーなら、分まで表示する時計より画面の更新回数を減らせます。",
    ]),
    part("card", "port", C.connector, [15, 14, 2], [3, -25, -1], [1, -16, -24], [
      "microSD socket", "マイクロSDカード端子",
      "A removable card can hold a larger set of images than the onboard flash can store.",
      "内蔵フラッシュに収まりきらない画像集をカードに保存できます。",
    ], { opens: "y" }),
    part("battery", "port", C.caseWhite, [8, 6, 3.4], [-23, -6, -1.7], [-12, -6, -24], [
      "Battery socket", "電池用端子",
      "The board can monitor an attached battery. The cell itself is separate from this development board.",
      "外付け電池の状態を基板から読み取れます。電池はこの開発基板とは別の部品です。",
    ], { opens: "z", finish: "plastic" }),
    part("usb", "port", C.connector, [7, 9, 3.5], [-56, -8, -1.75], [-22, -4, -10], [
      "USB-C port", "USB-C端子",
      "The S3 board can receive power and exchange data with a computer through the same connector.",
      "1つの端子で電源の供給とコンピューターとのデータ通信に対応します。",
    ], { opens: "x" }),
    part("button", "button", C.caseLight, [5, 3.5, 2.5], [-12, -30.25, -1.25], [-9, -16, -14], [
      "User button", "操作ボタン",
      "A physical key can wake a dashboard for a fresh reading between scheduled updates.",
      "定時更新の合間にも、ボタン入力で端末を起こして新しい値を表示できます。",
    ]),
  ],
};

const displaySpec = "https://lilygo.cc/products/t-display-s3";
const displayDrawing = "https://github.com/Xinyuan-LilyGO/T-Display-S3/blob/main/dimensions/t-display-s3-full.stl";
const smallDisplay: Study = {
  deviceId: "lilygo-t-display-s3",
  name: "LILYGO T-Display-S3 · H569",
  shape: "board", orientation: "upright", cornerRadius: 1,
  dimensions: {
    w: { value: 26.31, url: displayDrawing, note: "Bounds of LILYGO’s complete board model rounded to 0.01 mm." },
    h: { value: 61.98, url: displayDrawing }, t: { value: 9.88, url: displayDrawing },
  },
  sources: [displaySpec, "https://wiki.lilygo.cc/products/t-display-series/t-display-s3/"],
  parts: [
    part("plate", "glass", C.glass, [26, 55, 1.3], [0, 3.4, 4.29], [0, 0, 29], [
      "Acrylic cover", "アクリルカバー",
      "The H569 has a clear acrylic plate. On this edition the two front buttons handle user input.",
      "H569には透明なアクリル板があります。この版では前面の2つのボタンで操作します。",
    ], { radius: 1.3, cutouts: holes([-10, 10], [24.4], 2.7) }),
    part("rim", "shell-front", C.caseBlack, [26.3, 49, 2.65], [0, 0.4, 2.275], [0, 0, 21], [
      "LCD frame", "液晶フレーム",
      "A slim frame leaves most of the board face available for the tall, narrow picture.",
      "細い枠で縦長の画面を囲み、基板の前面を広く表示に使います。",
    ], { radius: 0.8, cutouts: [aperture(22.9, 42.8, 0, 1.2)] }),
    part("lcd", "screen", C.screenOff, [22.55, 42.45, 2.55], [0, 1.6, 2.225], [0, 0, 13], [
      "1.9″ ST7789V display", "1.9インチのST7789V液晶",
      "This portrait LCD has 170 × 320 pixels. The controller receives eight bits in parallel on each transfer.",
      "縦長の液晶は170 × 320画素です。表示コントローラーは1回の転送で8ビットを並列に受け取ります。",
    ], { display: "status", displayResolution: [170, 320], radius: 0.35 }),
    part("board", "pcb", C.pcbBlack, [26.31, 60.5, 1.4], [0, 0.74, 0.25], [0, 0, 2], [
      "Development board", "開発基板",
      "The contact rows on either side expose signals for peripherals while leaving the center free for the screen.",
      "左右に並ぶ接点から周辺機器に信号を出せます。中央の空間は画面が占めます。",
    ], { radius: 1, cutouts: holes([-10, 10], [27.06], 2.7) }),
    part("boot", "button", C.caseLight, [5.3, 4, 2.5], [-9, -26.7, 2.2], [-9, -5, 11], [
      "Boot key", "起動ボタン",
      "The left key is the board’s boot input. The adjacent key has its own signal.",
      "左側は起動用のボタンです。隣のボタンとは別の信号を送ります。",
    ], { radius: 1.2 }),
    part("action", "button", C.caseLight, [5.3, 4, 2.5], [9, -26.7, 2.2], [9, -5, 11], [
      "IO14 key", "操作ボタン（IO14）",
      "An application can read the right key independently, for example to switch from a clock to a counter.",
      "右側のボタンはアプリから独立して読み取れます。時計とカウンターの表示切り替えなどに使えます。",
    ], { radius: 1.2 }),
    part("usb", "port", C.connector, [9, 6.6, 3.4], [0, -27.69, 2.65], [0, -9, 7], [
      "USB-C socket", "USB-C端子",
      "The center socket carries power and data. Its position leaves the two controls accessible on either side.",
      "中央の端子が給電とデータ通信を担います。左右にはボタン操作用のスペースがあります。",
    ], { opens: "y" }),
    part("esp", "chip", C.chip, [7.2, 7.2, 1.4], [0, 12, -1.15], [-5, 7, -12], [
      "ESP32-S3R8", "ESP32-S3R8制御チップ",
      "The S3R8 provides processing and 8 MB of PSRAM. A full picture in 16-bit color takes about 106 KiB.",
      "S3R8は演算を担当し、8 MBのPSRAMを備えます。16ビットカラーで画面1枚分は約106 KiBです。",
    ]),
    part("flash", "chip", C.chip, [5.5, 6, 1.6], [0, -3, -1.25], [5, -2, -10], [
      "16 MB storage", "16 MBの記憶チップ",
      "Flash storage preserves program code and graphics when the board loses power.",
      "フラッシュメモリーには電源が切れてもプログラムや画像が残ります。",
    ]),
    part("battery", "port", C.caseWhite, [8, 5, 4.49], [0, -26.5, -2.695], [1, -10, -14], [
      "Two-pin battery socket", "2ピン電池端子",
      "The two-contact connector serves a separate battery. It is distinct from the four-contact sensor socket.",
      "2極の端子は外付け電池用です。隣のセンサー用端子は4極です。",
    ], { opens: "y", finish: "plastic" }),
    part("expansion", "port", C.caseLight, [7.1, 4.7, 3], [-8.7, -26.5, -1.95], [-8, -7, -10], [
      "Qwiic / STEMMA QT", "センサー用4ピン端子",
      "A compatible sensor can share readings over I²C. A small display app could turn those readings into a live gauge.",
      "対応するセンサーからI²Cで測定値を受け取れます。画面を使えば値の変化をメーターで表せます。",
    ], { opens: "y", finish: "plastic" }),
  ],
};

const tinySpec = "https://github.com/Xinyuan-LilyGO/LilyGo-T5-Epaper-Series";
const tinyDrawing = "https://raw.githubusercontent.com/Xinyuan-LilyGO/LilyGo-T5-Epaper-Series/master/dimensions/Dimensions.JPG";
const tinyPhoto = "https://raw.githubusercontent.com/Xinyuan-LilyGO/LilyGo-T5-Epaper-Series/master/dimensions/Dimensions1.JPG";
const tinyT5: Study = {
  deviceId: "lilygo-ttgo-t5-epaper",
  name: "LILYGO TTGO T5 V2.3 · 2.13″",
  shape: "board", orientation: "upright", cornerRadius: 1.6,
  dimensions: {
    w: { value: 66.29, url: tinyDrawing }, h: { value: 36.75, url: tinyDrawing },
    t: { value: 7, url: tinyPhoto, approx: true, note: "Estimated bare board depth including display and rear connectors. Excludes external cell and headers." },
  },
  sources: [tinySpec, tinySpec + "/blob/master/schematic/T5_V2.3.pdf",
    tinySpec + "/blob/master/lib/GxEPD/src/GxDEPG0213BN/GxDEPG0213BN.h"],
  parts: [
    part("paper", "screen", C.epaper, [49, 24, 2], [-6, 0, 2.45], [0, 0, 18], [
      "2.13″ e-paper", "2.13インチの電子ペーパー",
      "The DEPG0213BN driver reserves 128 columns for 122 visible pixels. In landscape the visible image is 250 × 122.",
      "DEPG0213BN用ドライバーは表示幅122画素に対して128列を確保します。横向きの表示範囲は250 × 122画素です。",
    ], { ...paper, displayResolution: [250, 122] }),
    part("rim", "shell-front", C.caseWhite, [55, 29, 2.05], [-4.5, 0, 2.475], [0, 0, 29], [
      "Label surround", "表示部の外枠",
      "The active image is only 49 mm wide. A large price or a short room name stays easier to read than a full dashboard.",
      "表示領域の幅は49 mmです。情報を詰め込むより、価格や短い部屋名を大きく表示するのに向いています。",
    ], { radius: 1, cutouts: [aperture(49.4, 24.4, -1.5)] }),
    part("flex", "cable", flex, [6, 17, 0.45], [26, 0, 1.7], [10, 0, 10], [
      "Paper ribbon", "パネル用ケーブル",
      "A short flexible tail spans the edge of the display. The panel can hold the last image after a transfer finishes.",
      "短いケーブルがパネルの縁を渡ります。データの転送が終わっても最後の画像が残ります。",
    ]),
    part("board", "pcb", C.pcbBlack, [66.29, 36.75, 1.35], [0, 0, 0.775], [0, 0, 1], [
      "V2.3 board", "V2.3基板",
      "Two rows of pads flank the screen. The V2.3 and V2.4 boards differ in how they manage display power.",
      "画面の上下に接点が並びます。V2.3とV2.4では表示部の電源を制御する仕組みが異なります。",
    ], { radius: 1.6, cutouts: holes([-30.8, 30.6], [-16.1, 16.1], 2.5), windows: [...pads(16, -16.3, 2.54, -8), ...pads(16, 16.3, 2.54, -8)] }),
    part("mcu", "chip", C.chip, [8, 8, 1.7], [-15, 0, -0.75], [-7, 5, -13], [
      "ESP32", "ESP32制御チップ",
      "This earlier T5 uses the original ESP32. A one-bit display buffer takes just 4,000 bytes including the hidden columns.",
      "初代ESP32を搭載しています。1画素1ビットで扱うと、非表示の列まで含めて画面1枚分は4,000バイトです。",
    ]),
    part("storage", "chip", C.chip, [5.5, 5.5, 1.45], [-5, 0, -0.625], [-3, -6, -9], [
      "4 MB flash", "4 MBの記憶チップ",
      "The program and small icons can live in built-in flash. A removable card gives files a second home.",
      "プログラムと小さなアイコンは内蔵メモリーに保存できます。ファイル用には着脱式のカードも使えます。",
    ]),
    part("card", "port", C.connector, [11.5, 16.5, 2.4], [27.3, 0, -1.1], [9, 1, -13], [
      "Card reader", "カードリーダー",
      "The card and paper display use different sets of signals. The controller can read a stored picture and then send it to the screen.",
      "カードと電子ペーパーは別々の信号線を使います。保存した画像を読み出し、画面へ送るのは制御チップの役割です。",
    ], { opens: "x" }),
    part("usb", "port", C.connector, [8.4, 6, 3], [10, 15.35, -1.4], [3, 10, -9], [
      "Micro-USB socket", "マイクロUSB端子",
      "This version uses Micro-USB. Its serial interface lets the board exchange messages with a computer.",
      "この版はマイクロUSB端子を採用しています。シリアル通信でコンピューターとデータをやり取りできます。",
    ], { opens: "y" }),
    part("battery", "port", C.caseWhite, [7.5, 5.2, 3.6], [10, -15.7, -1.7], [4, -10, -10], [
      "Battery input", "電池用端子",
      "The board supports an external single-cell battery. A voltage reading can help a portable label report its power state.",
      "外付けの単セル電池に対応します。電圧を測ることで、持ち運べる電子ラベルに電池の状態を表示できます。",
    ], { opens: "y", finish: "plastic" }),
    part("key", "button", C.caseLight, [4, 3, 2.5], [23, -16.8, -1.15], [9, -7, -6], [
      "User key", "操作ボタン",
      "One button can cycle through several saved labels. The panel only needs a new image when the selection changes.",
      "1つのボタンで保存済みのラベルを順番に選べます。表示を更新するのは選択が変わるときだけです。",
    ]),
  ],
};

export const studies: Study[] = [e1003, sticky, inky, hyperPixel, largeT5, smallDisplay, tinyT5];
