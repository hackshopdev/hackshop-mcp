import type { Study, StudyPart } from "./study";
import { COLORS as C } from "../palette";

// These are functional studies. A single shape can group several mechanisms.
// Published outer dimensions refer to the pose or accessory state noted below.
const reachySpec = "https://huggingface.co/docs/reachy_mini/en/platforms/reachy_mini/hardware";
const reachyDrawing = "https://media.githubusercontent.com/media/pollen-robotics/reachy_mini/main/docs/assets/reachy_mini_dimensions.png";
const clipSpec = "https://wiki.seeedstudio.com/respeaker_clip/";
const clipDrawing = "https://openelab.com/products/seeed-studio-respeaker-clip-open-wearable-ai-recorder";
const omiCase = "https://docs.omi.me/doc/hardware/consumer/mechanical";
const omiBoard = "https://docs.omi.me/doc/hardware/consumer/electronics";
const omiPendant = "https://www.omi.me/pages/pendant";

const reachy: Study = {
  deviceId: "reachy-mini-wireless",
  name: "Reachy Mini Wireless",
  shape: "box", orientation: "upright",
  dimensions: {
    w: { value: 155, url: reachyDrawing, note: "Width across the stationary base in the manufacturer's front view." },
    h: { value: 440, url: reachyDrawing, note: "The upright drawing shows 300 mm to the head plus 140 mm of raised antennas." },
    t: { value: 155, url: reachyDrawing, note: "Depth in the upright pose. The same drawing gives 200 mm in the folded pose." },
  },
  sources: [
    reachySpec,
    "https://store.pollen-robotics.com/products/reachy-mini-wireless-version",
    "https://media.githubusercontent.com/media/pollen-robotics/reachy_mini/main/docs/assets/reachy_mini_components.png",
    "https://media.githubusercontent.com/media/pollen-robotics/reachy_mini/main/docs/assets/mic_and_camera.png",
  ],
  parts: [
    {
      id: "head-shell", kind: "shell-front", name: "Head shell", nameJa: "頭部カバー",
      size: [144, 90, 94], position: [0, 35, 1], explode: [-53, 12, 77],
      color: "#f1eff0", radius: 28, hollow: { wall: 3, floor: "front" },
      lesson: "The head moves in six ways. It can change position along three axes and rotate about each of them.",
      lessonJa: "頭部は前後・左右・上下に移動でき、各軸を中心に回転もできます。合わせて6自由度です。",
    },
    {
      id: "large-eye", kind: "shell-front", shape: "cylinder", name: "Large eye surround", nameJa: "大きい目の枠",
      size: [42, 42, 10], position: [-34, 34, 53], explode: [-35, 130, 115],
      color: C.caseBlack, windows: [{ size: [28, 28], offset: [0, 0], color: "#0b1118" }],
      lesson: "The two dark circles give the head a face. Look at the bridge between them to find the camera.",
      lessonJa: "左右の黒い円が顔のように見えます。カメラは両目をつなぐ中央の部分にあります。",
    },
    {
      id: "small-eye", kind: "shell-front", shape: "cylinder", name: "Small eye surround", nameJa: "小さい目の枠",
      size: [33, 33, 9], position: [31, 34, 52.5], explode: [-35, 130, 115],
      color: C.caseBlack, windows: [{ size: [21, 21], offset: [0, 0], color: "#0b1118" }],
      lesson: "The second circle is smaller. Its movement with the whole head makes a tilt easy to read from across a desk.",
      lessonJa: "もう一方の円は小さめです。顔全体と一緒に動くので、離れた場所からでも首の傾きが分かります。",
    },
    {
      id: "wide-camera", kind: "camera", name: "Wide-angle camera", nameJa: "広角カメラ",
      size: [27, 8, 6], position: [.7, 34, 51], explode: [-35, 130, 125],
      color: C.camera, radius: 2,
      lesson: "One Raspberry Pi Camera Module 3 Wide provides autofocus and a 120° field of view. Turning the head changes the camera view.",
      lessonJa: "オートフォーカス付きの広角カメラが1台あり、画角は120度です。頭を動かすとカメラの視野も変わります。",
    },
    {
      id: "mic-array", kind: "mic", name: "Four-microphone array", nameJa: "4個のマイクアレイ",
      size: [102, 5, 13], position: [0, 73, -7], explode: [25, 59, 2],
      color: C.pcbBlack, radius: 2,
      windows: [-42,-14,14,42].map(x => ({ size: [2.8, 2.8], offset: [x, 0], color: C.shield })),
      lesson: "Four digital microphones share one audio board. Their spacing gives the sound processor several versions of the same voice to compare.",
      lessonJa: "音声基板には4個のデジタルマイクがあります。少しずつ離して配置し、同じ声の届き方を比較できるようにしています。",
    },
    {
      id: "cm4-controller", kind: "pcb", name: "Compute Module 4 controller", nameJa: "CM4 制御基板",
      size: [98, 48, 5], position: [0, 30, -14], explode: [61, 25, -87],
      color: C.pcbGreen, radius: 4,
      windows: [{ size: [24, 21], offset: [-18, 1], color: C.chip }, { size: [20, 12], offset: [16, 7], color: C.shield }],
      lesson: "The Wireless version runs applications on a Raspberry Pi Compute Module 4. The carrier connects the computer to the camera, audio board and motors.",
      lessonJa: "ワイヤレス版では、内蔵のCM4でアプリを実行します。制御基板がカメラや音声基板、モーターをコンピューターにつなぎます。",
    },
    {
      id: "left-antenna", kind: "antenna", name: "Left moving antenna", nameJa: "左の可動アンテナ",
      shape: "cylinder", axis: "y", size: [5, 140, 5], position: [-52, 150, -31], explode: [-45, 19, -11],
      color: C.caseBlack, finish: "matte-plastic",
      lesson: "A dedicated motor turns this antenna. A short flick can signal a change of attention while the head stays still.",
      lessonJa: "専用のモーターでアンテナを動かします。頭を静止させたまま、短い動きで注意の変化を表現できます。",
    },
    {
      id: "right-antenna", kind: "antenna", name: "Right moving antenna", nameJa: "右の可動アンテナ",
      shape: "cylinder", axis: "y", size: [5, 140, 5], position: [52, 150, -31], explode: [45, 19, -11],
      color: C.caseBlack, finish: "matte-plastic",
      lesson: "The second antenna has its own motor. The pair can move together or take turns during a greeting.",
      lessonJa: "反対側にも独立したモーターがあります。あいさつのときに左右を同時に動かしたり、交互に動かしたりできます。",
    },
    {
      id: "head-drive", kind: "motor", name: "Six-motor head drive", nameJa: "頭部を動かす6個のモーター",
      size: [72, 33, 23], position: [0, -26.5, 0], explode: [125, 0, -10], radius: 4, color: C.shield, finish: "metal",
      cutouts: [-26,-13,0,13,26].map(x => ({ shape: "rect", radius: 3, size: [8, 25], offset: [x, 0] })),
      lesson: "Six motors work together in a Stewart platform. This single block represents the coordinated drive that produces both nods and sideways shifts.",
      lessonJa: "6個のモーターが連動するスチュワート機構です。うなずきと横移動の両方を生む駆動部を、図ではひとまとめにしています。",
    },
    {
      id: "body", kind: "shell-front", name: "Body shell", nameJa: "胴体カバー",
      size: [155, 160, 155], position: [0, -123, 0], explode: [-70, 0, 130],
      color: C.caseWhite, radius: 53, hollow: { wall: 3, floor: "front" },
      lesson: "The lower enclosure groups sound, power and motion hardware. The simplified open side lets you compare their roles.",
      lessonJa: "胴体には音声・電源・駆動に関わる部品があります。それぞれの役割を見比べられるように、図では片側を開いています。",
    },
    {
      id: "voice-speaker", kind: "speaker", shape: "cylinder", name: "5 W speaker", nameJa: "5 W スピーカー",
      size: [49, 49, 35], position: [0, -89, 30], explode: [105, 21, 25], color: C.speaker,
      lesson: "The speaker plays the robot's replies. Its playback is separate from the four microphone inputs in the head.",
      lessonJa: "ロボットの返事を音に変えます。頭にある4個のマイクが入力を、こちらが音声出力を担当します。",
    },
    {
      id: "battery-pack", kind: "battery", name: "Rechargeable battery pack", nameJa: "充電式バッテリー",
      size: [78, 42, 31], position: [0, -146, 4], explode: [45, -7, -51],
      color: C.batteryWrap, finish: "matte-plastic", radius: 10,
      lesson: "The Wireless model carries a 12.8 Wh lithium iron phosphate pack. The robot can run its computer and motors away from a power cable.",
      lessonJa: "ワイヤレス版は12.8 Whのリン酸鉄リチウム電池を搭載します。電源ケーブルから離れても、コンピューターとモーターを動かせます。",
    },
    {
      id: "power-board", kind: "pcb", name: "Wireless power board", nameJa: "ワイヤレス版の電源基板",
      size: [89, 6, 65], position: [0, -182, 0], explode: [55, -36, -80],
      color: C.pcbDark, radius: 2,
      lesson: "The power board supplies the CM4 controller. The USB-C socket on that controller serves connected devices and cannot charge the robot.",
      lessonJa: "電源基板がCM4の制御基板に給電します。制御基板側のUSB-C端子は周辺機器用で、本体の充電には使えません。",
    },
    {
      id: "turning-base", kind: "motor", shape: "cylinder", axis: "y", name: "Rotating base drive", nameJa: "胴体の回転機構",
      size: [114, 17, 114], position: [0, -211.5, 0], explode: [38, -45, -10],
      color: C.caseBlack,
      lesson: "One more motor turns the body relative to the foot. This diagram groups the base with its drive.",
      lessonJa: "台座を基準にして、もう1個のモーターが胴体を回します。図では台座とその駆動部を一体で示します。",
    },
  ],
};

// The OLED pattern is a drawing of a waveform, independent of any recorded audio.
const trace: StudyPart["windows"] = [1, 1.7, 3.1, 2, 1.1, .6, 2.1, 4.7, 3, 1.3, 2.6, 1.4, .9, 1.5, .7]
  .map((height, i) => ({ size: [.29, height], offset: [(i - 7) * .62, 0], color: "#bcf1f3" }));
const clip: Study = {
  deviceId: "seeed-respeaker-clip",
  name: "Seeed Studio reSpeaker Clip",
  orientation: "upright", shape: "box", cornerRadius: 12.5,
  dimensions: {
    w: { value: 35, url: clipDrawing },
    h: { value: 36, url: clipDrawing },
    t: { value: 11.7, url: clipDrawing, note: "Recorder alone, without the separate charging base." },
  },
  sources: [
    clipSpec,
    "https://www.seeedstudio.com/respeaker-clip-wearable-ai-recorder.html",
    "https://cdn.shopify.com/s/files/1/0935/3727/2132/files/respeaker-clip-refresh-20261028-us-detail-6.webp?v=1793158004",
    "https://www.nordicsemi.com/Products/nRF5340", "https://www.nordicsemi.com/Products/nRF7002",
  ],
  parts: [
    {
      id: "display-cover", kind: "glass", name: "Display window", nameJa: "表示窓",
      size: [20.6, 11.8, .72], position: [-4.5, 0, 5.47], explode: [-14, 0, 32],
      outline: [[-10.3,-5.9,1],[10.3,-5.9,5.7],[10.3,5.9,5.7],[-10.3,5.9,1]],
      color: "#405257",
      lesson: "This long window covers a much smaller OLED panel. Separate the two layers to see where pixels can actually appear.",
      lessonJa: "横長の表示窓の奥に小さな有機EL画面があります。2つの層を離すと、実際に表示できる範囲が分かります。",
    },
    {
      id: "oled", kind: "screen", name: "88 × 48 OLED", nameJa: "88 × 48 画素の有機EL画面",
      size: [11.1, 6.05, .8], position: [-3.8, 0, 4.61], explode: [-11, 13, 23],
      color: C.screenOff, displayResolution: [88, 48], radius: .55, windows: trace,
      lesson: "The half-inch OLED shows device status in 88 × 48 pixels. The waveform here is an example of a compact indicator.",
      lessonJa: "0.5インチの有機EL画面で機器の状態を表示します。図の波形は、88 × 48画素でも見分けやすい表示例です。",
    },
    {
      id: "front", kind: "shell-front", name: "Front panel", nameJa: "前面パネル",
      size: [34.2, 36, 1.8], position: [-.4, 0, 4.2], explode: [-8, 0, 8], radius: 12.5, color: "#2b2f33",
      cutouts: [
        { shape: "rect", size: [11.4, 6.4], radius: .7, offset: [-3.4, 0] },
        { shape: "rect", size: [4.6, 1.85], radius: .82, offset: [0, 14.1] },
        { shape: "rect", size: [4.6, 1.85], radius: .82, offset: [0, -14.1] },
      ],
      lesson: "Two microphone openings flank the display. Covering either opening can change the sound the recorder picks up.",
      lessonJa: "画面の上下にマイクの開口部があります。片方を覆うだけでも、録音される音が変わることがあります。",
    },
    {
      id: "upper-microphone", kind: "mic", name: "Upper microphone", nameJa: "上側のマイク",
      size: [4.35, 1.68, 1.61], position: [-.4, 14.1, 4.11], explode: [-16, 11, 20],
      radius: .8, color: "#08090c",
      lesson: "One of two digital microphones samples sound at up to 16 kHz. Its input joins the second microphone in the audio processing stage.",
      lessonJa: "2個のデジタルマイクの一方で、最大16 kHzで音を取り込みます。音声処理ではもう一方のマイクの信号と組み合わせます。",
    },
    {
      id: "lower-microphone", kind: "mic", name: "Lower microphone", nameJa: "下側のマイク",
      size: [4.35, 1.68, 1.61], position: [-.4, -14.1, 4.11], explode: [-16, -11, 20],
      radius: .8, color: "#08090c",
      lesson: "This is the second input. The recorder combines both inputs into one noise-reduced mono track.",
      lessonJa: "こちらが2つ目の音声入力です。録音結果は2つの入力をまとめて雑音を抑えたモノラル音声になります。",
    },
    {
      id: "action-button", kind: "button", name: "Action button", nameJa: "アクションボタン",
      size: [.8, 7.4, 3], position: [17.1, 0, .4], explode: [32, 0, 0],
      radius: .39, color: "#919295", finish: "metal",
      lesson: "The side button controls recording. Vibration provides feedback when the screen is out of view.",
      lessonJa: "側面のボタンで録音を操作します。画面が見えないときは振動で操作を確認できます。",
    },
    {
      id: "controller", kind: "chip", name: "nRF5340 controller", nameJa: "nRF5340 制御チップ",
      size: [6, 6, 1.4], position: [-5, 4.4, 1.8], explode: [-6, 21, 3],
      radius: .35, color: "#171d25",
      lesson: "The nRF5340 runs device code and supports Bluetooth Low Energy. A phone can control the recorder over this link.",
      lessonJa: "nRF5340が機器のプログラムを実行します。スマートフォンからは低消費電力のBluetooth通信で録音機を操作できます。",
    },
    {
      id: "wifi", kind: "chip", name: "nRF7002 Wi-Fi chip", nameJa: "nRF7002 無線通信チップ",
      size: [5.2, 5.2, 1.4], position: [4.8, 4.4, 1.8], explode: [12, 21, 3], radius: .35, color: "#b9c2c4",
      lesson: "The nRF7002 adds Wi-Fi. The Clip uses it to move audio files quickly after a recording.",
      lessonJa: "nRF7002がWi-Fi通信を担当します。録音後、音声ファイルをまとめて高速転送できます。",
    },
    {
      id: "recording-storage", kind: "chip", name: "2 GB recording storage", nameJa: "2 GB 録音メモリー",
      size: [9, 5.1, 1.4], position: [-3.9, -4.7, 1.8], explode: [-10, -23, 3], color: C.chip,
      lesson: "The Clip can save compressed recordings locally. The phone can retrieve them later, so it can be out of range during capture.",
      lessonJa: "圧縮した音声を本体に保存できます。録音中にスマートフォンが通信範囲の外にあっても、後からファイルを取り出せます。",
    },
    {
      id: "haptic-motor", kind: "motor", shape: "cylinder", name: "Vibration motor", nameJa: "振動モーター",
      size: [5.8, 5.8, 2], position: [6.4, -5.2, 2.1], explode: [12, -19, 3],
      color: C.aluminum, finish: "metal",
      lesson: "A vibration motor turns a software event into a physical cue. This is useful when the Clip is attached to clothing.",
      lessonJa: "機器の状態を振動に変えるモーターです。衣服に取り付けているときも、動作を触覚で確認できます。",
    },
    {
      id: "main-board", kind: "pcb", name: "Recorder board", nameJa: "録音基板",
      size: [26, 27, .8], position: [-.4, 0, .7], explode: [0, 0, -5],
      color: C.pcbBlue, radius: 8,
      lesson: "This schematic groups audio capture, storage and radio control on one board. The package positions are illustrative.",
      lessonJa: "音声入力、記録、無線通信を一枚の基板にまとめて示しています。各チップの配置は説明用です。",
    },
    {
      id: "cell", kind: "battery", name: "Rechargeable cell", nameJa: "充電池",
      size: [19, 20, 4.1], position: [-.4, 0, -1.95], explode: [9, 6, -15],
      color: C.battery, radius: 4,
      lesson: "The battery powers recording away from the dock. Seeed quotes 14 to 18 hours of continuous recording.",
      lessonJa: "充電台から外して録音するための電池です。メーカー公表の連続録音時間は14～18時間です。",
    },
    {
      id: "charging-contacts", kind: "port", name: "Magnetic charging contacts", nameJa: "マグネット式充電端子",
      size: [12.3, 3.1, .65], position: [-.4, -11.2, -4.47], explode: [7, -8, -14],
      radius: 1.4, color: "#dab46e", opens: "z",
      lesson: "Four contacts meet the magnetic charging base. The USB-C socket belongs to the separate base.",
      lessonJa: "4つの端子がマグネット式の充電台に接触します。USB-C端子は別体の充電台にあります。",
    },
    {
      id: "back", kind: "shell-back", name: "Rear housing", nameJa: "背面ケース",
      size: [34.2, 36, 9.15], position: [-.4, 0, -1.275], explode: [10, 0, -27],
      color: "#575c64", finish: "anodized", radius: 12.5, hollow: { wall: 1, floor: "back" },
      cutouts: [-3.9,-1.3,1.3,3.9].map(x => ({ shape: "circle", size: [1.6, 1.6], offset: [x, -11.2] })),
      lesson: "The recorder can be worn with a magnet, lapel clip or lanyard. This view shows the recorder on its own.",
      lessonJa: "マグネット、クリップ、ネックストラップで装着できます。図では録音機本体だけを示しています。",
    },
  ],
};

const omi: Study = {
  deviceId: "omi-pendant",
  name: "Omi Pendant",
  shape: "round", orientation: "upright",
  dimensions: {
    w: { value: 25.5, url: omiCase, note: "Diameter of the aluminium recorder, excluding the necklace holder." },
    h: { value: 25.5, url: omiCase, note: "The recorder has circular covers." },
    t: { value: 15, url: omiPendant, approx: true, note: "Omi gives a rounded size of 2.5 cm × 1.5 cm. The shorter figure is used for depth." },
  },
  sources: [omiBoard, omiCase, omiPendant],
  parts: [
    {
      id: "front-cover", kind: "shell-front", shape: "cylinder", name: "Aluminium face", nameJa: "アルミ製前面カバー",
      size: [25.5, 25.5, 1.5], position: [0, 0, 6.75], explode: [-12, 0, 16],
      color: "#c9c9c9", finish: "metal", cutouts: [{ shape: "circle", size: [1.55, 1.55] }],
      lesson: "Omi specifies a 25.5 mm diameter for the metal covers. This view follows the recorder itself, leaving the necklace and holder aside.",
      lessonJa: "金属カバーの公表直径は25.5 mmです。ネックレスとホルダーを除いた録音機本体を示しています。",
    },
    {
      id: "indicator", kind: "led", shape: "cylinder", name: "Blue indicator and light guide", nameJa: "青い表示灯と導光部",
      size: [1.24, 1.24, 2.3], position: [0, 0, 6.1], explode: [-8, 11, 22],
      color: "#388eff", glow: "#1469f2",
      lesson: "A light guide carries the indicator's glow to the centre of the metal face. The diagram groups the guide and LED into one detail.",
      lessonJa: "導光部が表示灯の光を金属カバー中央に伝えます。図ではLEDと導光部を一体で示しています。",
    },
    {
      id: "mic-a", kind: "mic", name: "First T5838 microphone", nameJa: "第1マイク（T5838）",
      size: [3.4, 2.4, 1.6], position: [-5.9, 5, 1.9], explode: [-8, 13, 6],
      color: C.shield, radius: .44, windows: [{ size: [.85, .85], offset: [0, 0], color: C.mic }],
      lesson: "The first T5838 converts sound into a digital pulse stream. The controller receives that stream through its microphone interface.",
      lessonJa: "1個目のT5838は音をデジタルのパルス列に変換します。制御チップがマイク用の入力回路で信号を受け取ります。",
    },
    {
      id: "mic-b", kind: "mic", name: "Second T5838 microphone", nameJa: "第2マイク（T5838）",
      size: [3.4, 2.4, 1.6], position: [5.9, 5, 1.9], explode: [8, 13, 6],
      color: C.shield, radius: .44, windows: [{ size: [.85, .85], offset: [0, 0], color: C.mic }],
      lesson: "A second microphone adds another sound input. The number of microphones alone does not tell you how many audio channels the app saves.",
      lessonJa: "2個目のマイクも音を取り込みます。マイクの数だけでは、アプリが何チャンネルで音声を保存するかは分かりません。",
    },
    {
      id: "bluetooth-processor", kind: "chip", name: "nRF5340 processor", nameJa: "nRF5340 処理チップ",
      size: [4.4, 4, 1.14], position: [-2.92, .45, 1.67], explode: [-6, 5, 7], color: C.chip, radius: .32,
      lesson: "The nRF5340 has separate application and networking cores. This chip also provides the low-energy Bluetooth connection.",
      lessonJa: "nRF5340はアプリ処理用と通信用のコアを1つずつ備えています。低消費電力のBluetooth接続もこのチップが担います。",
    },
    {
      id: "wifi-radio", kind: "chip", name: "nRF7002 radio", nameJa: "nRF7002 無線チップ",
      size: [3.75, 3.4, 1.14], position: [2.9, .45, 1.67], explode: [6, 5, 7], color: "#333b48", radius: .28,
      lesson: "A companion nRF7002 chip adds Wi-Fi 6. The Bluetooth and Wi-Fi radios serve different communication paths.",
      lessonJa: "nRF7002がWi-Fi 6通信を受け持ちます。Bluetoothとは別の無線経路を利用できます。",
    },
    {
      id: "local-storage", kind: "chip", name: "512 MB flash storage", nameJa: "512 MB フラッシュメモリー",
      size: [6.2, 3.6, 1.25], position: [-2.7, -5, 1.725], explode: [-9, -9, 4],
      color: "#121823", radius: .27,
      lesson: "Omi's board specification lists 4 gigabits of NAND flash, equivalent to 512 megabytes. The pendant can record offline and sync later.",
      lessonJa: "基板仕様にある4ギガビットの記憶容量は、バイト換算で512メガバイトです。オフラインで録音し、後で同期できます。",
    },
    {
      id: "motion", kind: "sensor", name: "LSM6DS3TR-C motion sensor", nameJa: "LSM6DS3TR-C モーションセンサー",
      size: [2.6, 2.6, .93], position: [3.7, -4.5, 1.565], explode: [10, -10, 4],
      color: C.sensor, radius: .22,
      lesson: "The six-axis sensor detects acceleration and rotation. Its readings describe motion separately from microphone audio.",
      lessonJa: "6軸センサーが加速度と回転を検出します。マイクが取り込む音声とは別に、動きの情報を取得できます。",
    },
    {
      id: "mainboard", kind: "pcb", shape: "cylinder", name: "Four-layer mainboard", nameJa: "4層の主基板",
      size: [21, 21, .6], position: [0, 0, .8], explode: [0, 0, 3],
      color: C.pcbGreen,
      lesson: "The published board is 21 mm across and 0.6 mm thick. Four copper layers route the audio, radio and power connections in this small area.",
      lessonJa: "主基板の公表寸法は幅21 mm、厚さ0.6 mmです。4層の銅配線で音声、通信、電源の回路を小さな面積に収めています。",
    },
    {
      id: "inner-frame", kind: "shell-back", shape: "cylinder", name: "Polymer frame", nameJa: "樹脂製フレーム",
      size: [25.1, 25.1, 11.6], position: [0, 0, .2], explode: [0, 0, -10],
      hollow: { wall: 1, floor: "none" }, color: "#e0e1de", finish: "matte-plastic",
      lesson: "A plastic frame sits between the aluminium covers. The simple ring here shows its supporting role.",
      lessonJa: "アルミ製カバーの間に樹脂製のフレームがあります。支持部の役割が分かるよう、輪の形に簡略化しています。",
    },
    {
      id: "battery", kind: "battery", name: "Rechargeable cell", nameJa: "充電池",
      size: [14, 13, 4.2], position: [0, 0, -1.95], explode: [1, 18, -18],
      color: "#b8c3ce", radius: 3.3,
      lesson: "The cell powers the pendant between charges. The BQ25101 on the mainboard manages charging.",
      lessonJa: "充電台から離れている間は、この電池が本体に電力を供給します。主基板のBQ25101が充電を管理します。",
    },
    {
      id: "charging-flex", kind: "cable", name: "Flexible charging circuit", nameJa: "充電用フレキシブル基板",
      size: [4.4, 12.5, .3], position: [4.2, .3, -4.55], explode: [12, -14, -13],
      color: "#b67835", radius: 1.1,
      windows: [-1.3,0,1.3].map(x => ({ size: [.32, 10], offset: [x, 0], color: "#e1b875" })),
      lesson: "A thin flexible circuit links the mainboard to the charging contacts. This drawing shortens its folded path to show what it connects.",
      lessonJa: "薄いフレキシブル基板が主基板と充電端子をつなぎます。接続先を見やすくするため、折り返し部分は短く描いています。",
    },
    {
      id: "rear-cover", kind: "shell-back", shape: "cylinder", name: "Aluminium back", nameJa: "アルミ製背面カバー",
      size: [25.5, 25.5, 1.4], position: [0, 0, -6.3], explode: [10, 0, -30],
      color: "#babcbe", finish: "metal",
      lesson: "The back cover shares the front cover's diameter. The charging interface distinguishes this side from the face with the indicator.",
      lessonJa: "背面カバーは前面カバーと同じ直径です。表示灯がある面とは反対側に充電用の接点があります。",
    },
    {
      id: "charge-ring", kind: "port", shape: "cylinder", name: "Charging contact ring", nameJa: "リング状の充電端子",
      size: [12.8, 12.8, .5], position: [0, 0, -7.25], explode: [19, -19, -41],
      hollow: { wall: 1.3, floor: "none" }, opens: "z", color: "#cab180", finish: "metal",
      lesson: "The contact ring meets spring-loaded pins on the magnetic charging dock. The dock is a separate accessory.",
      lessonJa: "リング状の接点が、マグネット式充電台のばね付き端子に触れます。充電台は本体とは別の付属品です。",
    },
  ],
};

export const studies: Study[] = [reachy, clip, omi];
