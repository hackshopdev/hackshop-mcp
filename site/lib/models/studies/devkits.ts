import type { Study, StudyPart } from "./study";
import type { Cutout, Vec3 } from "../types";
import { COLORS as C } from "../palette";

// The x/y outlines follow the cited drawings. Groups of contacts and passives
// are diagrammatic, not pin maps. Z offsets separate the lessons by function.
const gold = "#d9af58";
const dark = "#141a22";
const metal = "#b6c2cd";
type Detail = Pick<StudyPart, "axis" | "cutouts" | "finish" | "glow" | "opens" | "outline" | "radius" | "shape" | "windows">;

function piece(
  id: string, kind: StudyPart["kind"], name: string, nameJa: string,
  size: Vec3, position: Vec3, explode: Vec3, color: string,
  lesson: string, lessonJa: string, detail: Partial<Detail> = {},
): StudyPart {
  return { id, kind, name, nameJa, size, position, explode, color, lesson, lessonJa, ...detail };
}

function row(count: number, pitch: number, x: number, y: number, color: string,
  vertical = false, width = 1.1, height = 1.1): NonNullable<StudyPart["windows"]> {
  return Array.from({ length: count }, (_, i) => {
    const step = (i - (count - 1) / 2) * pitch;
    return { offset: [vertical ? x : x + step, vertical ? y + step : y], size: [width, height], color };
  });
}

const hole = (x: number, y: number, diameter: number): Cutout =>
  ({ shape: "circle", offset: [x, y], size: [diameter, diameter] });

// The six short strips suggest an etched meander without giving a routing pattern.
function aerial(width: number, height: number, y: number, z: number, lesson: string, lessonJa: string) {
  return piece("antenna", "antenna", "Printed antenna", "基板アンテナ",
    [width, height, 0.8], [0, y, z], [0, 11, 10], "#272e37", lesson, lessonJa, {
      radius: 0.35, finish: "pcb",
      windows: [
        ...row(6, 2.25, 0, 0, gold, false, 0.45, height * 0.63),
        ...row(3, 4.5, 0, height * 0.28, gold, false, 2.6, 0.42),
        ...row(2, 4.5, 0, -height * 0.28, gold, false, 2.6, 0.42),
      ],
    });
}

function push(id: "reset" | "boot", x: number, y: number, name: string, z = 4.1) {
  const reset = id === "reset";
  return piece(id, "button", name, reset ? "リセットボタン" : "起動モードボタン",
    [4.65, 3.3, 1.8], [x, y, z], [Math.sign(x) * 10, -3, 12], metal,
    reset ? "Restarts the controller. The program begins its startup sequence again."
      : "This button selects a startup mode. The separate reset button restarts the controller.",
    reset ? "マイコンをリセットして、プログラムの起動処理を最初からやり直します。"
      : "起動時の動作モードを選ぶボタンです。再起動には別のリセットボタンがあります。",
    { radius: 0.55, finish: "metal", windows: row(1, 0, 0, 0, "#33363b", false, 2.6, 2.6) });
}

function usbBridge(x: number, y: number) {
  return piece("serial-bridge", "chip", "USB to UART bridge", "USB・シリアル変換チップ",
    [4.6, 4.6, 0.9], [x, y, 3.65], [1, -3, 20], C.chip,
    "Converts USB traffic into serial data for the controller. This is the path a computer sees as a serial port.",
    "パソコンの USB 通信をマイコン用のシリアル信号に変換します。パソコンからはシリアルポートとして見えます。",
    { radius: 0.22, windows: row(1, 0, -1.55, 1.55, "#777e82", false, 0.49, 0.49) });
}

function ldo(x: number, y: number) {
  return piece("regulator", "chip", "3.3 V regulator", "3.3 V 電源レギュレーター",
    [5.7, 5.7, 1.6], [x, y, 4], [6, 2, 13], C.caseDark,
    "The regulator takes 5 V from the board supply and delivers 3.3 V to the module.",
    "基板の電源から来る 5 V を、無線モジュールが使う 3.3 V に下げます。",
    { radius: 0.2, windows: row(1, 0, 1.85, 0, metal, false, 1.65, 4.5) });
}

function powerLight(x: number, y: number, rail = "3.3 V") {
  return piece("supply-led", "led", rail + " power LED", rail + " 電源ランプ",
    [1.35, 2.4, 0.7], [x, y, 3.55], [14, 3, 7], "#f48566",
    "This lamp indicates power on the " + rail + " rail. The application can still be idle.",
    rail + " の電源が入ると点灯します。プログラムが待機中でも光ります。", { glow: "#ed6642", radius: 0.16 });
}

function statusLight(x: number, y: number, gpio: number) {
  return piece("status-led", "led", "Addressable RGB LED", "色を指定できるフルカラー LED",
    [3.6, 4.1, 1.4], [x, y, 3.9], [-13, -2, 17], "#b7e7dd",
    "Software selects the color through GPIO" + gpio + " on this revision. A single light can distinguish waiting, busy and complete.",
    "この版では GPIO" + gpio + " から発光色を指定します。待機中、処理中、完了を 1 個のランプで区別できます。",
    { glow: "#40b9af", radius: 0.36, windows: row(1, 0, 0, 0, "#74d9ce", false, 2.7, 2.7) });
}

// Header tails are grouped into two rails under the carrier. Matching solder
// pads are on the top surface, so they remain visible in the collapsed view.
function carrier(
  width: number, height: number, centerY: number, x: number, y: number, pins: number,
  name: string, nameJa: string, lesson: string, lessonJa: string,
): StudyPart[] {
  const contacts = (side: number) => row(pins, 2.54, side * x, y - centerY, "#dbbd78", true, 1.45, 1.45);
  const left = pins === 19 ? "J2" : "J1";
  return [
    piece("carrier", "pcb", name, nameJa, [width, height, 1.6], [0, centerY, 2.4], [0, 0, -2], "#232831",
      lesson, lessonJa, { radius: 0.58, windows: [...contacts(-1), ...contacts(1)] }),
    piece("header-left", "port", left + " header", left + " 側の端子列",
      [2.12, pins * 2.54 - 0.28, 8], [-x, y, -2.4], [-9, 0, -9], "#36383c",
      "The " + pins + " positions include supply and control signals. The pin count alone overstates the available inputs.",
      pins + " 個の端子の中には電源や制御用の端子もあり、すべてを入力として使えるわけではありません。",
      { finish: "matte-plastic", radius: 0.16, windows: row(pins, 2.54, 0, 0, gold, true) }),
    piece("header-right", "port", "J3 header", "J3 側の端子列",
      [2.12, pins * 2.54 - 0.28, 8], [x, y, -2.4], [9, 0, -9], "#36383c",
      "This row includes the serial transmit and receive signals. Each label describes one position in the row.",
      "この列にはシリアル通信の送信端子と受信端子があります。基板の各印字が端子の役割を示します。",
      { finish: "matte-plastic", radius: 0.16, windows: row(pins, 2.54, 0, 0, gold, true) }),
  ];
}

const c6 = "https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32c6/esp32-c6-devkitc-1/user_guide.html";
const c6Drawing = "https://dl.espressif.com/dl/schematics/esp32-c6-devkitc-1-dimensions_v1.2.pdf";
const s3 = "https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32s3/esp32-s3-devkitc-1/user_guide_v1.1.html";
const s3Drawing = "https://dl.espressif.com/dl/schematics/esp_idf/DXF_ESP32-S3-DevKitC-1_V1.1_20220429.pdf";
const s3Dxf = "https://dl.espressif.com/dl/schematics/esp_idf/DXF_ESP32-S3-DevKitC-1_V1.1_20220429.dxf";
const v4 = "https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html";
const v4Drawing = "https://dl.espressif.com/dl/schematics/esp32_devkitc_v4_dimensions.pdf";
const v4Listing = "https://www.adafruit.com/product/3269";
const headerEstimate = (url: string) => ({
  value: 13, url, approx: true,
  note: "Estimated from the side headers, carrier and module in the board photos. The plan drawing omits total height.",
});

const devkitC6: Study = {
  deviceId: "espressif-esp32-c6-devkitc-1",
  name: "ESP32-C6-DevKitC-1-N8 v1.2",
  shape: "board", orientation: "flat", cornerRadius: 0.58,
  sources: [c6],
  dimensions: {
    w: { value: 25.4, url: c6Drawing },
    h: { value: 58.15, url: c6Drawing, note: "51.80 mm carrier plus 6.35 mm antenna overhang. USB lips shown flush." },
    t: headerEstimate(c6),
  },
  parts: [
    ...carrier(25.4, 51.8, -3.175, 11.43, 2.1, 16, "C6 carrier", "C6 搭載基板",
      "The C6 board has two USB-C sockets below two short rows of contacts. Follow the two different data paths in the exploded view.",
      "短い端子列の下に USB-C 端子が 2 個あります。分解図ではそれぞれ異なるデータの経路をたどれます。"),
    piece("wroom", "chip", "ESP32-C6-WROOM-1", "ESP32-C6-WROOM-1 無線モジュール",
      [17.8, 18.8, 3.15], [0, 13.2, 4.775], [0, 7, 22], C.shield,
      "This N8 version has 8 MB of flash and no PSRAM. Its radio supports Wi-Fi 6, Bluetooth LE and IEEE 802.15.4.",
      "N8 版は 8 MB のフラッシュメモリを備え、PSRAM は非搭載です。Wi-Fi 6、Bluetooth LE、IEEE 802.15.4 に対応します。",
      { finish: "metal", radius: 0.78 }),
    aerial(17.8, 6.35, 25.9, 3.6,
      "The antenna extends past the carrier. The 1U module uses an external antenna connector instead.",
      "基板の端から張り出した部分がアンテナです。型番末尾が 1U のモジュールは外部アンテナ用の端子を備えます。"),
    ldo(2, -0.4), powerLight(8.8, -0.8),
    piece("current-link", "port", "J5 current link", "J5 電流測定用端子",
      [5.3, 2.8, 2.7], [-6.3, -0.45, 4.55], [-12, 5, 9], C.header,
      "Espressif labels this pair J5. It marks the supply path used to measure the radio module’s consumption.",
      "J5 は無線モジュールの消費電流を測るために設けられた 2 本の端子です。",
      { finish: "matte-plastic", radius: 0.18, windows: row(2, 2.54, 0, 0, gold) }),
    statusLight(-6.2, -10.4, 8), usbBridge(2.3, -10.1),
    push("reset", -5, -16.4, "Reset button"), push("boot", 5, -16.4, "Boot button"),
    piece("usb-uart", "port", "UART USB-C", "シリアル通信用 USB-C 端子",
      [8.7, 8.1, 3.25], [-7.05, -25.025, 4.825], [-10, -11, 4], metal,
      "The UART socket reaches the C6 through a separate converter. It is useful for reading serial messages.",
      "UART 側は変換チップを経由して C6 と通信します。シリアルメッセージの確認に向きます。", { opens: "y", radius: 0.65 }),
    piece("usb-native", "port", "Native USB-C", "C6 直結 USB-C 端子",
      [8.7, 8.1, 3.25], [7.05, -25.025, 4.825], [10, -11, 4], metal,
      "The USB socket routes directly to the C6. It supports full-speed USB up to 12 Mb/s.",
      "USB 側は C6 に直結しています。フルスピード USB の通信速度は最大 12 Mb/s です。", { opens: "y", radius: 0.65 }),
  ],
};

const devkitS3: Study = {
  deviceId: "espressif-esp32-s3-devkitc-1",
  name: "ESP32-S3-DevKitC-1-N8R8 · v1.1 layout",
  shape: "board", orientation: "flat", cornerRadius: 0.58,
  sources: [s3, "https://www.adafruit.com/product/5336", s3Drawing],
  dimensions: {
    w: { value: 25.4, url: s3Drawing },
    h: { value: 69.15, url: s3Dxf, note: "DXF board datum to top antenna edge (Y = 69.15). The PDF labels 62.74 mm for the carrier alone. USB lips shown flush." },
    t: headerEstimate(s3),
  },
  parts: [
    ...carrier(25.4, 62.74, -3.205, 11.43, 0.15, 22, "S3 carrier", "S3 搭載基板",
      "The long S3 carrier has 22 positions on each edge. This drawing follows the v1.1 layout, including its two Micro-B sockets.",
      "長い基板の左右に 22 個ずつ端子があります。図は Micro-B 端子を 2 個備えた v1.1 の配置です。"),
    piece("wroom", "chip", "ESP32-S3-WROOM-1", "ESP32-S3-WROOM-1 無線モジュール",
      [17.8, 19, 3.15], [0, 18.55, 4.775], [0, 6, 24], C.shield,
      "N8R8 identifies 8 MB of flash and 8 MB of PSRAM. Flash stores the program while PSRAM gives it extra working space.",
      "N8R8 はフラッシュメモリ 8 MB と PSRAM 8 MB の構成です。前者にプログラムを保存し、後者を実行時の作業領域に使えます。",
      { finish: "metal", radius: 0.78 }),
    aerial(17.8, 6.35, 31.4, 3.6,
      "The printed tip belongs to the module’s Wi-Fi and Bluetooth Low Energy radio.",
      "先端の配線パターンは Wi-Fi と Bluetooth Low Energy のアンテナです。"),
    ldo(-0.3, 2), powerLight(6.4, 0.95), statusLight(-5.3, -5.4, 38), usbBridge(0.85, -14.3),
    push("boot", -5.1, -20.7, "Boot button"), push("reset", 5.15, -20.7, "Reset button"),
    piece("usb-uart", "port", "UART Micro-B", "シリアル通信用 Micro-B 端子",
      [7.5, 5.9, 2.6], [-6.6, -31.625, 4.5], [-11, -10, 5], metal,
      "The left socket uses the bridge chip. Its serial link is independent of the S3’s own USB controller.",
      "左の端子は変換チップを通ります。S3 内蔵の USB コントローラーとは別のシリアル通信経路です。",
      { opens: "y", shape: "box" }),
    piece("usb-native", "port", "S3 Micro-B", "S3 直結 Micro-B 端子",
      [7.5, 5.9, 2.6], [6.6, -31.625, 4.5], [11, -10, 5], metal,
      "The right socket reaches the S3’s USB controller. This is the connection used for native USB device functions.",
      "右の端子は S3 内蔵の USB コントローラーにつながり、USB デバイスとしての機能を受け持ちます。",
      { opens: "y", shape: "box" }),
  ],
};


const devkitV4: Study = {
  deviceId: "esp32-devkit-c",
  name: "ESP32-DevKitC V4 · WROOM-32E",
  shape: "board", orientation: "flat", cornerRadius: 0.58,
  sources: [v4, v4Drawing, v4Listing],
  dimensions: {
    w: { value: 28, url: v4Listing, note: "Seller’s assembled width. Espressif specifies a 27.94 mm carrier." },
    h: { value: 55.3, url: v4Listing, note: "Assembled length including the antenna and USB lip." },
    t: { value: 12.9, url: v4Listing },
  },
  parts: [
    ...carrier(27.94, 48.26, -2.52, 12.7, -2.52, 19, "V4 carrier", "V4 搭載基板",
      "This is the V4 with an ESP32-WROOM-32E. Other boards sold under the DevKitC family name can use a different module.",
      "図は ESP32-WROOM-32E 搭載の V4 です。同じ DevKitC シリーズでも搭載モジュールが異なる場合があります。"),
    piece("wroom", "chip", "ESP32-WROOM-32E", "ESP32-WROOM-32E 無線モジュール",
      [18, 18.7, 3.1], [0, 12.15, 4.75], [0, 5, 21], C.shield,
      "The shielded module contains the controller and its radio. Espressif lists 4 MB flash for the DevKitC-32E.",
      "金属シールドの内側にはマイコンと無線回路があります。DevKitC-32E のフラッシュ容量は 4 MB です。",
      { finish: "metal", radius: 0.65 }),
    aerial(18, 6.04, 24.63, 3.6,
      "The antenna occupies the end opposite the USB socket. This is the printed-antenna version of the 32E.",
      "USB 端子の反対側にアンテナが張り出しています。32E はアンテナを基板上に形成したタイプです。"),
    ldo(-0.8, -1), powerLight(-7.8, -2.2, "5 V"), usbBridge(0, -14.2),
    push("reset", -7.9, -22.1, "EN reset button"), push("boot", 7.9, -22.1, "Boot button"),
    piece("usb-uart", "port", "Micro-B serial port", "シリアル通信用 Micro-B 端子",
      [7.3, 6.5, 2.6], [0, -24.4, 4.5], [0, -13, 6], metal,
      "A single Micro-B socket carries power and serial communication. The two buttons sit on either side.",
      "中央の Micro-B 端子が給電とシリアル通信を兼ねます。両側にボタンがあります。",
      { opens: "y", shape: "box" }),
  ],
};

const unoStore = "https://store.arduino.cc/products/arduino-uno-rev3";
const uno: Study = {
  deviceId: "arduino-uno-r3",
  name: "Arduino Uno Rev3 · ATmega328P",
  shape: "board", orientation: "flat", cornerRadius: 1.5,
  sources: [unoStore, "https://docs.arduino.cc/hardware/uno-rev3/"],
  dimensions: {
    w: { value: 68.6, url: unoStore, note: "Nominal board length. Connector faces are drawn flush with the left edge." },
    h: { value: 53.4, url: unoStore },
    t: { value: 14, url: unoStore, approx: true, note: "Estimated from the USB-B socket and PCB in the product photos. Excludes the display base." },
  },
  parts: [
    piece("board", "pcb", "Uno Rev3 board", "Uno Rev3 基板",
      [68.6, 53.4, 1.6], [0, 0, -6.2], [0, 0, -7], "#08768b",
      "The blue carrier places the digital headers along one edge and the power and analog headers along the opposite edge.",
      "青い基板の一方の辺にデジタル端子列があり、反対側には電源とアナログ入力の端子列があります。",
      { radius: 1.5, cutouts: [hole(-20.2, 22.8, 3.1), hole(-20.5, -23.2, 3.1), hole(30.8, 11.6, 3.1), hole(30.8, -15.5, 3.1)] }),
    piece("controller", "chip", "ATmega328P controller", "ATmega328P マイコン",
      [34.8, 9.4, 6.9], [9.8, -10.6, -1.95], [8, -4, 33], C.chip,
      "This long chip runs the sketch. It has 32 KB of flash for code and 2 KB of SRAM for live data.",
      "この長いチップがスケッチを実行します。コードを保存するフラッシュは 32 KB、実行中のデータを置く SRAM は 2 KB です。",
      { radius: 0.65, windows: [...row(14, 2.5, 0, 4.12, metal, false, 0.83, 0.82), ...row(14, 2.5, 0, -4.12, metal, false, 0.83, 0.82)] }),
    piece("serial-bridge", "chip", "ATmega16U2 interface", "ATmega16U2 通信マイコン",
      [7.7, 7.7, 1.55], [-13.3, 11.7, -4.625], [-8, 7, 19], C.chip,
      "A second controller converts USB traffic to serial messages for the ATmega328P. It has a separate job from the sketch.",
      "もう一つのマイコンが USB 通信をシリアル信号に変換し、スケッチを実行する ATmega328P に渡します。", { radius: 0.32 }),
    piece("usb-b", "port", "USB Type-B socket", "USB Type-B 端子",
      [15, 12.4, 11.5], [-26.8, 10.9, 0.35], [-19, 6, 10], metal,
      "The square socket carries power and USB data. The smaller ATmega16U2 handles the link to the computer.",
      "四角い端子は電源と USB データを運びます。パソコンとの通信は小さい方の ATmega16U2 が担当します。",
      { opens: "x", shape: "box", windows: row(2, 4.8, 0, 0, "#6f7986", true, 4.1, 1.4) }),
    piece("jack", "port", "DC barrel jack", "直流電源ジャック",
      [13, 9.9, 10.7], [-27.8, -16.3, -0.05], [-17, -9, 11], dark,
      "The barrel jack is an alternative source of power when a project runs away from a computer.",
      "パソコンから離れて動作させる場合に使える、外部電源用のジャックです。",
      { opens: "x", finish: "matte-plastic", radius: 0.9 }),
    piece("digital-upper", "port", "Digital 8–13 and references", "デジタル 8～13 番と基準端子",
      [25.3, 2.5, 8.4], [-3.8, 23.6, -1.2], [-4, 14, 10], dark,
      "The longer digital bank includes the D13 signal shared by the built-in LED. It also carries the analog reference.",
      "長い方の端子列には、内蔵 LED と信号を共有する D13 と、アナログ入力の基準電圧端子があります。",
      { finish: "matte-plastic", radius: 0.2, windows: row(10, 2.54, 0, 0, "#776959", false, 1.35, 1.35) }),
    piece("digital-lower", "port", "Digital 0–7", "デジタル 0～7 番端子",
      [20.2, 2.5, 8.4], [21, 23.6, -1.2], [10, 13, 15], dark,
      "D0 and D1 also carry serial receive and transmit data. The USB interface shares that serial channel.",
      "D0 と D1 はシリアル通信の受信と送信も担当します。USB インターフェースと共通の通信経路です。",
      { finish: "matte-plastic", radius: 0.2, windows: row(8, 2.54, 0, 0, "#776959", false, 1.35, 1.35) }),
    piece("analog-inputs", "port", "Analog inputs A0–A5", "アナログ入力 A0～A5",
      [15.2, 2.5, 8.4], [23.7, -23.6, -1.2], [9, -13, 12], dark,
      "These six inputs measure changing voltages. Each reading has 10 bits of resolution, giving 1,024 possible levels.",
      "電圧の変化を読み取る 6 個の入力です。分解能は 10 ビットで、1,024 段階の値として読み取れます。",
      { finish: "matte-plastic", radius: 0.2, windows: row(6, 2.54, 0, 0, "#776959", false, 1.35, 1.35) }),
    piece("supply-header", "port", "Supply and reset header", "電源・リセット端子列",
      [20.2, 2.5, 8.4], [3.6, -23.6, -1.2], [-5, -13, 9], dark,
      "The power bank groups supply references, ground and reset. IOREF identifies the board’s operating voltage for an expansion shield.",
      "電源、接地、リセットの端子をまとめた列です。IOREF は拡張シールドに基板の動作電圧を伝えます。",
      { finish: "matte-plastic", radius: 0.2, windows: row(8, 2.54, 0, 0, "#776959", false, 1.35, 1.35) }),
    piece("clock", "chip", "16 MHz resonator", "16 MHz セラミック発振子",
      [3.5, 1.7, 1.1], [-5.2, -1.8, -4.85], [-6, -1, 13], "#bbb099",
      "The ceramic resonator sets the controller’s clock. Timers count subdivisions of that steady rhythm.",
      "セラミック発振子がマイコンのクロックを作ります。タイマーはそのクロックを分周して時間を数えます。", { radius: 0.32 }),
    piece("reset", "button", "Reset switch", "リセットスイッチ",
      [5.2, 5.2, 3.3], [-29.5, 22.3, -3.75], [-10, 15, 17], metal,
      "The reset switch starts the stored sketch again. It does not erase the program.",
      "保存したスケッチを最初から実行し直します。プログラムは消えません。",
      { finish: "metal", radius: 0.6, windows: row(1, 0, 0, 0, "#c44834", false, 3.6, 3.6) }),
    piece("serial-leds", "led", "Serial activity lamps", "送受信ランプ",
      [2.4, 4.3, 0.8], [-3.6, 10, -5], [2, 5, 24], "#b2a992",
      "The RX and TX lamps show transfers through the USB bridge. They can stay dark during direct serial activity.",
      "RX と TX は USB 変換チップを通る通信を示します。直接のシリアル通信では点灯しない場合があります。",
      { radius: 0.2, windows: row(2, 2.1, 0, 0, "#f1bd57", true, 1.7, 1.15) }),
    piece("icsp", "port", "Six-contact ICSP header", "6 極 ICSP 端子",
      [5, 7.5, 6.2], [30.5, -1, -2.3], [14, 2, 10], dark,
      "This compact header gives a programmer access to the main controller. Its SPI signals are also shared with the digital headers.",
      "メインマイコンにアクセスするための端子です。SPI の信号はデジタル端子列と共通です。",
      { radius: 0.22, finish: "matte-plastic", windows: [...row(3, 2.54, -1.27, 0, gold, true), ...row(3, 2.54, 1.27, 0, gold, true)] }),
  ],
};


const poeSpec = "https://www.olimex.com/Products/IoT/ESP32/ESP32-POE/";
const poe: Study = {
  deviceId: "olimex-esp32-poe",
  name: "Olimex ESP32-POE · WROOM",
  shape: "board", orientation: "flat", cornerRadius: 0.55,
  sources: [
    poeSpec,
    "https://github.com/OLIMEX/ESP32-POE/blob/master/DOCUMENTS/ESP32-POE-PINOUT.png",
    "https://github.com/OLIMEX/ESP32-POE/blob/master/HARDWARE/ESP32-PoE-hardware-revision-M1/ESP32-PoE_Rev_M1.pdf",
    "https://www.olimex.com/Products/Modules/UEXT/",
  ],
  dimensions: {
    w: { value: 28, url: poeSpec },
    h: { value: 80, url: poeSpec, note: "Olimex specifies the carrier outline. The extending jack and antenna are drawn inside that footprint." },
    t: { value: 18, url: poeSpec, approx: true, note: "Estimated from the Ethernet socket, board and underside card reader in the product views." },
  },
  parts: [
    piece("carrier", "pcb", "PoE carrier", "イーサネット給電対応基板",
      [28, 80, 1.6], [0, 0, -5.5], [0, 0, -5], "#9d2527",
      "The red carrier groups Ethernet power, radio and expansion on a narrow board. This study shows the standard non-isolated version.",
      "細長い赤い基板にイーサネット給電、無線、拡張回路をまとめています。図は標準の非絶縁版です。",
      { radius: 0.55, cutouts: [hole(-11.35, 12, 2.4), hole(11.35, 12, 2.4)],
        windows: [...row(10, 2.54, -12.65, -5, gold, true, 1.55, 1.55), ...row(10, 2.54, 12.65, -5, gold, true, 1.55, 1.55)] }),
    piece("wroom", "chip", "ESP32-WROOM module", "ESP32-WROOM 無線モジュール",
      [17.8, 17.8, 3.15], [0, 25.3, -3.125], [0, 7, 25], C.shield,
      "The ESP32 handles application logic and wireless communication. This layout shows the WROOM variant with a printed antenna.",
      "ESP32 がプログラムの実行と無線通信を担当します。図は基板アンテナを備えた WROOM 版です。",
      { finish: "metal", radius: 0.65 }),
    aerial(17.8, 5.6, 37.2, -4.3,
      "The printed end of the module handles Wi-Fi and Bluetooth. The EA variant uses a separate antenna.",
      "モジュール先端のパターンが Wi-Fi と Bluetooth のアンテナです。EA 版には外付けアンテナがあります。"),
    piece("reset", "button", "Reset switch", "リセットスイッチ",
      [2.8, 3.9, 1.9], [-11.4, 29.6, -3.75], [-9, 7, 12], metal,
      "RST restarts the controller. Its location mirrors the user switch across the radio.",
      "RST はマイコンを再起動します。無線モジュールを挟んだ反対側にユーザーボタンがあります。",
      { finish: "metal", radius: 0.45, windows: row(1, 0, 0, 0, dark, false, 2.1, 2.1) }),
    piece("user", "button", "User switch", "ユーザーボタン",
      [2.8, 3.9, 1.9], [11.4, 29.6, -3.75], [9, 7, 12], metal,
      "A running application can use the user switch for a local action such as marking a sample.",
      "プログラムの実行中に、測定値に印を付けるなどの操作を本体で行えます。",
      { finish: "metal", radius: 0.45, windows: row(1, 0, 0, 0, dark, false, 2.1, 2.1) }),
    piece("uext", "port", "UEXT expansion socket", "UEXT 拡張端子",
      [20, 8, 8.7], [0, 5.4, -0.35], [0, 6, 18], dark,
      "This ten-contact connector groups serial interfaces including I²C and SPI for expansion modules.",
      "10 極の端子に I²C や SPI などの通信線をまとめ、拡張モジュールとデータをやり取りします。",
      { radius: 0.45, finish: "matte-plastic", windows: [...row(5, 2.54, 0, 1.27, gold), ...row(5, 2.54, 0, -1.27, gold)] }),
    piece("ethernet", "port", "100 Mb/s PoE Ethernet", "100 Mb/s 給電対応 LAN 端子",
      [16.1, 18.7, 13.5], [5.1, -30.65, 2.05], [6, -14, 13], metal,
      "One jack accepts both network data and power. Olimex warns against simultaneous PoE and USB use on this non-isolated model.",
      "LAN 端子は通信と給電を兼ねます。非絶縁のため、メーカーは PoE 給電中の USB 接続を禁止しています。",
      { opens: "y", radius: 0.4, windows: row(2, 6.7, 0, -5, "#535861", false, 2.35, 6.35) }),
    piece("ethernet-phy", "chip", "Ethernet transceiver", "イーサネット送受信チップ",
      [6.2, 6.2, 1.35], [7.6, -15.2, -4.025], [12, -2, 17], C.chip,
      "The transceiver translates between the controller’s digital data and signals on the Ethernet cable.",
      "マイコンが扱うデジタルデータと、LAN ケーブルを流れる信号を相互に変換します。", { radius: 0.28 }),
    piece("poe-stage", "chip", "PoE power stage", "PoE 電源回路",
      [9, 10, 5.5], [-3.9, -10.9, -1.95], [-12, -4, 19], "#36373e",
      "This group represents the converter and its large inductor. The circuit changes the supply voltage for the electronics.",
      "電圧変換回路と大きなコイルを一組で表しています。基板の電子回路が使える電圧に変換します。",
      { radius: 2.9, windows: row(1, 0, 0, 0, "#212832", false, 7.4, 7.4) }),
    piece("usb-serial", "port", "Micro-USB serial socket", "シリアル通信用 Micro-USB 端子",
      [6.1, 7.7, 2.8], [-10.95, -26.5, -3.3], [-13, -6, 7], metal,
      "This socket has a USB to serial interface. The standard board lacks electrical isolation from Ethernet power.",
      "USB とシリアルの変換回路につながる端子です。標準版では LAN 側の電源と電気的に絶縁されていません。",
      { opens: "x", shape: "box" }),
    piece("lipo", "port", "LiPo socket", "リチウムポリマー電池端子",
      [6.2, 5.1, 5.3], [-10.9, -36.2, -2.05], [-11, -12, 10], C.caseWhite,
      "A separate battery connector leads to the onboard charging circuit. The battery itself is an accessory.",
      "電池用の端子が基板の充電回路につながっています。電池本体は別売りです。",
      { radius: 0.25, finish: "matte-plastic", windows: row(2, 2, 0, 0, "#916d32", true, 3.5, 0.85) }),
    piece("microsd", "port", "microSD socket", "microSD カード端子",
      [14, 14.2, 2.5], [0, 26, -7.55], [0, 2, -18], metal,
      "The card reader is on the reverse side. It gives a sensor logger local storage when the network is offline.",
      "裏面にはカードスロットがあります。通信が途切れてもセンサーの測定値を手元に記録できます。",
      { opens: "y", radius: 0.32 }),
  ],
};


const aiGuide = "https://www.raspberrypi.com/documentation/accessories/ai-hat-plus.html";
const hatStandard = "https://pip-assets.raspberrypi.com/categories/1215-raspberry-pi-hat/documents/RP-008281-DS-2-hat-plus-specification.pdf";
const hatDrawing = "https://datasheets.raspberrypi.com/ai-hat-plus/raspberry-pi-ai-hat-plus-product-brief.pdf";
const hat2Drawing = "https://pip.raspberrypi.com/documents/RP-009655-MM-raspberry-pi-ai-hat-plus-2-product-brief.pdf";

// Both Raspberry Pi briefs show the same board footprint. The two chip
// footprints differ and the second board adds a separate SDRAM package.
function piHat(second: boolean): Study {
  const drawing = second ? hat2Drawing : hatDrawing;
  const product = second ? "https://www.raspberrypi.com/products/ai-hat-plus-2/" : "https://www.raspberrypi.com/products/ai-hat/";
  const holes: Cutout[] = [
    hole(-29, 24.5, 2.8), hole(29, 24.5, 2.8), hole(-29, -24.5, 2.8), hole(29, -24.5, 2.8),
    hole(-29, -18.6, 3.4), hole(29, 18.6, 3.4),
    // Thin webs keep these two edge clearances closed in the drawing mesh.
    { shape: "rect", offset: [-29.75, 1.75], size: [4.8, 18], radius: 0.85 },
    { shape: "rect", offset: [20, -20], size: [10, 15.6], radius: 0.8 },
  ];
  if (!second) holes.push(hole(-13, -13, 2.7), hole(10, 10.2, 2.7));
  return {
    deviceId: second ? "raspberry-pi-ai-hat-plus-2" : "raspberry-pi-ai-hat-plus",
    name: second ? "Raspberry Pi AI HAT+ 2 · Hailo-10H" : "Raspberry Pi AI HAT+ · Hailo-8",
    shape: "board", orientation: "flat", cornerRadius: 3.5,
    sources: [product, drawing, aiGuide, hatStandard],
    dimensions: {
      w: { value: 65, url: drawing, note: "Width in the product brief’s physical drawing." },
      h: { value: 56.5, url: drawing },
      t: { value: 8, url: drawing, approx: true, note: "Board-only estimate from the PCB and header in the product views. Excludes separate stacking hardware and any heatsink." },
    },
    parts: [
      piece("carrier", "pcb", second ? "AI HAT+ 2 board" : "AI HAT+ board", second ? "AI HAT+ 2 基板" : "AI HAT+ 基板",
        [65, 56.5, 1.6], [0, 0, -2.6], [0, 0, -8], second ? "#087c5f" : "#05775d",
        second ? "This generation pairs an accelerator with dedicated memory. The large rectangular chip beside the processor is the quickest visual clue."
          : "This accelerator uses the Raspberry Pi 5 host’s memory. The first-generation board has a single large square processor.",
        second ? "この世代は演算用チップと専用メモリを組み合わせています。プロセッサーの横にある大きな長方形のチップが目印です。"
          : "初代の基板には大きな正方形のプロセッサーが 1 個あり、メモリは Raspberry Pi 5 本体のものを使います。",
        { radius: 3.5, cutouts: holes }),
      second
        ? piece("hailo-10h", "chip", "Hailo-10H accelerator", "Hailo-10H 推論チップ",
          [15, 15, 2.2], [-5.8, -1.1, -0.7], [-4, 0, 30], "#31353b",
          "The 10H runs supported vision and generative models. Its 40 TOPS rating uses four-bit integers, so precision matters when comparing figures.",
          "10H は画像認識と生成 AI の対応モデルを実行します。公称 40 TOPS は 4 ビット整数での値です。比較するときは演算精度も確認します。",
          { radius: 0.6, windows: row(1, 0, -6, 6, "#a6aab1", false, 0.9, 0.9) })
        : piece("hailo-8", "chip", "Hailo-8 vision accelerator", "Hailo-8 画像認識チップ",
          [17, 17, 2.2], [-1.45, -1.1, -0.7], [0, 1, 30], "#909999",
          "This study shows the 26 TOPS Hailo-8 version. The other AI HAT+ uses a Hailo-8L rated at 13 TOPS. Both accelerate vision tasks such as object detection.",
          "図は 26 TOPS の Hailo-8 版です。もう一方は 13 TOPS の Hailo-8L 版で、どちらも物体検出などの画像処理を高速化します。",
          { finish: "metal", radius: 0.8, windows: row(1, 0, -6.9, 6.9, "#54595b", false, 0.8, 0.8) }),
      ...(second ? [piece("sdram", "chip", "8 GB onboard SDRAM", "専用メモリ 8 GB",
        [10, 14.6, 1.8], [10.2, -1.1, -0.9], [13, 0, 21], "#262a30",
        "Dedicated memory holds model data close to the accelerator. It gives supported language models working space separate from the Pi’s main memory.",
        "推論チップの近くにモデルのデータを置きます。対応する言語モデルは Raspberry Pi 本体のメモリとは別の作業領域を使えます。",
        { radius: 0.32, windows: row(1, 0, -3.65, 6, "#7d8084", false, 0.65, 0.65) })] : []),
      piece("gpio", "port", "40-pin GPIO header", "40 極 GPIO 端子",
        [50.6, 4.8, 4.4], [0, 24.5, 0.4], [0, 11, 10], dark,
        "The long header carries board-identification signals. The accelerator’s high-speed data travels through a separate ribbon cable.",
        "長い端子列には基板を識別するための信号が通ります。推論用の高速データは別のフラットケーブルを通ります。",
        { radius: 0.2, finish: "matte-plastic" }),
      piece("identity", "chip", "Board ID EEPROM", "基板識別用 EEPROM",
        [4.8, 3.8, 1.15], [10.6, 17, -1.225], [9, 6, 16], C.chip,
        "The HAT+ specification defines an identification memory. The host reads it at startup to identify the add-on.",
        "HAT+ 規格で定められた識別用メモリです。本体は起動時にこの情報を読み、拡張基板の種類を判別します。",
        { radius: 0.22, windows: row(1, 0, -1.7, 1.15, "#757b7d", false, 0.5, 0.5) }),
      piece("pcie", "port", "PCIe ribbon socket", "PCIe フラットケーブル端子",
        [5.2, 14.4, 2.5], [-24.6, 1.75, -0.55], [-10, 2, 12], "#f0e9d9",
        "The small white socket connects the accelerator to the Raspberry Pi 5 PCIe interface. It sits beside the cutout in the board.",
        "白い小型端子が推論チップと Raspberry Pi 5 の PCIe インターフェースをつなぎます。基板の切り欠きが目印です。",
        { radius: 0.32, finish: "matte-plastic", windows: row(1, 0, 1.5, 0, dark, false, 1.15, 12.8) }),
      piece("ribbon", "cable", "PCIe ribbon end", "PCIe ケーブルの端部",
        [5.3, 10.4, 0.32], [-29.85, 1.75, -0.9], [-20, 0, 6], "#be651c",
        "Only the board end of the ribbon is shown. The host sends work and receives inference results over this link.",
        "図はケーブルの基板側の端だけを示します。この経路で本体が処理を依頼し、推論結果を受け取ります。",
        { radius: 0.12, finish: "matte-plastic", windows: row(10, 0.95, 0, 0, "#e7a949", true, 4.8, 0.28) }),
      piece("supply", "chip", "Power conversion group", "電源変換回路",
        [5.5, 4.5, 1.35], [-11.5, -19.2, -1.125], [-8, -9, 12], C.chip,
        "Local power circuitry supplies the accelerator. These small components are grouped by function in this view.",
        "基板上で推論チップに必要な電源を作ります。複数の小さな部品を役割ごとにまとめて表示しています。",
        { radius: 0.28 }),
      piece("inductor", "chip", "Supply inductor", "電源用コイル",
        [4.7, 4.7, 2.9], [-4.6, -19.2, -0.35], [2, -11, 17], "#626566",
        "An inductor stores energy in a magnetic field during voltage conversion. It stands taller than the nearby flat chips.",
        "電圧変換の際に磁界にエネルギーを蓄えます。周囲の薄いチップよりも背の高い部品です。",
        { radius: 0.48, windows: row(1, 0, 0, 0, "#494f50", false, 3.8, 3.8) }),
    ],
  };
}

const hailoDrawing = "https://www.waveshare.com/img/devkit/accBoard/Hailo-8/Hailo-8-details-size.jpg";
const hailoSheet = "https://hailo.ai/hailo-files/hailo-8-m-2-key-m-et-datasheet-en/";
const m2: Study = {
  deviceId: "waveshare-hailo-8-m2",
  name: "Hailo-8 M.2 Key M · 2242",
  shape: "board", orientation: "flat", cornerRadius: 0.27,
  sources: ["https://www.waveshare.com/hailo-8.htm?sku=27841", hailoDrawing, hailoSheet,
    "https://hailo.ai/products/ai-accelerators/hailo-8-m2-ai-acceleration-module/"],
  dimensions: {
    w: { value: 42, url: hailoDrawing, note: "2242 module in landscape orientation, contact edge at right." },
    h: { value: 22, url: hailoDrawing },
    t: { value: 2.626, url: hailoSheet, note: "Hailo-8 Key M ET datasheet, revision 2.5, Table 1. Tolerance ±0.2 mm." },
  },
  parts: [
    piece("board", "pcb", "2242 module board", "2242 サイズの基板",
      [38.2, 22, 0.8], [-1.9, 0, -0.88], [0, 0, -5], "#174e44",
      "The 2242 size code means 22 mm wide and 42 mm long. This view shows the short module, without a host adapter.",
      "2242 は幅 22 mm、長さ 42 mm を示すサイズ表記です。図は変換基板を含まない短いモジュール単体です。",
      { radius: 0.27, cutouts: [hole(-7.6, 7.5, 2.5), hole(11.4, -7.5, 2.5), hole(-17.6, 0, 2.55)],
        windows: [...row(8, 1.45, 3.85, 9.65, gold), ...row(8, 1.45, 3.85, -9.65, gold)] }),
    piece("hailo-8", "chip", "Hailo-8 processor package", "Hailo-8 演算チップ",
      [17.1, 17.1, 1.23], [2.2, 0, 0.135], [0, 0, 11], "#868b86",
      "The processor accelerates neural network inference at up to 26 TOPS with eight-bit integers. This M.2 card processes data rather than storing files.",
      "8 ビット整数演算で最大 26 TOPS の推論を行います。代表的な M.2 接続の記憶装置とは用途が異なり、データの処理を担当します。",
      { radius: 0.8, finish: "metal" }),
    piece("lid", "chip", "Package heat surface", "チップ上面の放熱部",
      [14.85, 14.85, 0.54], [2.2, 0, 1.02], [0, 0, 21], "#d0cabe",
      "Most heat leaves through the top surface. The diagram separates this face to explain heat flow. It is part of the processor package.",
      "熱の多くはチップの上面から逃げます。熱の流れを示すために分けて描いた部分で、実物ではパッケージの一部です。",
      { radius: 0.86, finish: "metal", windows: row(1, 0, 5.9, 5.9, "#787871", false, 0.6, 0.6) }),
    piece("contacts", "port", "PCIe contact bank", "PCIe の接点列",
      [3.8, 15.4, 0.8], [19.1, 2.3, -0.88], [8, 3, 4], "#27534a",
      "The long bank carries differential data signals. Hailo specifies four PCIe Gen 3 lanes for the Key M version.",
      "長い接点列には差動データ信号が通ります。Key M 版は PCIe Gen 3 の 4 レーンに対応します。",
      { radius: 0.12, finish: "pcb", windows: row(29, 0.515, 0.45, 0, gold, true, 2.65, 0.34) }),
    piece("key", "port", "Short contact bank", "切り欠き横の短い接点列",
      [3.8, 2.9, 0.8], [19.1, -8.55, -0.88], [8, -4, 4], "#27534a",
      "The offset gap between the two banks identifies the M key. A matching shape alone does not establish PCIe support.",
      "大小の接点列の間にある切り欠きの位置が M キーの目印です。形が合うだけでは PCIe 対応かどうかはわかりません。",
      { radius: 0.12, finish: "pcb", windows: row(5, 0.53, 0.45, 0, gold, true, 2.65, 0.34) }),
    piece("converter", "chip", "Power conversion group", "電源変換回路",
      [3.7, 3.5, 0.88], [-11.9, -7.4, -0.04], [-7, -5, 8], C.chip,
      "The module receives a 3.3 V supply through the edge connector. The local power components sit at the end opposite the contacts.",
      "基板端の接点から 3.3 V の電源を受け取ります。電源回路の部品は接点列と反対側に集まっています。",
      { radius: 0.21, windows: row(1, 0, -1.15, 1.05, "#71787c", false, 0.45, 0.45) }),
    piece("inductor", "chip", "Converter inductor", "電源変換用コイル",
      [3.5, 3.5, 1.72], [-11.9, -3.15, 0.38], [-9, 1, 13], "#393b39",
      "This raised square stores energy during switching. Its job is part of power conversion, separate from the neural network calculations.",
      "少し背の高い四角い部品は、電源の切り替えに合わせてエネルギーを蓄えます。電圧変換を担う部品です。",
      { radius: 0.48, windows: row(1, 0, 0, 0, "#242822", false, 2.75, 2.75) }),
    piece("passives", "chip", "Supply capacitors", "電源用コンデンサー",
      [7.6, 2.15, 0.82], [-12, 0.6, -0.07], [-8, 5, 10], "#63635c",
      "The small capacitor bank smooths short changes in supply demand. The diagram treats the row as one group.",
      "電流の需要が急に変わるとき、電圧の変動を抑える部品です。図では小型コンデンサーの列をまとめています。",
      { radius: 0.1, windows: row(5, 1.46, 0, 0, "#c0a478", false, 1.05, 1.9) }),
  ],
};

export const studies: Study[] = [devkitC6, devkitS3, devkitV4, uno, poe, piHat(false), piHat(true), m2];
