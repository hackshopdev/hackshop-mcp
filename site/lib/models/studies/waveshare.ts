import { COLORS as C } from "../palette";
import type { Study, StudyPart } from "./study";

// Faces look toward +z. The rear component diagrams are mirrored here so
// they read from the back. Part volumes and layer spacing are illustrative.
type V = StudyPart["size"];
type XY = [number, number];
type Kind = StudyPart["kind"];
type Names = [string, string];

function piece(
  id: string, kind: Kind, [name, nameJa]: Names, color: string,
  size: V, position: V, explode: V, [lesson, lessonJa]: Names,
  detail: Partial<StudyPart> = {},
): StudyPart {
  return { id, kind, name, nameJa, color, size, position, explode, lesson, lessonJa, ...detail };
}

function spec(
  model: string, [w, h, t]: V, drawingSuffix: string, mapSuffix: string,
  note: string, depthEstimate?: string, sku = "",
): Pick<Study, "deviceId" | "name" | "dimensions" | "sources"> {
  const product = "https://www.waveshare.com/" + model.toLowerCase() + ".htm" + sku;
  const figures = "https://www.waveshare.com/img/devkit/" + model + "/" + model + "-details-";
  const url = figures + drawingSuffix + ".jpg";
  return {
    deviceId: "waveshare-" + model.toLowerCase().replaceAll(".", "-"),
    name: "Waveshare " + model,
    sources: [product, "https://docs.waveshare.com/" + model, figures + mapSuffix + ".jpg"],
    dimensions: {
      w: { value: w, url, note },
      h: { value: h, url },
      t: depthEstimate
        ? { value: t, url: product, approx: true, note: depthEstimate }
        : { value: t, url },
    },
  };
}

function face(
  [w, h, t]: V, [sw, sh]: XY, resolution: XY, names: Names, lessons: Names,
  radius: number, gap: number, touch: Names | null,
  { round = false, y = 0, display = "status" }: { round?: boolean; y?: number; display?: StudyPart["display"] } = {},
): StudyPart[] {
  const shape = round ? "cylinder" : "roundedBox";
  const glass = touch ? ["Capacitive touch glass", "静電容量式タッチガラス"] as Names : ["Display rim", "液晶の外枠"] as Names;
  const rim: Names = touch ?? [
    "The narrow rim surrounds the LCD. This model uses physical buttons for input.",
    "液晶を囲む細い枠です。この機種では本体のボタンで操作します。",
  ];
  return [
    piece("front", "glass", glass, C.glass,
      [w, h, 0.65], [0, 0, t / 2 - 0.325], [0, 0, gap * 2], rim,
      { shape, radius, cutouts: [{ shape: round ? "circle" : "rect", size: [sw - 0.2, sh - 0.2], offset: [0, y], radius: 1.2 }] }),
    piece("display", "screen", names, C.screenOff,
      [sw, sh, 1.3], [0, y, t / 2 - 1.32], [0, 0, gap], lessons,
      { shape, radius: 1, display, displayResolution: resolution }),
  ];
}

function memory(position: V, explode: V, size: V, open: "x" | "y", lesson: Names) {
  return piece("card-slot", "port", ["microSD slot", "microSDカードスロット"], C.connector,
    size, position, explode, lesson, { opens: open, radius: 0.4 });
}

function usb(
  id: string, names: Names, position: V, explode: V, open: "x" | "y", lessons: Names,
) {
  return piece(id, "port", names, C.connector, open === "x" ? [6.8, 8.8, 3.1] : [8.8, 6.8, 3.1],
    position, explode, lessons, { opens: open, radius: 0.8 });
}

function chip(id: string, names: Names, size: V, pos: V, delta: V, lesson: Names, shield = false) {
  return piece(id, "chip", names, shield ? C.shield : C.chip, size, pos, delta, lesson,
    { finish: shield ? "metal" : "chip", radius: 0.45 });
}

function socketArray(rows: number, cols: number, pitch: number): NonNullable<StudyPart["cutouts"]> {
  return Array.from({ length: rows * cols }, (_, i) => ({
    shape: "rect",
    size: [1.25, 1.25],
    radius: 0.15,
    offset: [(i % cols - (cols - 1) / 2) * pitch, (Math.floor(i / cols) - (rows - 1) / 2) * pitch],
  }));
}

const c6Size: V = [20.32, 36.37, 8];
const c6: Study = {
  ...spec("ESP32-C6-LCD-1.47", c6Size, "size", "inter",
    "Portrait PCB outline. Small button and USB overhangs are omitted.",
    "Estimated depth for the headerless board, acrylic spacer, LCD and USB socket. The manufacturer drawing gives only the PCB outline."),
  orientation: "flat", shape: "board", cornerRadius: 2,
  parts: [
    ...face(c6Size, [15.9, 29.6], [172, 320],
      ["1.47-inch LCD", "1.47インチ液晶"],
      ["The ST7789 draws 172 × 320 pixels. A tall status column leaves space for one large reading.",
       "ST7789が172×320画素の表示を制御します。縦長の画面に大きな測定値と状態表示を並べられます。"],
      2, 11, null),
    piece("light-guide", "shell-front", ["Acrylic spacer", "アクリル製スペーサー"], "#cae4e5",
      [19.7, 35.8, 1.4], [0, 0, 1.25], [0, 0, 5],
      ["The clear layer carries the RGB indicator’s light to the edge of the display.",
       "透明な層がRGBランプの光を画面の縁まで導きます。"],
      { finish: "glass", radius: 1.8, cutouts: [{ shape: "rect", size: [13.4, 26], radius: 1.2 }] }),
    piece("rgb", "led", ["RGB indicator", "RGB表示灯"], "#72d4dc",
      [2.4, 2.4, 0.8], [0, 10.5, 0.9], [-11, 9, 8],
      ["A color change can signal a state even when you can only see the board from the side.",
       "基板を横からしか見られないときも、発光色の変化で状態を知らせられます。"],
      { glow: "#56ced8" }),
    piece("board", "pcb", ["C6 circuit board", "C6制御基板"], C.pcbBlack,
      [20.32, 36.37, 1.2], [0, 0, -0.15], [0, 0, -1],
      ["The long edges carry two rows of pads at 2.54 mm pitch. This view shows the version without pin headers.",
       "長辺に沿って2.54mm間隔の端子が2列に並びます。図はピンヘッダーなしのモデルです。"],
      { radius: 2, cutouts: [
        ...[-8.89, 8.89].flatMap(x => Array.from({ length: 9 }, (_, i) =>
          ({ shape: "circle" as const, size: [1, 1] as XY, offset: [x, 13.45 - 2.54 * i] as XY }))),
        ...[-1, 1].flatMap(sign => [
          { shape: "circle" as const, size: [2, 2] as XY, offset: [sign * 6.64, 16.2] as XY },
          { shape: "circle" as const, size: [2, 2] as XY, offset: [sign * 8.16, -15.78] as XY },
        ]),
      ] }),
    chip("esp32-c6", ["ESP32-C6FH4", "ESP32-C6FH4 制御チップ"],
      [5.5, 5.5, 0.95], [0, 7, -1.3], [-9, 10, -12],
      ["The C6 runs the interface and handles Wi-Fi 6 on 2.4 GHz. Its 4 MB of flash also holds the program.",
       "C6は画面の制御と2.4GHz帯のWi-Fi 6通信を担当します。プログラムは4MBのフラッシュメモリに保存します。"]),
    piece("antenna", "antenna", ["Ceramic antenna", "セラミックアンテナ"], "#bc5240",
      [6.2, 1.6, 1.3], [0, 16.9, -1.5], [0, 15, -6],
      ["The ceramic element at the short end gives the board a built-in antenna for wireless communication.",
       "短辺にあるセラミック素子が無線通信用のアンテナです。"]),
    memory([0, -7.05, -1.55], [13, -3, -10], [12.3, 5.7, 1.45], "x",
      ["Waveshare labels this TF. A microSD card can hold pictures separately from the program.",
       "メーカーの表記はTFです。画像をプログラムとは別にmicroSDカードへ保存できます。"]),
    usb("usb-c", ["USB-C", "USB-C端子"], [0, -14.65, -2.4], [0, -15, -10], "y",
      ["The full-speed USB interface carries data between the small display board and a host computer.",
       "フルスピードUSBで表示基板とパソコンの間のデータをやり取りします。"]),
    piece("boot", "button", ["BOOT key", "BOOTボタン"], C.caseWhite,
      [2.7, 4.3, 1.8], [8.65, -11.2, -1.7], [11, -8, -5],
      ["One of two edge buttons, BOOT gives the board a physical control beside the display.",
       "側面に並ぶ2つのボタンのうち、BOOTは画面のそばで使える物理ボタンです。"]),
    piece("reset", "button", ["Reset key", "リセットボタン"], C.caseWhite,
      [2.7, 4.3, 1.8], [-8.65, -11.2, -1.7], [-11, -8, -5],
      ["The separate reset switch restarts the controller independently of the screen.",
       "リセットスイッチは画面の状態にかかわらずコントローラーを再起動します。"]),
  ],
};

const amoledSize: V = [48.96, 48.96, 10.4];
const amoled: Study = {
  ...spec("ESP32-S3-Touch-AMOLED-1.75", amoledSize, "size", "intro",
    "Standard module without the protective case. The glass is 48.96 mm in diameter and the active circle is 43.76 mm."),
  shape: "round", orientation: "upright",
  parts: [
    ...face(amoledSize, [43.76, 43.76], [466, 466],
      ["Round AMOLED", "円形有機EL画面"],
      ["The CO5300 drives a 466 × 466 image. Keep important labels inside the circle because the corners are outside the visible area.",
       "CO5300が466×466画素の表示を制御します。四隅は見えないため、大事な表示は円の内側に収めます。"],
      0, 14, ["The CST9217 reports a finger’s position on the round surface separately from the display controller.",
              "CST9217は表示用チップとは別に円形画面のタッチ位置を読み取ります。"],
      { round: true, display: "avatar" }),
    piece("round-board", "pcb", ["Circular S3 board", "S3円形基板"], C.pcbBlue,
      [46, 46, 1.5], [0, 0, -0.95], [0, 0, -2],
      ["The 46 mm board sits inside the glass outline. This study shows the standard module without a GPS receiver or case.",
       "直径46mmの基板は前面ガラスの輪郭内に収まります。図はGPS受信機とケースが付かない標準モデルです。"],
      { shape: "cylinder", cutouts: [[0, 20.5], [-13.75, -14.7], [13.75, -14.7]].map(([x, y]) =>
        ({ shape: "circle", size: [2, 2], offset: [x, y] })) }),
    chip("esp32-s3", ["ESP32-S3R8", "ESP32-S3R8 制御チップ"],
      [7.2, 7.2, 1.1], [8, 1, -2.35], [13, 2, -14],
      ["The dual-core S3 combines 8 MB of PSRAM with 16 MB of external flash on this version.",
       "このモデルはデュアルコアのS3に8MBのPSRAMと16MBの外部フラッシュメモリを組み合わせています。"]),
    piece("motion", "sensor", ["Six-axis IMU", "6軸慣性センサー"], "#48545c",
      [3.2, 3.2, 1.2], [1, -2, -2.4], [2, 2, -18],
      ["The QMI8658 measures acceleration and rotation, so a gesture can change what the dial shows.",
       "QMI8658は加速度と回転を計測します。手を傾けて文字盤の表示を切り替える用途に使えます。"]),
    chip("rtc", ["Real-time clock", "リアルタイムクロック"],
      [3.4, 3, 1.1], [8, -8, -2.35], [9, -8, -10],
      ["The PCF85063 keeps calendar time for a clock face or scheduled update.",
       "PCF85063が時刻と日付を管理し、時計表示や定時更新に使えます。"]),
    chip("power", ["Power manager", "電源管理チップ"],
      [5, 5, 1.1], [-7.6, -1.5, -2.35], [-8, -5, -14],
      ["The AXP2101 manages the power used by the display and the other circuits.",
       "AXP2101は画面や各回路に供給する電力を管理します。"]),
    ...([-1, 1] as const).map(sign => piece(sign > 0 ? "upper-mic" : "lower-mic", "mic",
      sign > 0 ? ["Upper microphone", "上側のマイク"] : ["Lower microphone", "下側のマイク"], C.aluminum,
      [3.4, 3.4, 1.2], [-16, sign * 10, -2.4], [-11, sign * 11, -9],
      sign > 0
        ? ["One of two microphones captures sound near the upper arc of the board.",
           "2つあるマイクのうち、基板の上側にあるマイクが周囲の音を拾います。"]
        : ["The second microphone supplies another sound input for the board’s audio processing.",
           "もう一方のマイクは音声処理に使う2系統目の入力です。"],
      { shape: "cylinder", finish: "metal" })),
    chip("echo", ["ES7210 audio input", "ES7210 音声入力チップ"],
      [4.4, 4.4, 1], [-7, 6, -2.3], [-3, 12, -10],
      ["The ES7210 contributes to microphone capture and the board’s echo cancellation circuitry.",
       "ES7210はマイクの音声取り込みとエコー低減回路に使われます。"]),
    piece("speaker-header", "port", ["Speaker socket", "スピーカー端子"], C.caseWhite,
      [6.9, 3.7, 2.9], [6.2, 16.3, -3.2], [8, 14, -7],
      ["The two-pin socket provides audio output for a separate speaker.",
       "2ピンの端子から別体のスピーカーへ音声を出力できます。"], { opens: "y" }),
    usb("usb-c", ["USB-C", "USB-C端子"], [-19.5, 0, -3.35], [-17, 0, -6], "x",
      ["The side connector gives the S3 a USB link while leaving the round display clear.",
       "側面にUSB端子があるため、円形の表示面をふさがずにS3と通信できます。"]),
    piece("expansion", "port", ["Eight-pin header", "8ピン拡張端子"], C.header,
      [20.5, 3, 3.4], [0, -18, -3.45], [0, -15, -10],
      ["The expansion contacts are spaced 2.54 mm apart along the lower edge.",
       "下辺には2.54mm間隔で拡張端子が並んでいます。"],
      { opens: "z", cutouts: socketArray(1, 8, 2.54) }),
  ],
};

const sevenSize: V = [192.96, 110.76, 15];
const seven: Study = {
  ...spec("ESP32-S3-Touch-LCD-7", sevenSize, "size-2", "intro",
    "Touch version, SKU 27078. The smaller 164 × 97 mm outline belongs to the separate non-touch product.",
    "Depth is an illustration estimate allowing for the LCD, its carrier and the mounted controller. The manufacturer specifies the front outline only.", "?sku=27078"),
  shape: "board", orientation: "upright", cornerRadius: 5,
  parts: [
    ...face(sevenSize, [154.88, 86.72], [800, 480],
      ["Seven-inch LCD", "7インチ液晶"],
      ["The original seven-inch touch model has 800 × 480 pixels. The wide face leaves room for a dashboard with several readings.",
       "初代の7インチタッチモデルは800×480画素です。横長の画面に複数の計測値を並べられます。"],
      5, 32, ["The capacitive panel reports up to five touches. The black border extends beyond the area that shows pixels.",
              "静電容量式パネルは最大5点のタッチに対応します。黒い縁は表示領域よりも外側まで広がっています。"]),
    piece("carrier", "shell-back", ["Panel backing", "液晶の背面プレート"], C.aluminum,
      [165.72, 97.6, 3.7], [0, 0, 3.6], [0, 0, 14],
      ["The back of the panel spans a larger area than the controller board. Four outer mounting positions belong to the display assembly.",
       "液晶の背面は制御基板よりも広く、外側の4か所が表示部の取り付け位置です。"],
      { finish: "metal", radius: 1, cutouts: [-1, 1].flatMap(x => [-1, 1].map(y =>
        ({ shape: "circle" as const, size: [3, 3] as XY, offset: [x * 63.1, y * 32.825] as XY }))) }),
    piece("controller", "pcb", ["S3 controller board", "S3制御基板"], C.pcbBlue,
      [108, 74, 1.6], [4, -9, 0.7], [0, 0, -3],
      ["The controller groups display, storage and peripheral ports on a board behind the panel.",
       "背面の制御基板に画面、ストレージ、周辺機器の端子をまとめています。"],
      { radius: 1, cutouts: [-1, 1].flatMap(x => [-1, 1].map(y =>
        ({ shape: "circle" as const, size: [2.5, 2.5] as XY, offset: [x * 29, y * 24.5] as XY }))) }),
    chip("esp32-s3", ["ESP32-S3 module", "ESP32-S3モジュール"],
      [18, 21, 3.4], [46, -34, -1.95], [24, -15, -17],
      ["The S3 runs the interface with 8 MB of PSRAM for working data and 16 MB of flash for stored code and assets.",
       "S3は作業用の8MBのPSRAMと、プログラムや素材を保存する16MBのフラッシュメモリを使います。"], true),
    piece("lcd-ribbon", "cable", ["LCD ribbon", "液晶用フレキケーブル"], "#ce822d",
      [31, 29, 0.8], [4, -8, -0.6], [0, -1, -16],
      ["The wide flex carries picture data between the controller and the LCD.",
       "幅の広いフレキケーブルが制御基板と液晶の間で画像データを伝えます。"]),
    piece("touch-ribbon", "port", ["Touch connector", "タッチ信号用コネクター"], C.caseWhite,
      [9, 5, 2.2], [1, 14, -1.35], [-5, 20, -12],
      ["Finger positions reach the board through a smaller, separate connector.",
       "タッチ位置の信号は表示用とは別の小さなコネクターを通ります。"], { opens: "z" }),
    memory([39, 20, -1.2], [18, 20, -13], [15, 15, 2], "y",
      ["A removable card can hold larger collections of images for the dashboard.",
       "ダッシュボード用の画像をまとめて着脱式のカードに保存できます。"]),
    usb("usb-native", ["Native USB-C", "本体のUSB-C端子"], [54.6, -10, -1.8], [31, -5, -9], "x",
      ["This connector reaches the S3’s native USB interface.",
       "この端子はS3内蔵のUSBインターフェースに通じています。"]),
    usb("usb-uart", ["USB to UART", "USBシリアル変換端子"], [54.6, 5, -1.8], [29, 8, -9], "x",
      ["The second USB-C socket carries serial traffic through a USB-to-UART bridge.",
       "もう一つのUSB-C端子は変換回路を介してシリアル通信を行います。"]),
    ...(["sensor", "can", "i2c", "rs485"] as const).map((id, i) => piece(id, "port",
      ([["Sensor header", "センサー端子"], ["CAN header", "CAN通信端子"], ["I²C header", "I²C通信端子"],
        ["RS-485 header", "RS-485通信端子"]] as Names[])[i], C.caseWhite,
      [7.8, 8.3, 5.9], [-46, 16 - i * 9.3, -3.2], [-29, 20 - i * 12, -9],
      ([
        ["The sensor socket gives a dashboard a place to receive an external measurement.", "外部で測った値を取り込むためのセンサー用端子です。"],
        ["CAN carries messages from controllers on a shared bus.", "CANは同じバスを使う制御機器どうしでメッセージを運びます。"],
        ["The I²C connector is for peripherals such as a nearby sensor.", "I²C端子は近くにあるセンサーなどの周辺機器との通信に使います。"],
        ["RS-485 is a serial interface commonly used by instruments and control panels.", "RS-485は計測器や操作パネルによく使われるシリアルインターフェースです。"],
      ] as Names[])[i], { opens: "x" })),
  ],
};

const industrialSize: V = [112.4, 75.1, 18];
const industrial: Study = {
  ...spec("ESP32-S3-Touch-LCD-4.3B", industrialSize, "size-1", "intro",
    "Bare 4.3B, SKU 27848. The drawing gives 18.00 mm overall depth at the terminal block.", undefined, "?sku=27848"),
  shape: "board", orientation: "upright", cornerRadius: 4,
  parts: [
    ...face(industrialSize, [95.54, 54.36], [800, 480],
      ["4.3-inch LCD", "4.3インチ液晶"],
      ["This panel fits 800 × 480 pixels into a 4.3-inch diagonal. A few large controls are easier to read at arm’s length.",
       "4.3インチの画面に800×480画素を表示します。腕を伸ばした位置から使う操作部は大きめにすると見やすくなります。"],
      4, 23, ["The 4.3B tracks up to five touches. The visible area sits slightly above the center of the glass.",
              "4.3Bは最大5点のタッチを検出します。表示領域はガラスの中心より少し上にあります。"], { y: 1.94 }),
    piece("panel-back", "shell-back", ["LCD backplate", "液晶背面プレート"], C.aluminum,
      [104, 68, 2.2], [0, 0, 5.85], [0, 0, 10],
      ["The backplate spans the display. The terminal block reaches farther back than this layer.",
       "背面プレートは液晶の裏側を覆います。端子台はこの層よりも後ろに突き出します。"], { finish: "metal" }),
    piece("interface-board", "pcb", ["4.3B controller board", "4.3B制御基板"], C.pcbBlue,
      [104, 56, 1.5], [0, 5.4, 0.15], [0, 0, -3],
      ["The blue board groups the touch interface, communications and isolated digital I/O.",
       "青い基板上にタッチ入力、通信、絶縁されたデジタル入出力の各回路を載せています。"],
      { radius: 1.1, cutouts: [-1, 1].flatMap(x => [-1, 1].map(y =>
        ({ shape: "circle" as const, size: [2.6, 2.6] as XY, offset: [x * 46, y * 25] as XY }))) }),
    chip("esp32-s3", ["ESP32-S3-WROOM-1", "ESP32-S3-WROOM-1モジュール"],
      [18, 24, 3.2], [25.3, 20.4, -2.3], [15, 18, -19],
      ["Waveshare specifies the N16R8 module, with 16 MB of flash and 8 MB of PSRAM.",
       "N16R8モジュールには16MBのフラッシュメモリと8MBのPSRAMが搭載されています。"], true),
    piece("terminals", "port", ["Sixteen-position terminal block", "16極端子台"], "#70af4d",
      [58.5, 18, 8.4], [0, -27, -4.8], [0, -23, -19],
      ["The green block groups power, I²C, CAN, RS-485 and digital I/O. Its 16 positions account for most of the width along this edge.",
       "緑の端子台には電源、I²C、CAN、RS-485、デジタル入出力がまとまっています。下辺に沿って16極が並びます。"],
      { opens: "y", radius: 0.45, windows: Array.from({ length: 16 }, (_, i) =>
        ({ size: [2.5, 2.5], offset: [(i - 7.5) * 3.5, -4], color: "#324729" })) }),
    piece("isolators", "sensor", ["Optical isolators", "フォトカプラ"], C.chip,
      [21, 6.5, 3.2], [4, -5.5, -2.4], [6, -3, -21],
      ["Optocouplers pass digital signals across an electrical isolation barrier using light.",
       "フォトカプラは光を使い、電気的に絶縁した回路の間でデジタル信号を伝えます。"],
      { finish: "chip", windows: [-7.5, -2.5, 2.5, 7.5].map(x =>
        ({ size: [2.7, 4], offset: [x, 0], color: "#495059" })) }),
    piece("rtc-holder", "port", ["RTC cell holder", "時計用電池ホルダー"], C.connector,
      [10, 10, 2.4], [-43.5, 2, -2], [-18, 4, -12],
      ["The round holder accepts a CR927 cell to support the real-time clock. The drawing shows the holder alone.",
       "丸いホルダーはリアルタイムクロック用のCR927に対応します。図はホルダーだけを示しています。"],
      { shape: "cylinder", finish: "metal", hollow: { wall: 0.6, floor: "front" }, opens: "z" }),
    memory([44.5, 15.7, -1.8], [20, 10, -12], [14.5, 14, 2], "x",
      ["The TF slot provides removable storage for screen graphics and local data.",
       "TFスロットには画面素材や記録データを保存するカードが入ります。"]),
    usb("usb-c", ["USB-C", "USB-C端子"], [48.5, -0.8, -2.2], [19, -5, -12], "x",
      ["The USB connector sits separately from the long row of industrial terminals.",
       "USB端子は長い産業用端子台とは別に側面にあります。"]),
    piece("display-link", "port", ["LCD connector", "液晶コネクター"], C.caseWhite,
      [24, 6, 2], [-25, -5, -1.8], [-8, -4, -19],
      ["The display ribbon ends at this wide connector. A smaller connector handles touch data.",
       "液晶のフレキケーブルはこの幅広の端子につながります。タッチ信号は小さい方の端子が担当します。"], { opens: "z" }),
    piece("touch-link", "port", ["Touch connector", "タッチ入力端子"], C.caseWhite,
      [9, 6, 2], [35.5, -12, -1.8], [18, -10, -15],
      ["The touch controller reports contact positions over I²C.",
       "タッチコントローラーは指が触れた位置をI²Cで伝えます。"], { opens: "z" }),
  ],
};

const largeP4Size: V = [66.8, 114.4, 13];
const largeP4: Study = {
  ...spec("ESP32-P4-WIFI6-Touch-LCD-4.3", largeP4Size, "size", "intro",
    "Portrait orientation of the 114.40 × 66.80 mm front panel. Base model with camera socket only.",
    "Illustrative depth for the panel, board and expansion header. Waveshare gives their plan dimensions without a side measurement."),
  shape: "board", orientation: "upright", cornerRadius: 2,
  parts: [
    ...face(largeP4Size, [56.96, 94.4], [480, 800],
      ["4.3-inch IPS LCD", "4.3インチIPS液晶"],
      ["The ST7701 drives this 480 × 800 portrait panel over a two-lane MIPI DSI link.",
       "ST7701が2レーンのMIPI DSI接続で縦長の480×800画素パネルを制御します。"],
      2, 21, ["The GT911 controller senses up to five fingers independently of the picture data sent to the LCD.",
              "GT911は液晶に送る画像データとは別に、最大5本の指の位置を検出します。"]),
    piece("panel-back", "shell-back", ["LCD backing", "液晶背面板"], C.caseLight,
      [64.1, 112, 1.5], [0, 0, 3.75], [0, 0, 11],
      ["The display extends beyond the controller board. The glass outline determines the overall footprint.",
       "表示部は制御基板の外側まで広がり、正面から見た外形はガラスの寸法で決まります。"], { finish: "metal" }),
    piece("p4-board", "pcb", ["P4 development board", "P4開発基板"], C.pcbBlue,
      [60, 102.5, 1.6], [0, 2.85, 1.15], [0, 0, -2],
      ["The 60 × 102.5 mm controller board carries two processors, separate image interfaces and audio circuitry.",
       "60×102.5mmの制御基板に2つのプロセッサー、映像用の各端子、音声回路を載せています。"],
      { radius: 1, cutouts: [-1, 1].flatMap(x => [-1, 1].map(y =>
        ({ shape: "circle" as const, size: [3, 3] as XY, offset: [x * 25, y * 46] as XY }))) }),
    chip("p4-core", ["ESP32-P4-Core", "ESP32-P4コアモジュール"],
      [17, 22, 3], [0, -7, -1.3], [0, 0, -24],
      ["The P4 runs image processing and the display. The core module combines 32 MB of PSRAM with 32 MB of flash.",
       "P4が画像処理と表示を担当します。コアモジュールは32MBのPSRAMと32MBのフラッシュメモリを備えます。"], true),
    chip("c6-mini", ["ESP32-C6-MINI-1", "ESP32-C6-MINI-1通信モジュール"],
      [14, 17, 2.8], [-14.8, -38, -1.2], [-16, -18, -14],
      ["The C6 module provides Wi-Fi 6 and Bluetooth LE for the P4 over an SDIO link.",
       "C6モジュールがWi-Fi 6とBluetooth LEを担当し、SDIOでP4と通信します。"], true),
    piece("expansion", "port", ["40-pin expansion header", "40ピン拡張端子"], C.header,
      [5.3, 51, 6.7], [25.3, -3, -3.15], [24, -1, -10],
      ["Two rows of 20 contacts expose expansion signals. Waveshare specifies compatibility with selected Raspberry Pi HATs.",
       "20ピンずつ2列に並ぶ拡張端子です。メーカーは一部のRaspberry Pi用HATへの対応を案内しています。"],
      { opens: "z", radius: 0.3, cutouts: socketArray(20, 2, 2.54) }),
    piece("csi", "port", ["Camera input", "カメラ入力端子"], C.caseWhite,
      [12, 4, 1.9], [0, -23.5, -0.8], [1, -18, -11],
      ["The MIPI CSI connector accepts camera data. The OV5647 camera is an option on the separate camera bundle.",
       "MIPI CSI端子はカメラ映像の入力用です。OV5647カメラはカメラ付きセットに付属します。"], { opens: "z" }),
    piece("dsi", "port", ["Display output", "液晶出力端子"], C.caseWhite,
      [19.2, 5, 2], [-1, 11, -0.85], [0, 13, -15],
      ["This MIPI DSI connector sends the finished picture to the LCD.",
       "MIPI DSI端子から描画済みの画像を液晶へ送ります。"], { opens: "z" }),
    chip("audio", ["ES8311 codec", "ES8311音声コーデック"],
      [5, 5, 1.3], [-17.8, -19, -0.45], [-15, -9, -15],
      ["The codec converts between digital audio and analog signals for capture and playback.",
       "音声の取り込みや再生に使うデジタル信号とアナログ信号を相互に変換します。"]),
    ...([-1, 1] as const).map(side => piece(side < 0 ? "mic-a" : "mic-b", "mic",
      side < 0 ? ["First microphone", "第1マイク"] : ["Second microphone", "第2マイク"], C.mic,
      [3, 3, 1.5], [side * 20.5, 41.5, -0.6], [side * 17, 13, -13],
      side < 0
        ? ["The first microphone captures one channel of the two-microphone array.", "2つのマイクのうち一方の音声を取り込みます。"]
        : ["A second pickup provides a separate signal for the audio input circuit.", "もう一方のマイクは音声入力回路に別の信号を送ります。"],
      { shape: "cylinder" })),
    usb("usb-otg", ["High-speed USB OTG", "高速USB OTG端子"], [8.5, 50.4, -1.35], [10, 21, -11], "y",
      ["One USB-C port supplies the P4’s high-speed USB OTG interface.",
       "一方のUSB-C端子でP4の高速USB OTG機能を使えます。"]),
    usb("usb-uart", ["USB serial", "USBシリアル端子"], [-8.5, 50.4, -1.35], [-10, 21, -11], "y",
      ["The other port carries serial data through a USB-to-UART converter.",
       "もう一方の端子はUSBとUARTを変換してシリアルデータを運びます。"]),
  ],
};

// Shared external tooling dimensions. The rear-facing camera, USB layout
// and processor arrangement differ between these two 3.5-inch boards.
function pocket(p4: boolean): Study {
  const size: V = [63.67, 95.11, 14.1];
  const model = p4 ? "ESP32-P4-WIFI6-Touch-LCD-3.5" : "ESP32-C5-Touch-LCD-3.5";
  const electronics: StudyPart[] = p4 ? [
    chip("processor", ["ESP32-P4NRW32", "ESP32-P4NRW32プロセッサー"], [11, 11, 1.7], [-15, 24, -0.9], [-18, 10, -19],
      ["The P4 processes images and drives the interface. Its package includes 32 MB of PSRAM for working data.",
       "P4は画像処理と画面表示を担います。作業用のPSRAMを32MB内蔵しています。"]),
    chip("radio", ["ESP32-C6H8", "ESP32-C6H8無線チップ"], [6, 6, 1.3], [18.8, -26, -0.7], [15, -14, -19],
      ["The C6 adds Wi-Fi 6 and Bluetooth LE. The P4 exchanges data with it over SDIO.",
       "C6がWi-Fi 6とBluetooth LEを担当し、P4とはSDIOでデータをやり取りします。"]),
    piece("camera", "camera", ["OV5647 camera", "OV5647カメラ"], C.camera, [8, 8, 5.8], [0, 0, -3.1], [0, 0, -29],
      ["The rear camera captures five-megapixel stills. Its MIPI CSI link is separate from the screen’s SPI bus.",
       "背面のカメラで500万画素の写真を撮れます。映像はMIPI CSIで伝わり、画面用のSPIとは別経路です。"],
      { facing: "back", radius: 1.2 }),
    usb("usb-otg", ["USB OTG", "USB OTG端子"], [-7.5, 37, -1.65], [-12, 23, -13], "y",
      ["This USB-C socket carries high-speed USB 2.0 for the P4.",
       "P4のUSB 2.0ハイスピード通信に使うUSB-C端子です。"]),
    usb("usb-uart", ["USB serial", "USBシリアル端子"], [7.5, 37, -1.65], [12, 23, -13], "y",
      ["The second USB-C socket has a serial bridge. It can carry diagnostic messages while the OTG port is busy.",
       "もう一方のUSB-C端子はシリアル変換用です。OTG端子の使用中も診断メッセージを受け取れます。"]),
  ] : [
    chip("processor", ["ESP32-C5-WROOM-1U", "ESP32-C5-WROOM-1Uモジュール"], [17, 20, 2.6], [-12, 7, -1.35], [-16, 5, -18],
      ["This module runs the interface and handles Wi-Fi on either 2.4 GHz or 5 GHz. It pairs 8 MB of PSRAM with 32 MB of flash.",
       "画面表示と2.4GHz帯・5GHz帯のWi-Fi通信を担うモジュールです。PSRAMは8MB、フラッシュメモリーは32MBです。"], true),
    piece("motion", "sensor", ["QMI8658 motion sensor", "QMI8658モーションセンサー"], C.sensor,
      [3.8, 3.8, 1.2], [2, 7, -0.7], [0, 3, -23],
      ["Three accelerometer axes and three gyroscope axes let a dashboard respond to tilt and rotation.",
       "3軸の加速度と3軸の角速度を測ります。端末の傾きや回転に合わせて表示を変えられます。"]),
    piece("climate", "sensor", ["SHTC3 humidity sensor", "SHTC3温湿度センサー"], C.sensor,
      [3, 3, 1], [13, -4, -0.6], [16, -10, -15],
      ["The SHTC3 measures temperature and relative humidity. Both readings can fit on a single chart.",
       "気温と相対湿度を測ります。2つの値の変化を同じグラフで見比べられます。"]),
    piece("camera-socket", "port", ["Camera socket", "カメラ用コネクター"], C.caseLight,
      [16, 4, 2], [-2, 25, -1.1], [-11, 11, -14],
      ["The base C5 has a socket for a BF3901 sensor. Only the camera bundle includes the camera.",
       "標準モデルにはBF3901用の端子があります。カメラが付属するのはカメラセットのみです。"],
      { opens: "y", radius: 0.4 }),
    usb("usb", ["USB-C", "USB-C端子"], [0, 37, -1.65], [0, 23, -13], "y",
      ["This single USB-C socket carries full-speed USB data and supplies power.",
       "1つのUSB-C端子がUSBフルスピード通信と給電を兼ねます。"]),
  ];
  return {
    ...spec(model, size, "size", "intro",
      "Portrait orientation. The drawing gives a 63.67 × 95.11 mm face, 59.50 × 83.20 mm rear and 14.10 mm total depth."),
    shape: "box", orientation: "upright", cornerRadius: 7.3,
    parts: [
      ...face(size, [48.96, 73.44], [320, 480],
        ["3.5-inch IPS LCD", "3.5インチIPS液晶"],
        ["The ST7796 controller receives pixels over SPI. The panel has 320 columns and 480 rows in portrait.",
         "ST7796がSPIで画素データを受け取ります。縦向きの解像度は横320×縦480ピクセルです。"], 7.3, 22,
        ["The FT6336 reports touch coordinates over I²C. Touch and image data take different paths.",
         "FT6336はタッチ位置をI²Cで伝えます。画面の画像とは別の経路で座標が届きます。"],
        { display: p4 ? "avatar" : "status" }),
      piece("bezel", "shell-front", ["Display frame", "液晶のフレーム"], C.caseBlack,
        [63.67, 95.11, 3.3], [0, 0, 3.35], [0, 0, 10],
        ["The front frame extends past the rear housing. Its rounded corners have a radius of 7.3 mm.",
         "背面ケースよりひと回り大きいフレームです。四隅は半径7.3mmの丸みを帯びています。"],
        { radius: 7.3, hollow: { wall: 2.2, floor: "back" } }),
      piece("rear", "shell-back", ["Rear housing", "背面ケース"], C.caseDark,
        [59.5, 83.2, 8.7], [0, 0, -2.7], [0, 0, -53],
        ["An opening in the back exposes the expansion header. The case is narrower than the front glass.",
         "背面の開口部から拡張端子が見えます。ケースの幅は前面ガラスよりも狭くなっています。"],
        { radius: 5.3, hollow: { wall: 1.1, floor: "back" },
          cutouts: [
            { shape: "rect", size: [6.6, 42], offset: [23, 0], radius: 0.6 },
            { shape: "circle", size: [9.3, 9.3], offset: [0, 0] },
          ] }),
      piece("board", "pcb", ["Main board", "メイン基板"], C.pcbBlue,
        [55, 78, 1.4], [0, 0, 0.75], [0, 0, 1],
        ["The board links the SPI display and I²C touch panel to the processor through separate connectors.",
         "液晶用のSPIとタッチパネル用のI²Cは別々のコネクターから基板上のプロセッサーにつながります。"],
        { radius: 2.4, cutouts: [
          { shape: "rect", size: [25, 31], offset: [2.5, -23], radius: 0.8 },
          ...[-24, 24].flatMap(x => [-36, 36].map(y => ({
            shape: "circle" as const, size: [2.4, 2.4] as XY, offset: [x, y] as XY,
          }))),
        ] }),
      piece("header", "port", ["Expansion socket", "拡張ソケット"], C.header,
        [5.5, 41, 5.8], [23, 0, -2.9], [26, 0, -11],
        ["The two rows bring out general-purpose signals. Adjacent contacts are 2.54 mm apart.",
         "汎用入出力の信号を取り出せる2列のソケットです。隣同士の端子は2.54mm間隔です。"],
        { radius: 0.35, opens: "z", cutouts: socketArray(16, 2, 2.54) }),
      memory([-20.5, -25, -1.1], [-23, -14, -12], [13, 14, 2], "x",
        ["A microSD card can store image assets and logs separately from the program in flash.",
         "画像や記録データをmicroSDカードに保存し、プログラム用のフラッシュメモリーと分けて管理できます。"]),
      chip("audio", ["ES8311 audio codec", "ES8311音声コーデック"], [4.2, 4.2, 1.3], [8, 9, -0.7], [11, 7, -12],
        ["The ES8311 converts microphone audio into digital samples and can convert playback samples back to analog.",
         "マイクが拾った音をデジタル化し、再生時にはデジタル信号をアナログ音声に戻します。"]),
      chip("power", ["AXP2101 power manager", "AXP2101電源管理IC"], [5, 5, 1.3], [15, 26, -0.7], [18, 16, -16],
        ["The AXP2101 manages supply voltages and charging. Battery inclusion depends on the bundle.",
         "電源電圧と充電を管理します。バッテリーの付属有無はセットによって異なります。"]),
      ...electronics,
    ],
  };
}

export const studies: Study[] = [c6, amoled, seven, industrial, largeP4, pocket(true), pocket(false)];
