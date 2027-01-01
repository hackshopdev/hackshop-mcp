import type { BoardModel, ModelPart } from "./types";
import { COLORS as C } from "./palette";
import { outerFor, sourceUrlsFor } from "./sources";

// These diagrams group hardware by function. Envelopes come from the three
// manufacturer drawings. Individual positions and sizes are illustrative,
// including the exploded offsets. Nothing here describes an opening sequence.
function schematic(parts: (Omit<ModelPart, "shape" | "approx"> & { shape?: ModelPart["shape"]; lessonJa: string })[]): ModelPart[] {
  return parts.map((part) => ({ shape: "roundedBox", ...part, approx: true }));
}

const stackId = "m5stack-stackchan";
const stackChan: BoardModel = {
  deviceId: stackId,
  name: "M5Stack StackChan K151",
  outer: { ...outerFor(stackId), shape: "box" },
  orientation: "upright",
  sources: sourceUrlsFor(stackId, [
    "https://docs.m5stack.com/en/StackChan",
    "https://shop.m5stack.com/products/stackchan-kawaii-co-created-open-source-ai-desktop-robot",
  ]),
  parts: schematic([
    {
      id: "display", kind: "screen", name: "2-inch touch LCD", color: C.screenOff,
      size: [40.64, 30.48, 1.6], position: [0, 9, 29.85], explode: [0, 0, 68],
      display: "robot", displayResolution: [320, 240],
      lesson: "The 320 × 240 touch panel gives the robot its face. A tap can serve as input even when audio is off.",
      lessonJa: "320 × 240 のタッチ画面に表情を表示します。音声を使わないときもタップで入力できます。",
    },
    {
      id: "frame", kind: "shell-front", name: "CoreS3 faceplate", color: "#14171c", radius: 3.5,
      size: [52, 52, 1.7], position: [0, 8.25, 29.9], explode: [0, 0, 42],
      cutouts: [{ shape: "rect", size: [41, 31], offset: [0, 0.75] }, { shape: "circle", size: [4.6, 4.6], offset: [0, -20.7] }],
      lesson: "The lower edge of the faceplate is where to look for the camera and microphones.",
      lessonJa: "前面パネルの下端にカメラとマイクがあります。",
    },
    {
      id: "camera", kind: "camera", name: "GC0308 camera", shape: "cylinder", color: C.camera,
      size: [4, 4, 2], position: [0, -12.45, 28.9], explode: [-12, -15, 33],
      lesson: "The small lens below the display belongs to a 640 × 480 camera. Keep it clear when designing a face surround.",
      lessonJa: "画面下の小さなレンズは 640 × 480 のカメラです。フレームを作るときは視野をふさがないようにします。",
    },
    {
      id: "mics", kind: "mic", name: "Dual microphones", color: C.mic,
      size: [28, 2.4, 1], position: [0, -12.45, 26.7], explode: [13, -22, 24],
      windows: [-12, 12].map((x) => ({ size: [1.5, 1.5], offset: [x, 0], color: "#0b0e11" })),
      lesson: "Two microphones feed the ES7210 audio codec. They are shown together here as one sound input.",
      lessonJa: "2 個のマイクから ES7210 に音声を送ります。図では一組の音声入力としてまとめています。",
    },
    {
      id: "core-pcb", kind: "pcb", name: "CoreS3 main board", color: C.pcbBlue,
      size: [49, 48, 1.6], position: [0, 8.25, 21], explode: [0, 0, 4],
      lesson: "CoreS3 connects the screen, camera, audio and motion controls. The separate base also has its own electronics.",
      lessonJa: "CoreS3 は画面、カメラ、音声、動作制御をつなぎます。台座にも専用の回路があります。",
    },
    {
      id: "esp32-s3", kind: "chip", name: "ESP32-S3", color: C.shield,
      size: [11, 11, 2.2], position: [-11, 15, 22.9], explode: [-29, 7, 21],
      lesson: "The ESP32-S3 runs the program that coordinates movement, expressions and sensor input.",
      lessonJa: "ESP32-S3 が動きや表情、センサー入力をまとめて制御します。",
    },
    {
      id: "touch", kind: "sensor", name: "Three touch zones", color: "#83c9c7",
      size: [30, 1, 5], position: [0, 34.75, 8], explode: [0, 22, 0],
      lesson: "Three capacitive areas on top of the head can tell where a touch landed.",
      lessonJa: "頭頂部の静電容量式センサーは、3 か所のどこに触れたかを検出できます。",
    },
    {
      id: "speaker", kind: "speaker", name: "1 W speaker", color: C.speaker, shape: "cylinder",
      size: [14, 14, 4], position: [11, 17, 13], explode: [28, 12, 9],
      lesson: "The speaker plays voices and sounds through an AW88298 audio amplifier.",
      lessonJa: "AW88298 アンプを通して、スピーカーから音声や効果音を再生します。",
    },
    {
      id: "usb-core", kind: "port", name: "CoreS3 USB-C", color: C.connector, opens: "x",
      size: [4, 9, 3.4], position: [-25, 8, 18], explode: [-29, 0, 0],
      lesson: "This side socket belongs to the CoreS3 controller. The base has its own USB-C socket.",
      lessonJa: "側面の端子は CoreS3 側の USB-C です。台座にも別の USB-C 端子があります。",
    },
    {
      id: "battery", kind: "battery", name: "550 mAh battery", color: C.battery,
      size: [32, 20, 7], position: [0, 0, 6], explode: [0, 0, -22],
      lesson: "The rechargeable cell supplies the robot when it is away from USB power.",
      lessonJa: "USB 電源から離れている間は、充電式バッテリーで動作します。",
    },
    {
      id: "tilt-servo", kind: "motor", name: "Tilt servo", color: C.caseDark,
      size: [23, 19, 20], position: [0, -4, -10], explode: [-16, 0, -40],
      lesson: "This feedback servo nods the head. M5Stack specifies a 90° vertical range.",
      lessonJa: "角度を検出できるサーボで頭を上下に動かします。メーカー公表の垂直方向の可動範囲は 90° です。",
    },
    {
      id: "rear", kind: "shell-back", name: "Head housing", color: C.caseLight, radius: 4,
      size: [54, 54, 59.8], position: [0, 8.25, -0.85], explode: [0, 0, -91],
      hollow: { wall: 1.6, floor: "back" },
      lesson: "The head contains the controller and a moving mount. The rear opening and small vents are simplified here.",
      lessonJa: "頭部にはコントローラーと可動部が収まります。背面の開口部や通気孔は簡略化しています。",
    },
    {
      id: "pan-servo", kind: "motor", name: "Pan servo", shape: "cylinder", axis: "y", color: C.caseDark,
      size: [28, 8.5, 28], position: [0, -23, 0], explode: [0, -24, 0],
      lesson: "The second feedback servo turns the head horizontally. It is separate from the tilt drive.",
      lessonJa: "もう一つのサーボで頭を水平方向に回します。上下用とは別の駆動部です。",
    },
    {
      id: "base", kind: "stand", name: "StackChan base", radius: 2, color: "#67696e",
      size: [48, 8, 56], position: [0, -31.25, -2], explode: [0, -48, 0],
      lesson: "The stationary foot supports the moving head. The manufacturer drawing gives the base width as 48 mm.",
      lessonJa: "動く頭部を固定式の台座で支えます。メーカー図面の台座幅は 48 mm です。",
    },
  ]),
};

const cardId = "m5stack-cardputer-adv";
const cardputer: BoardModel = {
  deviceId: cardId,
  name: "M5Stack Cardputer-Adv K132-Adv",
  outer: { ...outerFor(cardId), shape: "box" },
  orientation: "flat",
  sources: sourceUrlsFor(cardId, [
    "https://docs.m5stack.com/en/core/Cardputer-Adv",
    "https://shop.m5stack.com/products/m5stack-cardputer-adv-version-esp32-s3",
  ]),
  parts: schematic([
    {
      id: "keyboard", kind: "button", name: "56-key keyboard", color: C.caseWhite, finish: "matte-plastic", radius: 1,
      size: [83, 32, 1.8], position: [0, -10.5, 5.3], explode: [0, -16, 42],
      keypad: { rows: 4, columns: 14, pitch: [5.82, 6.7], keySize: [3.8, 2.45, 1.2] },
      lesson: "Four rows of 14 keys form one miniature keyboard. Select the deck to move the full set together.",
      lessonJa: "14 列 × 4 行、計 56 個のキーを備えた小型キーボードです。図ではキーと台をまとめて動かせます。",
    },
    {
      id: "panel", kind: "shell-front", name: "Upper control panel", color: C.caseWhite, radius: 1,
      size: [84, 21.5, 1.8], position: [0, 16.25, 5.3], explode: [0, 12, 24],
      lesson: "The upper strip brings the display, the microphone opening and the controller above the keys.",
      lessonJa: "キーの上に画面、マイクの開口部、コントローラーが並びます。",
    },
    {
      id: "display", kind: "screen", name: "1.14-inch IPS display", color: C.screenOff, radius: 0.6,
      size: [25.3, 14.3, 1.5], position: [-9, 16.5, 6.95], explode: [0, 16, 50],
      display: "keypad", displayResolution: [240, 135],
      lesson: "The ST7789V2 panel shows 240 × 135 pixels. A command line or a few large values fit this landscape display.",
      lessonJa: "ST7789V2 液晶は 240 × 135 ピクセルです。横長の表示領域にはコマンドや大きな数値が向いています。",
    },
    {
      id: "esp32-stamp", kind: "chip", name: "StampS3A controller", color: "#d9d6cc", finish: "matte-plastic",
      size: [25.8, 18, 3.6], position: [28.7, 16, 8], explode: [20, 17, 42],
      windows: Array.from({ length: 12 }, (_, i) => ({ size: [1, 2], offset: [-11 + 2 * i, -7], color: "#276687" })),
      lesson: "The exposed StampS3A carries the ESP32-S3FN8 and 8 MB of flash. It runs the application.",
      lessonJa: "露出した StampS3A には ESP32-S3FN8 と 8 MB のフラッシュメモリがあり、アプリを実行します。",
    },
    {
      id: "microphone", kind: "mic", name: "MEMS microphone", color: C.mic, shape: "cylinder",
      size: [2.8, 2.8, 1.6], position: [-35, 12, 5.5], explode: [-18, 5, 38],
      lesson: "The microphone captures sound for the ES8311 codec. Leave its opening clear in a custom enclosure.",
      lessonJa: "マイクの音声を ES8311 コーデックに送ります。ケースを作るときはマイク穴をふさがないようにします。",
    },
    {
      id: "pcb", kind: "pcb", name: "Main board", color: C.pcbDark,
      size: [80, 50, 1.6], position: [0, 0, 1.7], explode: [0, 0, 0],
      lesson: "This board links the keyboard and controller with the audio, motion and expansion circuits.",
      lessonJa: "キーボードとコントローラーを、音声、モーションセンサー、拡張端子の回路につなぎます。",
    },
    {
      id: "imu", kind: "sensor", name: "BMI270 motion sensor", color: C.sensor,
      size: [4, 3, 1], position: [-7, -6, 3], explode: [-8, -15, 16],
      lesson: "The BMI270 provides acceleration and angular velocity. A tilt gesture can work alongside key presses.",
      lessonJa: "BMI270 で加速度と角速度を測れます。キー入力と本体の傾きを組み合わせられます。",
    },
    {
      id: "speaker", kind: "speaker", name: "1 W speaker", shape: "cylinder", color: C.speaker,
      size: [12, 12, 3], position: [33, 12, -0.6], explode: [23, 10, 0],
      lesson: "The 1 W speaker uses an NS4150B amplifier. Plugging headphones into the audio jack disables the amplifier.",
      lessonJa: "1 W スピーカーを NS4150B アンプで駆動します。音声端子にプラグを挿すとアンプは停止します。",
    },
    {
      id: "usb", kind: "port", name: "USB-C port", color: C.connector, opens: "x",
      size: [6, 9, 3.2], position: [39, 17, 3], explode: [30, 8, 16],
      lesson: "The USB-C connection sits on the controller side of the keyboard.",
      lessonJa: "USB-C 端子はキーボードのコントローラー側にあります。",
    },
    {
      id: "grove", kind: "port", name: "HY2.0 expansion port", color: "#d3433c", opens: "x",
      size: [6, 11, 5], position: [-39, 20, 1], explode: [-26, 12, 0],
      lesson: "The four-pin HY2.0 connector accepts compatible external units such as sensors.",
      lessonJa: "4 ピンの HY2.0 端子に対応する外付けセンサーなどを接続できます。",
    },
    {
      id: "microsd", kind: "port", name: "microSD slot", color: C.connector, opens: "y",
      size: [13, 6, 2], position: [-8, 24, -2.2], explode: [0, 18, -8],
      lesson: "A microSD card adds removable storage for logs or media.",
      lessonJa: "microSD カードを使うとログやメディアを取り外し可能な記憶媒体に保存できます。",
    },
    {
      id: "battery", kind: "battery", name: "1500 mAh battery", color: C.battery,
      size: [57, 37, 6], position: [-5, -3, -3], explode: [0, 0, -24],
      lesson: "The built-in 1500 mAh cell powers this handheld away from USB.",
      lessonJa: "内蔵の 1500 mAh バッテリーで USB 電源なしでも動作します。",
    },
    {
      id: "case", kind: "shell-back", name: "Lower housing", color: "#46484c", radius: 2.2,
      size: [84, 54, 14.2], position: [0, 0, -2.7], explode: [0, 0, -56],
      hollow: { wall: 1.6, floor: "back" },
      lesson: "This simplified tray represents the lower case. The fasteners and magnet recesses are omitted.",
      lessonJa: "下部ケースを簡略化して示しています。固定ねじや磁石のくぼみは省略しています。",
    },
  ]),
};

const stopId = "m5stack-stopwatch";
const stopWatch: BoardModel = {
  deviceId: stopId,
  name: "M5Stack StopWatch C152",
  outer: { ...outerFor(stopId), shape: "round" },
  orientation: "upright",
  sources: sourceUrlsFor(stopId, [
    "https://docs.m5stack.com/en/core/StopWatch",
    "https://shop.m5stack.com/products/m5stack-stopwatch-dev-kit-esp32-s3",
  ]),
  parts: schematic([
    {
      id: "glass", kind: "glass", name: "Touch glass", shape: "cylinder", color: C.glass,
      size: [49.7, 49.7, 1], position: [0, 0, 7.25], explode: [0, 0, 60],
      lesson: "The CST820B touch controller reports finger input from the round face.",
      lessonJa: "CST820B コントローラーが円形画面へのタッチを検出します。",
    },
    {
      id: "display", kind: "screen", name: '1.75" round AMOLED', shape: "cylinder", color: C.screenOff,
      size: [44.45, 44.45, 1.3], position: [0, 0, 6.1], explode: [0, 0, 38],
      display: "counter", displayResolution: [466, 466],
      lesson: "The round CO5300-driven AMOLED has 466 × 466 pixels. The count shown here is an example display.",
      lessonJa: "CO5300 で駆動する円形 AMOLED は 466 × 466 ピクセルです。図のカウント表示は一例です。",
    },
    {
      id: "bezel", kind: "shell-front", name: "Display bezel", shape: "cylinder", color: C.caseBlack,
      size: [51.95, 51.95, 1.4], position: [0, 0, 6.05], explode: [0, 0, 23],
      cutouts: [{ shape: "circle", size: [44.8, 44.8] }],
      lesson: "The narrow bezel surrounds the circular panel. The technical drawing gives a 51.95 mm case diameter.",
      lessonJa: "円形パネルの周囲に細いベゼルがあります。メーカー図面でのケース直径は 51.95 mm です。",
    },
    {
      id: "key-a", kind: "button", name: "Programmable key A", color: "#f7ab2d",
      size: [5.5, 2.2, 3.5], position: [-18, 17.9, 0], rotationZ: 45, explode: [-23, 16, 0],
      lesson: "Key A is one of two programmable buttons. A counter project can use this input to add a point.",
      lessonJa: "キー A は 2 個あるプログラム可能なボタンの一つです。カウンターの加算に使えます。",
    },
    {
      id: "key-b", kind: "button", name: "Programmable key B", color: "#2e83d5",
      size: [5.5, 2.2, 3.5], position: [18, 17.9, 0], rotationZ: -45, explode: [23, 16, 0],
      lesson: "Key B is a separate input. It can undo a count without using a touch gesture.",
      lessonJa: "キー B は独立した入力です。画面に触れずにカウントを一つ戻す操作などに割り当てられます。",
    },
    {
      id: "power", kind: "button", name: "Power button", color: "#d34532",
      size: [6.4, 2.6, 3.5], position: [-14.7, -20.65, 0], rotationZ: -35, explode: [-19, -17, 0],
      lesson: "The red power button is distinct from the two programmable keys.",
      lessonJa: "赤い電源ボタンはプログラム可能な 2 個のキーとは別です。",
    },
    {
      id: "usb", kind: "port", name: "USB-C port", color: C.connector, opens: "y",
      size: [9, 5, 3.4], position: [0, -23.45, -0.4], explode: [0, -24, 0],
      lesson: "The USB-C connector sits at the bottom of the case, between the power and expansion controls.",
      lessonJa: "本体下部に USB-C 端子があります。電源ボタンと拡張端子の間です。",
    },
    {
      id: "grove", kind: "port", name: "HY2.0 expansion port", color: "#393b40", opens: "y",
      size: [10, 5, 4.5], position: [14, -18.8, -0.5], rotationZ: 37, explode: [20, -18, 0],
      lesson: "The four-pin expansion socket provides a connection for compatible wired accessories.",
      lessonJa: "4 ピンの拡張端子に対応する有線アクセサリーを接続できます。",
    },
    {
      id: "pcb", kind: "pcb", name: "Main board", shape: "cylinder", color: C.pcbDark,
      size: [46, 46, 1.3], position: [0, 0, 1.5], explode: [0, 0, 0],
      lesson: "The circular board connects the display, motion sensing, audio and buttons. M5Stack documents two hardware revisions.",
      lessonJa: "円形基板で画面、モーションセンサー、音声、ボタンをつなぎます。メーカー資料には 2 種類の基板リビジョンがあります。",
    },
    {
      id: "esp32-s3", kind: "chip", name: "ESP32-S3R8", color: C.chip,
      size: [8, 8, 1.3], position: [-7, 4, 2.8], explode: [-9, 6, 13],
      lesson: "The processor runs the counter or timer. The C152 provides 16 MB of flash and 8 MB of PSRAM.",
      lessonJa: "カウンターやタイマーの処理を行います。C152 は 16 MB のフラッシュメモリと 8 MB の PSRAM を備えます。",
    },
    {
      id: "imu", kind: "sensor", name: "BMI270 motion sensor", color: C.sensor,
      size: [4, 3, 1.2], position: [9, 6, 2.75], explode: [18, 6, 16],
      lesson: "The motion sensor gives a project another way to react, for example to a tilt.",
      lessonJa: "本体の傾きなど、ボタン以外の動きも入力に使えます。",
    },
    {
      id: "haptics", kind: "motor", name: "Vibration motor", shape: "cylinder", color: C.shield,
      size: [8, 8, 2.8], position: [11, -9, -1], explode: [15, -6, -11],
      lesson: "A short vibration can acknowledge an input without requiring the user to watch the screen.",
      lessonJa: "画面を見なくても、短い振動で入力の受け付けを伝えられます。",
    },
    {
      id: "battery", kind: "battery", name: "450 mAh battery", color: C.batteryWrap,
      size: [26, 21, 4], position: [-3, -3, -2.1], explode: [0, 0, -27],
      lesson: "The rechargeable cell supplies power when the USB cable is unplugged.",
      lessonJa: "USB ケーブルを外すと、充電式バッテリーから電力を供給します。",
    },
    {
      id: "speaker", kind: "speaker", name: "1 W speaker", color: C.speaker,
      size: [16, 11, 4], position: [0, 14, -2.2], explode: [0, 16, -18],
      lesson: "A 1 W speaker driven by the AW8737A amplifier can signal a lap or an alarm.",
      lessonJa: "AW8737A アンプで駆動する 1 W スピーカーからラップ音やアラームを出せます。",
    },
    {
      id: "case", kind: "shell-back", name: "Back shell", shape: "cylinder", color: "#25272a",
      size: [51.95, 51.95, 13.1], position: [0, 0, -1.2], explode: [0, 0, -58],
      hollow: { wall: 1.4, floor: "back" },
      lesson: "The back carries expansion contacts and a lanyard opening. The contacts and fasteners are omitted in this simplified shell.",
      lessonJa: "背面には拡張用接点とストラップ穴があります。図では接点や固定ねじを省略しています。",
    },
  ]),
};

export const ANATOMY_MODELS: readonly BoardModel[] = [stackChan, cardputer, stopWatch];
export const ANATOMY_DEVICE_IDS = ANATOMY_MODELS.map((model) => model.deviceId);
