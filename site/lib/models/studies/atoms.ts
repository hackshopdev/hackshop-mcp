import { COLORS as C } from "../palette";
import type { Study, StudyPart } from "./study";

// Measurements describe the device envelopes. Interior parts are functional
// illustrations. The front faces +z, even for the small tabletop cubes.
type V = StudyPart["size"];
type XY = [number, number];
type Pair = [string, string];
type Cutouts = NonNullable<StudyPart["cutouts"]>;

const docs = "https://docs.m5stack.com/en/";
const drawings = "https://m5stack-doc.oss-cn-shenzhen.aliyuncs.com/";
const staticDocs = "https://static-cdn.m5stack.com/resource/docs/products/core/";

function specification(
  deviceId: string, name: string, [w, h, t]: V, cornerRadius: number,
  [url, ...art]: string[], note: string, estimatedDepth?: string,
): Omit<Study, "parts"> {
  return {
    deviceId, name, shape: "box", orientation: "upright", cornerRadius,
    sources: [url, ...art],
    dimensions: {
      w: { value: w, url, note }, h: { value: h, url },
      t: estimatedDepth
        ? { value: t, url: drawings + "903/Atomic_Voice_Base_model_size.jpg", approx: true, note: estimatedDepth }
        : { value: t, url },
    },
  };
}

function piece(
  id: string, kind: StudyPart["kind"], [name, nameJa]: Pair, color: string,
  size: V, position: V, explode: V, [lesson, lessonJa]: Pair, style: Partial<StudyPart> = {},
): StudyPart {
  return { id, kind, name, nameJa, color, size, position, explode, lesson, lessonJa, ...style };
}

function chip(id: string, names: Pair, size: V, pos: V, delta: V, lesson: Pair) {
  return piece(id, "chip", names, C.chip, size, pos, delta, lesson, { radius: 0.32 });
}

function usb(pos: V, delta: V, lesson: Pair) {
  return piece("usb", "port", ["USB-C", "USB-C端子"], C.connector,
    [8.8, 6.1, 3], pos, delta, lesson, { opens: "y", radius: 0.65 });
}

function grove(pos: V, delta: V) {
  return piece("grove", "port", ["Grove socket", "Grove拡張端子"], C.caseWhite,
    [10.4, 4.5, 3.7], pos, delta,
    ["The four-position HY2.0 socket exposes peripheral signals separately from the USB connection.",
     "4極のHY2.0端子から、USBとは別に周辺機器用の信号を取り出せます。"],
    { opens: "y", finish: "matte-plastic", radius: 0.35 });
}

function microphone(pos: V, delta: V, lesson: Pair) {
  return piece("microphone", "mic", ["Microphone", "マイク"], C.aluminum,
    [3.1, 2.6, 1.1], pos, delta, lesson, { finish: "metal", radius: 0.35,
      cutouts: [{ shape: "circle", size: [0.65, 0.65] }] });
}

function emitter(pos: V, delta: V) {
  return piece("infrared", "led", ["Infrared emitter", "赤外線送信部"], "#482532",
    [2.2, 1.5, 1.35], pos, delta,
    ["The emitter can send a command to a compatible appliance. Its infrared light is invisible to the eye.",
     "対応する家電に操作信号を送ります。発光する赤外線は肉眼では見えません。"],
    { radius: 0.4, finish: "glass" });
}

function bottomPlate(color: string, z: number, distance: number) {
  const sockets: Cutouts = [-1, 1].flatMap(side => {
    const n = side === 1 ? 5 : 4;
    return Array.from({ length: n }, (_, i) => ({
      shape: "rect" as const, radius: 0.14, size: [1.3, 1.3] as XY,
      offset: [side * 7.65, 2.8 - i * 2.54] as XY,
    }));
  });
  return piece("back", "shell-back", ["Expansion face", "背面の拡張端子"], color,
    [24, 24, 1.15], [0, 0, z], [0, 0, -distance],
    ["Two rows of contacts expose power and signals on the underside. Some signals are shared with onboard functions.",
     "背面の2列の端子から電源と信号を取り出せます。本体の機能と共用する信号もあります。"],
    { radius: 2.9, cutouts: [...sockets, { shape: "circle", size: [2.2, 2.2] }] });
}

// Both chatbot kits use the same voice base. The 14.1 mm dimension includes
// the pins. The 10 mm molded body contributes to the estimated stack depth.
function voiceBase(back: number): StudyPart[] {
  return [
    piece("voice-case", "shell-back", ["Atomic Voice Base", "Atomic Voice Baseのケース"], "#505359",
      [24, 24, 9.93], [0, 0, back + 4.965], [0, 0, -38],
      ["The gray module contains the audio hardware. Its connector pins extend into the controller above.",
       "グレーのモジュールに音声回路が入っています。上部のピンがコントローラーの端子とかみ合います。"],
      { radius: 3, hollow: { wall: 0.82, floor: "back" },
        cutouts: [-1, 0, 1].map(i => ({ shape: "rect", size: [1.1, 4], offset: [i * 2.6, 6.2], radius: 0.5 })) }),
    piece("audio-board", "pcb", ["Voice board", "音声基板"], "#25453b",
      [21.6, 21.6, 1], [0, 0, back + 7.55], [0, 0, -14],
      ["The base exchanges audio samples with the controller over I²S. Its microphone and speaker form separate signal paths.",
       "コントローラーとはI²Sで音声データをやり取りします。マイク入力とスピーカー出力には別々の信号経路があります。"],
      { radius: 1.8 }),
    microphone([8.6, 0, back + 8.68], [15, 0, -20],
      ["The MEMS microphone captures a voice close to the cube. The base routes that signal to the audio codec.",
       "小型のMEMSマイクが近くの声を拾い、ベース内の音声コーデックに信号を送ります。"]),
    chip("codec", ["ES8311 codec", "ES8311音声コーデック"],
      [4.1, 4.1, 1.3], [-4, 2, back + 8.8], [-11, 5, -21],
      ["The ES8311 converts microphone audio to digital samples and playback samples back to an analog signal.",
       "マイク入力をデジタル化し、再生時は音声データをアナログ信号に戻します。"]),
    chip("amplifier", ["NS4150B amplifier", "NS4150Bアンプ"],
      [3.5, 3.5, 1.3], [2, -3, back + 8.8], [4, -11, -22],
      ["The class-D amplifier supplies the power needed to move the speaker diaphragm.",
       "D級アンプがスピーカーの振動板を動かすための電力を供給します。"]),
    piece("speaker", "speaker", ["Cavity speaker", "スピーカーユニット"], C.speaker,
      [20, 14, 5.4], [0, 0, back + 3.97], [0, 0, -27],
      ["The enclosed 8 Ω speaker is rated at 1 W. It can play a spoken response from the base.",
       "音響用の空間を備えた8Ωのスピーカーです。定格は1Wで、ベースから音声による応答を再生できます。"],
      { radius: 1.4 }),
  ];
}

function controller(type: "original" | "display" | "camera"): Study {
  const plain = type === "original";
  const camera = type === "camera";
  const height = camera ? 13.5 : 12.9;
  const depth = height + (plain ? 0 : 10);
  const face = depth / 2;
  const size: V = [24, 24, depth];
  const info = plain
    ? specification("m5stack-atoms3-c123", "M5Stack AtomS3 C123", size, 3, [
        docs + "core/AtomS3",
        staticDocs + "AtomS3/img-abe8d8b0-3d8c-4f42-a84a-093bfed0aa38.png",
      ], "Original C123. The mechanical drawing and specifications both give the 12.9 mm body depth.")
    : camera
      ? specification("m5stack-atoms3r-cam-chatbot-v1b", "M5Stack AtomS3R-CAM AI Chatbot V1B", size, 3, [
          docs + "core/AtomS3R-CAM_AI_Chatbot",
          staticDocs + "AtomS3R%20Cam/img-1f8b0888-c56b-424c-95d3-b67a45015569.png",
        ], "K147-CAM-V1B controller and Atomic Voice Base share a 24 mm square footprint.",
        "Estimated assembled depth from the 13.5 mm camera module and 10 mm base body. The exposed pins of the loose base are excluded.")
      : specification("m5stack-atoms3r-chatbot-k147", "M5Stack AtomS3R AI Chatbot K147", size, 3, [
          docs + "core/AtomS3R-AI_Chatbot",
          drawings + "680/AtomS3R_model_size_page_01.png",
        ], "Original K147 screen controller and Atomic Voice Base share a 24 mm square footprint.",
        "Estimated assembled depth from the 12.9 mm display module and 10 mm base body. The exposed pins of the loose base are excluded.");

  const front: StudyPart[] = camera ? [
    piece("camera-ring", "glass", ["Lens surround", "レンズ外周リング"], "#ee8b3c",
      [20.1, 20.1, 0.7], [0, 0, face - 0.39], [0, 0, 32],
      ["The orange ring marks the camera face. This version can return a result through its voice base without a screen.",
       "オレンジ色のリングがカメラの位置を示します。このモデルは画面を使わずに音声ベースから結果を伝えられます。"],
      { shape: "cylinder", cutouts: [{ shape: "circle", size: [14.2, 14.2] }] }),
    piece("camera", "camera", ["GC0308 camera", "GC0308カメラ"], C.camera,
      [14, 14, 3.55], [0, 0, face - 2.59], [0, 0, 16],
      ["The 0.3-megapixel camera has a 57.6° field of view. Put one object near the center for a simple visual label reader.",
       "約30万画素で画角は57.6度です。ラベルを読む用途では対象を1つずつ画面の中央に置くと試しやすくなります。"],
      { shape: "cylinder", facing: "front", finish: "glass" }),
  ] : [
    piece("display", "screen", ["Square IPS display", "正方形のIPS液晶"], C.screenOff,
      [16, 16, 1.65], [0, 0, face - 1.83], [0, 0, 23],
      plain
        ? ["The GC9107 drives a 128 × 128 image over SPI. One large reading is easier to scan than a dense menu on this 0.85-inch panel.",
           "GC9107がSPI経由で128×128画素を制御します。0.85インチの画面には、細かなメニューより大きな数値1つが向いています。"]
        : ["The ST7735 drives 128 × 128 pixels. A simple icon can show whether the voice assistant is listening or speaking.",
           "ST7735が128×128画素を制御します。聞き取り中か応答中かを、ひと目で分かるアイコンで示せます。"],
      { radius: 0.75, display: plain ? "counter" : "avatar", displayResolution: [128, 128] }),
  ];

  const parts: StudyPart[] = [
    piece("housing", "shell-front", ["Controller shell", "コントローラーの外装"], C.caseWhite,
      [24, 23.8, height - (plain ? 1.2 : 0.07)], [0, 0.1, face - (height - (plain ? 1.2 : 0.07)) / 2],
      [0, 0, camera ? 8 : 34],
      camera
        ? ["The controller has a round opening for the lens. Its square footprint matches the voice base.",
           "正方形のケースにレンズ用の丸い開口部があります。外形は音声ベースに合う大きさです。"]
        : ["The frame leaves the screen face accessible. A press on the display operates a physical button.",
           "フレームの中央が開いており、液晶の表面を押すと物理ボタンが作動します。"],
      { radius: 3, hollow: { wall: 0.93, floor: "front" },
        cutouts: camera
          ? [{ shape: "circle", size: [20.3, 20.3], offset: [0, -0.1] }, { shape: "circle", size: [1.1, 1.1], offset: [-9, -9] }]
          : [{ shape: "rect", size: [15.45, 15.45], offset: [0, -0.1], radius: 0.8 }] }),
    ...front,
    piece("controller", "pcb", ["Main board", "メイン基板"], C.pcbBlack,
      [21.5, 16.5, 1.1], [0, 2.45, face - 5.25], [0, 0, 1],
      plain
        ? ["The SY8089 converts the incoming supply to 3.3 V for the controller. The board also carries an infrared emitter.",
           "SY8089が入力電圧を制御回路用の3.3Vに変換します。基板には赤外線送信部もあります。"]
        : ["The board connects the sensor, infrared emitter and voice base to the processor.",
           "センサー、赤外線送信部、音声ベースをプロセッサーにつなぐ基板です。"],
      { radius: 1.8 }),
    chip("processor", plain ? ["ESP32-S3FN8", "ESP32-S3FN8プロセッサー"] : ["ESP32-S3-PICO-1-N8R8", "ESP32-S3-PICO-1-N8R8プロセッサー"],
      [7.2, 7.2, 1.35], [-3.2, 3.2, face - 6.55], [-9, 6, -9],
      plain
        ? ["The S3 runs the interface and connects to Wi-Fi. Its 8 MB of flash holds the program and assets.",
           "S3が画面表示とWi-Fi通信を担います。8MBのフラッシュメモリーにプログラムと素材を保存できます。"]
        : ["The S3 package combines 8 MB of flash with 8 MB of PSRAM. Audio buffers can use that working memory.",
           "8MBのフラッシュメモリーと8MBのPSRAMを内蔵します。PSRAMは音声を一時保存するバッファーにも使えます。"]),
    piece("motion", "sensor", plain ? ["MPU6886 motion sensor", "MPU6886モーションセンサー"] : ["BMI270 motion sensor", "BMI270モーションセンサー"], C.sensor,
      [3.2, 3.2, 1.1], [5.4, 4.3, face - 6.42], [10, 9, -8],
      camera
        ? ["The BMI270 senses acceleration and rotation. The V1B camera kit omits the earlier magnetometer.",
           "BMI270が加速度と角速度を測ります。カメラ付きのV1Bでは旧版の地磁気センサーが省かれました。"]
        : ["The accelerometer and gyroscope measure motion on three axes each. A tilt can switch the display between two readings.",
           "加速度と角速度をそれぞれ3軸で測ります。傾きに応じて画面の測定値を切り替えられます。"]),
    usb([0, -8.94, face - 5.95], [-8, -14, 7],
      ["The upper socket on this edge carries USB power and data. It is separate from the four-pin expansion port.",
       "この辺の上側にある端子はUSB給電とデータ通信用です。4ピンの拡張端子とは別になっています。"]),
    grove([0, -9.7, face - 9.5], [8, -14, -7]),
  ];
  if (plain) {
    parts.push(
      piece("press", "button", ["Display switch", "画面下の押しボタン"], C.aluminum,
        [4.7, 4.7, 1.8], [0, 0, face - 3.68], [0, 0, 12],
        ["The switch under the LCD registers a single press. An interface can use it to cycle through several readouts.",
         "液晶の下のスイッチは押されたことを検知します。押すたびに複数の測定値を順番に表示できます。"],
        { finish: "metal", radius: 0.65 }),
      emitter([8, -5, face - 6.58], [11, -7, -5]),
      bottomPlate(C.caseLight, -face + 0.575, 19),
    );
  } else {
    if (!camera) parts.push(
      piece("compass", "sensor", ["BMM150 magnetometer", "BMM150地磁気センサー"], C.sensor,
        [3, 3, 1], [5.4, -1, face - 6.39], [11, -4, -9],
        ["The original K147 measures the magnetic field on three axes. M5Stack removed this sensor in K147-V1B.",
         "初代K147は3軸の磁界を測定できます。K147-V1Bではこのセンサーが省かれました。"]),
    );
    parts.push(...voiceBase(-face));
  }
  return { ...info, parts };
}

function keyProfile(w: number, h: number): StudyPart["outline"] {
  return [
    [-w, h, 0.23], [-w, -h, w - 0.16], [w, -h, w - 0.16], [w, h, 0.23],
  ];
}

// The two generations retain the same staggered grille and U-shaped key.
// The newer model changes the codec, speaker, controller and enclosure color.
function voice(s3: boolean): Study {
  const shell = s3 ? "#22bdc7" : "#f3f1eb";
  const lower = s3 ? "#1aabb8" : "#e3e1db";
  const size: V = [24, 24, 16.8];
  const info = s3
    ? specification("m5stack-atom-voices3r", "M5Stack Atom VoiceS3R", size, 3, [
        docs + "core/Atom_VoiceS3R",
        "https://shop.m5stack.com/products/atom-echos3r-smart-speaker-dev-kit",
        drawings + "1182/C126-ECHO_model-size_page_01.png",
      ], "C126-ECHO. The blue-green enclosure measures 24 mm square with a 16.8 mm overall depth.")
    : specification("m5stack-atom-voice-c008-c", "M5Stack Atom Voice C008-C", size, 3, [
        docs + "atom/Atom_Voice",
        "https://m5stack.oss-cn-shenzhen.aliyuncs.com/resource/docs/products/atom/atomecho/module%20size.jpg",
      ], "C008-C. The 16.8 mm depth follows the specification table and dimension drawing.");
  const grille: Cutouts = [-1, 0, 1].flatMap(row => {
    const count = row === 0 ? 9 : 8;
    return Array.from({ length: count }, (_, i) => ({
      shape: "circle" as const, size: [1.08, 1.08] as XY,
      offset: [(i - (count - 1) / 2) * 2.06, row * 1.73 - 6.2] as XY,
    }));
  });
  return {
    ...info,
    parts: [
      piece("face", "shell-front", ["Speaker grille", "スピーカーグリル"], shell,
        [24, 23.8, 9.68], [0, -0.1, 2.83], [0, 0, 23],
        ["The staggered holes let sound through the front cover. The upper half is reserved for a large push button.",
         "千鳥状の穴からスピーカーの音が出ます。上半分は大きな押しボタンのためのスペースです。"],
        { radius: 3, finish: "matte-plastic", hollow: { wall: 0.96, floor: "front" },
          cutouts: [...grille, ...[-9.4, 9.4].flatMap(x => [3.1, 5.9].map(y => ({
            shape: "rect" as const, size: [1.8, 0.9] as XY, radius: 0.4, offset: [x, y] as XY,
          }))) ] }),
      piece("key-bed", "button", ["Switch surround", "スイッチの縁"], "#253038",
        [11.4, 11.6, 0.24], [0, 4.45, 7.82], [0, 3, 29],
        ["The dark U-shaped seam traces the moving part of the control.",
         "暗い色のU字型の縁が、押したときに動く部分を示します。"],
        { outline: keyProfile(5.7, 5.8), finish: "rubber" }),
      piece("button", "button", ["Talk button", "音声入力ボタン"], shell,
        [10.58, 11.17, 0.4], [0, 4.67, 8.18], [0, 5, 35],
        ["The programmable button can start capture on press and stop it on release. The application decides what a press means.",
         "押している間だけ音声を取り込む操作を割り当てられます。ボタンの動作はアプリで決まります。"],
        { outline: keyProfile(5.29, 5.585), finish: "matte-plastic" }),
      piece("chassis", "shell-back", ["Lower case", "下部ケース"], lower,
        [24, 23.8, 5.01], [0, -0.1, -4.61], [0, 0, -16],
        ["The lower section separates the electronics from the exposed expansion contacts on the back.",
         "下部ケースが内側の回路と背面の拡張端子を隔てています。"],
        { radius: 3, hollow: { wall: 0.96, floor: "none" }, finish: "matte-plastic" }),
      bottomPlate(lower, -7.825, 24),
      piece("board", "pcb", ["Audio controller board", "音声制御基板"], C.pcbBlack,
        [21.4, 21.4, 0.95], [0, 0, 1.55], [0, 0, 1.5],
        s3
          ? ["The S3R board carries digital audio over I²S. Software controls the ES8311 codec separately.",
             "S3R基板ではデジタル音声をI²Sで伝えます。ES8311の設定は音声データとは別に制御します。"]
          : ["This board has separate signal paths for the PDM microphone and the I²S speaker amplifier.",
             "PDMマイクとI²Sスピーカーアンプで別々の信号経路を使う基板です。"],
        { radius: 1.8 }),
      chip("processor", s3 ? ["ESP32-S3-PICO-1-N8R8", "ESP32-S3-PICO-1-N8R8プロセッサー"] : ["ESP32-PICO-D4", "ESP32-PICO-D4プロセッサー"],
        [7.1, 7.1, 1.35], [-4.2, 0.2, 0.3], [-11, 1, -8],
        s3
          ? ["The S3 has 8 MB of flash and 8 MB of PSRAM. PSRAM can buffer audio while the device waits for a network reply.",
             "フラッシュとPSRAMを各8MB搭載します。ネットワークの応答を待つ間、音声をPSRAMに一時保存できます。"]
          : ["The original Atom Voice uses a dual-core ESP32 with 4 MB of flash. Its Wi-Fi connection can carry audio to a service.",
             "初代Atom VoiceはデュアルコアのESP32と4MBのフラッシュを搭載します。Wi-Fi経由で音声を外部サービスに送れます。"]),
      piece("speaker", "speaker", s3 ? ["1 W cavity speaker", "1Wスピーカー"] : ["Speaker", "スピーカー"], C.speaker,
        [18, 12.8, 4.2], [0, -4.1, 4.27], [0, -5, 13],
        s3
          ? ["The enclosed speaker is rated at 8 Ω and 1 W. Its cavity fits behind the perforated face.",
             "定格8Ω、1Wのスピーカーです。前面グリルの奥に音響用の空間を確保しています。"]
          : ["A short playback tone can make the transition from listening to replying audible.",
             "聞き取りから応答に移るタイミングを短い音で知らせることができます。"],
        { radius: 1.6 }),
      microphone([8.7, 4.45, 3.04], [12, 9, 11], s3
        ? ["The MEMS microphone captures speech. The ES8311 converts it to a stream of digital samples.",
           "MEMSマイクが声を拾い、ES8311がデジタル音声に変換します。"]
        : ["The SPM1423 microphone sends a pulse-density signal. The processor converts it to usable audio samples.",
           "SPM1423マイクはパルスの密度で音の強さを伝えます。プロセッサーがこれを音声データに変換します。"]),
      chip("amp", s3 ? ["NS4150B amplifier", "NS4150Bアンプ"] : ["NS4168 amplifier", "NS4168アンプ"],
        [3.7, 3.7, 1.15], [5, -4, 0.4], [10, -6, -9],
        s3
          ? ["The NS4150B amplifies playback from the codec to drive the speaker.",
             "NS4150Bがコーデックからの再生信号を増幅してスピーカーを駆動します。"]
          : ["The NS4168 receives digital audio over I²S and drives the speaker.",
             "NS4168がI²S経由でデジタル音声を受け取り、スピーカーを駆動します。"]),
      s3
        ? chip("codec", ["ES8311 mono codec", "ES8311モノラルコーデック"],
            [4.2, 4.2, 1.25], [4.6, 2.1, 0.35], [10, 6, -11],
            ["The codec sits between the digital voice application and the analog audio circuits.",
             "デジタル音声を扱うアプリとアナログ音声回路をつなぐ変換チップです。"])
        : piece("indicator", "led", ["RGB indicator", "RGB表示灯"], "#71c28e",
            [3, 3, 1.4], [-8.45, 4.55, 4.7], [-12, 7, 10],
            ["A push-to-talk application can light this indicator for the entire time the microphone is active.",
             "押して話すアプリでは、マイクで音声を取り込んでいる間ずっと点灯させられます。"],
            { glow: "#66d39b", radius: 0.7 }),
      emitter([8.2, -8.1, 0.3], [12, -11, -3]),
      usb([0, 8.95, -0.57], [0, 15, -4],
        ["The USB-C socket supplies power and carries data between the cube and a computer.",
         "USB-C端子が本体への給電とパソコンとのデータ通信を兼ねます。"]),
      grove([0, 9.75, -4.68], [0, 14, -13]),
    ],
  };
}

const card: Study = {
  ...specification("m5stack-xiaozhi-card-k146", "M5Stack Xiaozhi Card Kit K146", [54, 84, 8], 3.5, [
    docs + "core/Xiaozhi_Card_Kit",
    drawings + "1157/Xiaozhi_Card_Size.png",
    drawings + "1157/Xiaozhi_Card_Base_Size.png",
  ], "Portrait handset only. The separate 56 × 46 × 34 mm magnetic dock is excluded."),
  parts: [
    piece("touch", "glass", ["FT6336U touch panel", "FT6336Uタッチパネル"], "#e4e4de",
      [52.3, 82.3, 0.72], [0, 0, 3.64], [0, 0, 45],
      ["A tap can wake the voice terminal. The FT6336U reads touch coordinates separately from the e-paper controller.",
       "画面をタッチして音声端末を起こせます。FT6336Uが電子ペーパーの表示回路とは別にタッチ位置を読み取ります。"],
      { radius: 2.2, cutouts: [
        { shape: "rect", size: [37.5, 56.3], offset: [0, 5.3], radius: 0.6 },
        { shape: "rect", size: [16, 2.5], offset: [0, -39.1], radius: 1.2 },
        ...[-23.3, 23.3].map(x => ({ shape: "circle" as const, size: [3, 3] as XY, offset: [x, -38.2] as XY })),
      ] }),
    piece("display", "screen", ["2.7-inch e-paper", "2.7インチ電子ペーパー"], C.epaper,
      [38.3, 57.1, 1.35], [0, 5.3, 2.55], [0, 0, 24],
      ["This 176 × 264 panel draws only black and white. A short reply can stay on the card after the speaker finishes.",
       "176×264画素の白黒2値表示です。読み上げが終わった後も短い返答をカードに残せます。"],
      { display: "epaper-bw", displayResolution: [176, 264], finish: "epaper", radius: 0.7 }),
    piece("body", "shell-back", ["Magnetic handset", "マグネット付きの本体"], C.caseWhite,
      [54, 84, 7.22], [0, 0, -0.39], [0, 0, -47],
      ["The 8 mm handset attaches magnetically to the separate dock. A slot along the bottom accepts a lanyard.",
       "厚さ8mmの本体は磁石で専用ドックに固定できます。下辺の細長い穴はストラップ用です。"],
      { radius: 3.5, hollow: { wall: 0.9, floor: "back" }, cutouts: [
        { shape: "rect", size: [16, 2.5], offset: [0, -39.1], radius: 1.2 },
        { shape: "circle", size: [10.5, 10.5], offset: [-15.2, -19] },
        ...[-1, 1].flatMap(sign => [
          { shape: "circle" as const, size: [2.5, 2.5] as XY, offset: [23.3 * sign, 38.3] as XY },
          { shape: "circle" as const, size: [3, 3] as XY, offset: [23.3 * sign, -38.2] as XY },
          ...Array.from({ length: 4 }, (_, j) => ({
            shape: "circle" as const, size: [2, 2] as XY, offset: [sign * (11.3 + j * 2.75), -29.8] as XY,
          })),
        ]),
      ] }),
    piece("board", "pcb", ["Handset board", "本体基板"], C.pcbDark,
      [48, 69, 0.82], [0, 2.4, 1.31], [0, 0, 5],
      ["The card brings the voice, display and cellular circuits together. It includes 64 MB of SD NAND storage.",
       "音声、画面、携帯通信の回路をつなぎます。データ保存用の64MBのSD NANDも搭載しています。"],
      { radius: 2.3 }),
    chip("processor", ["ESP32-S3-PICO-1-N8R8", "ESP32-S3-PICO-1-N8R8プロセッサー"],
      [8, 8, 1.4], [-13, 16, 0.06], [-18, 8, -12],
      ["The S3 provides Wi-Fi and coordinates the interface. The card has 8 MB each of flash and PSRAM.",
       "S3がWi-Fi通信と操作画面の制御を担当します。フラッシュメモリーとPSRAMを各8MB搭載します。"]),
    piece("lte", "chip", ["ML307R-DL modem", "ML307R-DL通信モジュール"], C.shield,
      [16, 18, 2.2], [-13, 1.5, -0.25], [-18, -3, -19],
      ["The LTE Cat.1 modem provides a cellular option alongside Wi-Fi. M5Stack lists specific Chinese carriers for this kit.",
       "Wi-Fiに加えてLTE Cat.1通信を利用できます。メーカーはこのキットの対応回線として中国の通信事業者を挙げています。"],
      { finish: "metal", radius: 0.65 }),
    piece("battery", "battery", ["300 mAh battery", "300mAhバッテリー"], C.battery,
      [21, 37, 3.3], [10.7, 8, -0.97], [12, 2, -29],
      ["A 3.7 V rechargeable cell lets the card work away from its dock. Its capacity is 300 mAh.",
       "3.7V、300mAhの充電式バッテリーで、ドックを離れている間も端末を使えます。"],
      { radius: 1.2, finish: "metal" }),
    chip("charge", ["AW32001 charger", "AW32001充電管理IC"],
      [3.6, 3.6, 1.1], [8, -20, 0.21], [11, -11, -15],
      ["The charger manages energy entering the cell. A BQ27220 fuel gauge estimates how much charge remains.",
       "AW32001がバッテリーへの充電を管理します。残量の推定はBQ27220が担当します。"]),
    chip("codec", ["ES8311 audio codec", "ES8311音声コーデック"],
      [4.3, 4.3, 1.4], [-4, -15, 0.1], [1, -15, -21],
      ["The audio codec converts between the processor’s digital samples and the analog audio circuits.",
       "プロセッサーが扱うデジタル音声と、音声回路側のアナログ信号を相互に変換します。"]),
    microphone([-20, 29, 0.15], [-17, 17, -11],
      ["Voice is one of three ways to wake this handset. Touch and the rear button provide alternatives in a noisy room.",
       "音声は3つの起動方法の1つです。騒がしい場所ではタッチ操作や背面ボタンも使えます。"]),
    piece("speaker", "speaker", ["Handset speaker", "本体スピーカー"], C.speaker,
      [13.2, 6.5, 2.4], [-8.9, 29.4, -0.46], [-4, 21, -16],
      ["The speaker reads a reply aloud. The display can keep the key number or name visible at the same time.",
       "返答を音声で読み上げながら、大切な数値や名前を画面に表示しておけます。"],
      { radius: 1.8 }),
    piece("wake", "button", ["Rear wake button", "背面の起動ボタン"], C.caseLight,
      [9.9, 9.9, 3.6], [-15.2, -19, -2.1], [-13, -10, -27],
      ["The round button toggles between standby and listening while the card is on.",
       "電源が入っているときに背面の丸いボタンで待機状態と聞き取り状態を切り替えます。"],
      { shape: "cylinder", finish: "plastic" }),
    ...[-1, 1].map(sign => piece(sign === 1 ? "dock-data" : "dock-control", "port",
      sign === 1 ? ["Charging and data pads", "充電・データ端子"] : ["Dock control pads", "ドック制御端子"], "#cda965",
      [12.2, 3.6, 1.25], [sign * 15.43, -29.8, -2.37], [sign * 11, -19, -21],
      sign === 1
        ? ["One group of four contacts carries power and USB data. The USB-C socket itself is on the separate dock.",
           "4つの接点が電源とUSB通信を受け持ちます。USB-C端子は別体のドックにあります。"]
        : ["A second group carries control and I²C signals between the dock and the card.",
           "もう一方の接点はドックと本体の間で制御信号とI²C通信を受け持ちます。"],
      { opens: "z", finish: "metal", radius: 0.6 })),
  ],
};

const unit: Study = {
  ...specification("m5stack-unitv2-gc2145", "M5Stack UnitV2 GC2145", [24, 48, 18.5], 4, [
    docs + "unit/UnitV2",
    "https://shop.m5stack.com/products/unitv2-ai-camera-gc2145",
    drawings + "1051/U078-D_Model_Size_page_01.png",
  ], "U078-D in portrait. The dimension drawing identifies the 24 × 48 mm front and 18.5 mm side. Clip and stand are separate."),
  parts: [
    piece("front", "shell-front", ["Camera surround", "カメラの前面パネル"], "#398cdf",
      [23.75, 33.55, 1.2], [0, 6.83, 8.65], [0, 0, 34],
      ["The V-shaped front surrounds the lens. Three narrow openings sit beside the camera.",
       "V字型の前面パネルがレンズを囲みます。レンズの脇には細い開口部が3つ並びます。"],
      { outline: [[-11.875, 16.775, 3.8], [-11.875, 1.1, 0.5], [0, -16.775, 0.65],
          [11.875, 1.1, 0.5], [11.875, 16.775, 3.8]],
        cutouts: [
          { shape: "circle", size: [9.65, 9.65], offset: [0, 5.07] },
          ...[6.5, 8.05, 9.6].map((x, i) => ({
            shape: "rect" as const, size: [0.8, i === 1 ? 2 : 3] as XY, offset: [x, 5.07] as XY, radius: 0.38,
          })),
        ] }),
    piece("frame", "shell-front", ["Blue front shell", "青いフロントケース"], "#257ed4",
      [23.8, 47.7, 8.12], [0, 0, 3.94], [0, 0, 12],
      ["The front section frames the optical assembly. The detachable clip and stand are separate accessories.",
       "前側のケースが光学部を囲みます。着脱式クリップとスタンドは本体とは別の付属品です。"],
      { radius: 3.8, hollow: { wall: 0.97, floor: "front" },
        cutouts: [{ shape: "circle", size: [9.8, 9.8], offset: [0, 11.9] },
          { shape: "rect", size: [4.3, 3.5], offset: [8, 11.9], radius: 0.7 }] }),
    piece("camera", "camera", ["GC2145 camera", "GC2145カメラ"], C.camera,
      [9.35, 9.35, 5.2], [0, 11.9, 5.87], [0, 10, 23],
      ["The 1080p color camera has a 68° field of view. The specified depth of field starts at 60 cm, so allow working distance for a parts tray.",
       "1080pのカラーカメラで画角は68度です。被写界深度は60cmからなので、部品トレーを撮るときは距離を確保します。"],
      { shape: "cylinder", facing: "front", finish: "glass" }),
    piece("sensor-board", "pcb", ["Camera flex board", "カメラ用フレキ基板"], "#c78430",
      [15.2, 12, 0.6], [0, 11, 2.83], [-11, 12, 5],
      ["The flexible board carries the image sensor’s signals to the processor. Image capture and recognition are separate tasks.",
       "フレキ基板で撮像センサーの信号をプロセッサーに伝えます。画像の取り込みと認識処理は別の仕事です。"],
      { radius: 0.9 }),
    microphone([8, 11.9, 4.12], [15, 10, 9],
      ["A built-in microphone captures sound independently of the camera’s image stream.",
       "内蔵マイクが映像とは別に周囲の音を拾います。"]),
    piece("back", "shell-back", ["Vented rear shell", "通気口付き背面ケース"], "#2171c8",
      [24, 47.75, 9.05], [0, 0, -4.725], [0, 0, -36],
      ["Rear vents open near the fan. The case also has a mounting area for a clip or stand.",
       "背面のファン付近に通気口があります。クリップやスタンドを固定するための取り付け部もあります。"],
      { radius: 4, hollow: { wall: 1.05, floor: "back" }, cutouts: [
        ...[-6, -3, 0, 3, 6].map(x => ({
          shape: "rect" as const, size: [1.45, 5.4] as XY, offset: [x, 18.5] as XY, radius: 0.65,
        })),
        ...[0, 1, 2, 3].map(i => ({
          shape: "rect" as const, size: (i % 2 ? [1.3, 5.7] : [5.7, 1.3]) as XY,
          offset: [[0, -6], [5.9, -12], [0, -18], [-5.9, -12]][i] as XY, radius: 0.62,
        })),
      ] }),
    piece("board", "pcb", ["Linux main board", "Linux制御基板"], C.pcbDark,
      [21.3, 40, 1.15], [0, 0, 0.69], [0, 0, -2],
      ["This board runs embedded Linux and can exchange recognition results over a local network. Wi-Fi uses the 2.4 GHz band.",
       "組み込みLinuxを実行し、ローカルネットワークで認識結果をやり取りできます。Wi-Fiは2.4GHz帯に対応します。"],
      { radius: 2.3 }),
    chip("processor", ["SigmaStar SSD202D", "SigmaStar SSD202Dプロセッサー"],
      [10, 10, 1.9], [-4, 7.9, -1], [-13, 8, -16],
      ["Two Cortex-A7 cores run at 1.2 GHz. The module pairs them with 128 MB of DDR3 working memory.",
       "2つのCortex-A7コアが1.2GHzで動作します。作業用のDDR3メモリーは128MBです。"]),
    chip("flash", ["512 MB NAND", "512MB NANDメモリー"],
      [6.3, 8.4, 1.4], [5.7, 7, -0.74], [14, 5, -13],
      ["Onboard NAND keeps data without power. It is distinct from the removable microSD card.",
       "NANDは電源が切れてもデータを保持します。取り外せるmicroSDカードとは別の内蔵メモリーです。"]),
    piece("fan", "motor", ["Cooling fan", "冷却ファン"], C.caseDark,
      [14, 14, 5.3], [0, -12, -4.4], [0, -8, -22],
      ["The built-in fan moves air through the housing while the processor works on camera frames.",
       "プロセッサーがカメラの画像を処理する間、内蔵ファンがケース内に空気を流します。"],
      { shape: "cylinder", finish: "matte-plastic",
        cutouts: Array.from({ length: 7 }, (_, i) => {
          const a = i * Math.PI * 2 / 7;
          return { shape: "circle", size: [2.8, 2.8], offset: [Math.cos(a) * 4.7, Math.sin(a) * 4.7] };
        }) }),
    piece("storage", "port", ["microSD slot", "microSDカードスロット"], C.connector,
      [12.6, 14.6, 2.1], [-5.6, -5.7, 2.47], [-17, -4, 10],
      ["M5Stack includes a 32 GB microSD card with this kit. The slot is marked TF on the case.",
       "このキットには32GBのmicroSDカードが付属します。ケースのスロット表記はTFです。"],
      { opens: "x", radius: 0.42 }),
    usb([0, 20.95, -2.38], [0, 17, -10],
      ["The USB connection presents a network interface to a computer. The camera can communicate locally even without Wi-Fi.",
       "USBでパソコンとつなぐとネットワークインターフェースとして認識されます。Wi-Fiがない場所でも直接通信できます。"]),
    piece("uart", "port", ["UART output", "UART出力端子"], C.caseWhite,
      [10.2, 5.6, 4.1], [0, 21.2, 4.13], [0, 19, 7],
      ["The built-in recognition service sends JSON over UART. A separate controller can use those results to update a counter.",
       "内蔵の認識サービスは結果をJSON形式でUARTに出力します。別のコントローラーで件数表示を更新できます。"],
      { opens: "y", radius: 0.3 }),
    piece("button", "button", ["Button", "操作ボタン"], "#175fa8",
      [6.3, 3.5, 3.8], [0, -22.25, -3.5], [0, -13, -9],
      ["The module provides a physical button alongside its camera and microphone inputs.",
       "カメラとマイクに加え、指で操作できる物理ボタンがあります。"],
      { radius: 0.8, finish: "matte-plastic" }),
  ],
};

export const atomStudies: Study[] = [
  controller("camera"), card, voice(false), controller("original"),
  controller("display"), voice(true), unit,
];
