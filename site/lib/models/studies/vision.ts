import type { Study, StudyPart } from "./study";

// These are inspection drawings. The maker's outline constrains the assembly,
// while individual component sizes and exploded positions are illustrative.
// A camera part includes the viewer's extra 0.68 mm of optics on its facing side.
type V = StudyPart["size"];
type Detail = Partial<Pick<StudyPart,
  "shape" | "axis" | "facing" | "finish" | "opens" | "windows" | "radius" |
  "cutouts" | "hollow" | "display" | "displayResolution" | "glow"
>>;
type Hole = NonNullable<StudyPart["cutouts"]>[number];
type Mark = NonNullable<StudyPart["windows"]>[number];

function part(
  id: string, kind: StudyPart["kind"], name: string, nameJa: string,
  color: string, size: V, position: V, explode: V,
  lesson: string, lessonJa: string, detail: Detail = {},
): StudyPart {
  return { id, kind, name, nameJa, color, size, position, explode, lesson, lessonJa, ...detail };
}

function dimensions([w, h, t]: V, url: string, note?: string): Study["dimensions"] {
  const source = (value: number) => ({ value, url, ...(note && { approx: true, note }) });
  return { w: source(w), h: source(h), t: source(t) };
}

const hole = (x: number, y: number, d: number): Hole =>
  ({ shape: "circle", offset: [x, y], size: [d, d] });
const slot = (x: number, y: number, w: number, h: number, radius = .3): Hole =>
  ({ shape: "rect", offset: [x, y], size: [w, h], radius });
const dot = (x: number, y: number, d: number, color: string): Mark =>
  ({ size: [d, d], offset: [x, y], color });
const corners = (x: number, y: number, d: number) =>
  [-x, x].flatMap(a => [hole(a, -y, d), hole(a, y, d)]);

const ink = "#12161a", carbon = "#292e34", slate = "#47505a";
const steel = "#bac3c8", brass = "#e4b956", green = "#166648";
const barrel = { shape: "cylinder", finish: "anodized" } as const;
const metal = { finish: "metal" } as const;
const seam = { finish: "matte-plastic", radius: 2 } as const;

const seeed = "https://wiki.seeedstudio.com/recamera_2002_series_hardware_and_specs/";
const lights = corners(6.5, 7.4, 5);
const recamera: Study = {
  deviceId: "seeed-recamera-2002w-8gb",
  name: "Seeed Studio reCamera 2002w 8GB",
  orientation: "upright", shape: "box", cornerRadius: 5.5,
  dimensions: dimensions([40, 40, 36.5], seeed),
  sources: [seeed, "https://www.seeedstudio.com/reCamera-2002w-8GB-p-6250.html",
    "https://wiki.seeedstudio.com/recamera_getting_started/"],
  parts: [
    part("mounting-back", "shell-back", "Magnetic rear cover", "磁石付きの背面カバー", carbon,
      [39.2, 39.2, 8.1], [0, 0, -14.2], [0, 0, -42],
      "The back carries magnets. Rotate the model to compare its four corner recesses with the fasteners around the lens.",
      "背面には磁石が内蔵されています。モデルを回して、四隅のくぼみとレンズ側のねじの位置を見比べてみましょう。",
      { radius: 5.4, cutouts: corners(12.8, 12.8, 2.9), finish: "matte-plastic" }),
    part("usb-c", "port", "USB-C interface", "USB-C端子", steel,
      [.26, 11, 4.3], [-19.77, 0, -12.9], [-25, 0, -24],
      "A computer can reach the camera’s web interface over USB. That is a useful first connection before choosing a network.",
      "USB接続でパソコンからカメラの設定画面を開けます。ネットワークを選ぶ前に使える接続方法です。",
      { opens: "x", radius: .12 }),
    part("ethernet", "port", "Ethernet cable socket", "有線通信ケーブル用端子", slate,
      [.28, 10.5, 5.5], [19.77, 0, -13.6], [25, 0, -24],
      "The small side socket uses the supplied Ethernet adapter cable for a 100 Mb/s wired link.",
      "側面の小さな端子です。付属の変換ケーブルを使うと、毎秒100メガビットの有線通信ができます。",
      { shape: "box", opens: "x" }),
    part("micro-sd", "port", "Removable storage slot", "記録カードスロット", slate,
      [14, .28, 3.4], [1.5, -19.77, -12.9], [0, -23, -22],
      "An optional microSD card adds removable storage. The 8 GB in this camera’s name refers to its built-in eMMC.",
      "別売のmicroSDカードで保存先を増やせます。機種名の8GBは本体内蔵のeMMCの容量です。",
      { opens: "y", radius: .15 }),
    part("base-board", "pcb", "B101 base board", "B101 接続基板", green,
      [30, 30, 1.3], [0, 0, -8.6], [0, 0, -18],
      "The B101 brings the external connections together. In the exploded view, find the gap between this board and the compute board.",
      "外部端子をまとめた基板です。分解表示で演算基板との間隔を確認できます。",
      { radius: 2.4, cutouts: corners(12.5, 12.5, 2.4) }),
    part("center-frame", "shell-back", "Silver center frame", "銀色の中枠", "#bbc1c3",
      [39.7, 39.7, 18.7], [0, 0, -.57], [-40, 0, -3],
      "The silver band separates the two dark covers. Its open center surrounds the stack of boards.",
      "黒い前後のカバーの間にある銀色の枠です。中央の空間に基板が重なります。",
      { finish: "anodized", radius: 5.5, cutouts: [
        slot(0, 0, 30.8, 30.8, 2.9),
        ...Array.from({ length: 9 }, (_, i) => (i - 4) * 3.15)
          .flatMap(a => [-17.63, 17.63].flatMap(b => [slot(a, b, 1.1, .62, 0), slot(b, a, .62, 1.1, 0)])),
      ] }),
    part("core-board", "pcb", "C101 wireless core", "C101 無線対応の演算基板", green,
      [30, 30, 1.4], [0, 0, -1.9], [0, 0, 0],
      "This 2002w core includes Wi-Fi and Bluetooth. Look for the letter w when comparing it with the wired 2002.",
      "2002wの演算基板はWi-FiとBluetoothに対応します。有線モデルと見分ける目印は型番末尾のwです。",
      { radius: 2.5, cutouts: corners(12.5, 12.5, 2.4) }),
    part("sg2002", "chip", "SG2002 vision processor", "SG2002 画像処理チップ", carbon,
      [12.5, 12.5, 1.5], [-3, 1, -.3], [15, 16, 10],
      "This processor can run object detection in the camera. A counting flow can send a number to another device while keeping frames local.",
      "カメラ内で物体を検出できます。個数を数える処理なら画像を手元に残し、数だけを別の機器へ送れます。"),
    part("sensor-board", "pcb", "S101 sensor board", "S101 撮像基板", green,
      [30, 30, 1.3], [0, 0, 7.8], [0, 0, 20],
      "The S101 groups the OV5647 image sensor, microphone and white lights. The board is a separate layer from the SG2002.",
      "撮像素子とマイク、白色の照明をまとめた基板です。SG2002を載せた演算基板とは別の層にあります。",
      { radius: 2, cutouts: corners(12.5, 12.5, 2.4) }),
    part("ov5647", "camera", "OV5647 camera", "OV5647 カメラ", ink,
      [7.4, 7.4, 8.5], [0, 0, 12.9], [0, 0, 40],
      "The central lens feeds a 5 MP sensor. Compare its still-image resolution with a 1920 × 1080 video frame at 30 fps.",
      "中央のレンズの奥に500万画素の撮像素子があります。静止画と毎秒30コマのフルHD動画で解像度を比べてみましょう。",
      barrel),
    part("fill-lights", "led", "Four white fill lights", "白色の補助照明4灯", "#f8eac0",
      [20.7, 22.1, 1.2], [0, 0, 14.7], [0, 0, 49],
      "Four openings expose the white lights around the lens. A single plate groups them here so you can compare their positions.",
      "レンズを囲む4つの穴から白色の光が出ます。位置関係が分かるよう、図では照明を1枚の板で表しています。",
      { radius: 3.2, glow: "#513b16", cutouts: [hole(0, 0, 9.4)] }),
    part("microphone", "mic", "Microphone inlet", "マイクの集音口", slate,
      [1.65, 1.65, 2.6], [-12.2, -7.4, 15.1], [-21, -17, 39],
      "Find the small inlet to the left of the lower light. It serves the microphone on the sensor board.",
      "左下の照明の外側にある小さな穴です。撮像基板のマイクへ音を通します。", barrel),
    part("front-collar", "shell-front", "Sensor surround", "撮像部の外枠", carbon,
      [39.8, 39.8, 6.6], [0, 0, 12.2], [-35, 10, 35],
      "The raised front section leaves space between the flat sensor board and the outer face of the lens.",
      "前面の厚みがある部分です。平らな撮像基板とレンズの先端の間に空間を確保しています。",
      { radius: 5.5, finish: "matte-plastic", hollow: { wall: 2.6 } }),
    part("front-bezel", "shell-front", "Optical faceplate", "レンズ側の前面パネル", ink,
      [40, 40, 2.6], [0, 0, 16.91], [0, 0, 68],
      "Start at the center and count the four large light windows. The three much smaller dots to the right belong to the status indicators.",
      "中央から周囲を見ると、大きな照明窓が4つあります。右側に縦に並ぶ小さな3つの点は状態表示用です。",
      { radius: 5.5, finish: "matte-plastic",
        cutouts: [hole(0, 0, 8.2), ...lights, hole(-12.2, -7.4, 2)],
        windows: [
          ...[-12.8, 12.8].flatMap(x => [-12.8, 12.8].map(y => dot(x, y, 3.05, steel))),
          dot(7.35, 2.75, 1.15, "#639ae4"), dot(7.35, 0, 1.15, "#62ce87"), dot(7.35, -2.75, 1.15, "#e05350"),
        ],
      }),
  ],
};

const sipeed = "https://wiki.sipeed.com/hardware/en/maixcam/maixcam.html";
const maixcam: Study = {
  deviceId: "sipeed-maixcam",
  name: "Sipeed MaixCAM (2.3-inch display)",
  orientation: "upright", shape: "box", cornerRadius: 3.5,
  dimensions: dimensions([60, 44, 28], sipeed,
    "All outer dimensions, including the lens, are estimates from Sipeed’s case photos and 2.3-inch display diagonal. Cases and lenses vary."),
  sources: [sipeed, "https://wiki.sipeed.com/maixpy/static/image/maixcam.png",
    "https://wiki.sipeed.com/maixpy/doc/en/README_MaixCAM.html"],
  parts: [
    part("touchscreen", "screen", "2.3-inch IPS touchscreen", "2.3型タッチパネル", "#0a1321",
      [48.6, 32.4, 1.2], [0, 0, 13.35], [0, 0, 41],
      "The original screen has 552 × 368 pixels. The counter illustrates one way to show a detection total on the device.",
      "初代の画面は552×368画素です。図のカウンターは検出数を本体に表示する例です。",
      { display: "counter", displayResolution: [552, 368], radius: .45 }),
    part("display-rim", "shell-front", "Display bezel", "画面の縁", ink,
      [57.8, 41.8, 1.7], [0, 0, 13.05], [0, 0, 25],
      "The border frames a landscape display with a 3:2 aspect ratio. Rotate the unit to find the lens on the opposite face.",
      "横と縦の比が3対2の画面を囲む枠です。モデルを回すと、反対側にレンズがあります。",
      { radius: 3, cutouts: [slot(0, 0, 48.9, 32.7, .6)], finish: "matte-plastic" }),
    part("display-support", "shell-front", "Printed display cradle", "画面を支える外装", carbon,
      [60, 44, 3.7], [0, 0, 10.2], [0, 0, 12],
      "The enclosure shown here is the 3D-printed version with a display. Its size is estimated from Sipeed’s photos.",
      "画面を備えた3Dプリント製ケースの例です。外形寸法はメーカーの写真から見積もっています。",
      { radius: 3.5, finish: "matte-plastic" }),
    part("vented-side", "shell-back", "Vented side of the case", "通気口のある外装", "#353940",
      [17.7, 43.4, 8.8], [20.9, 0, 3.7], [28, 0, -12],
      "Turn to the camera side to see the grid of openings and a mounting hole below. The vent pattern is simplified.",
      "レンズ側から見ると、格子状の通気口の下に取り付け穴があります。通気口の形状は簡略化しています。",
      { radius: 2.3, finish: "matte-plastic", cutouts: [hole(1, -16.1, 3.3),
        ...Array.from({ length: 5 }, (_, i) => (i - 2) * 3.2)
          .flatMap(x => [-5, 3.8, 12.6].map(y => slot(x, y, 1.35, 6.75, 0)))],
      }),
    part("support-side", "shell-back", "Second stand attachment", "反対側の固定部", "#353940",
      [17.7, 43.4, 8.8], [-20.9, 0, 3.7], [-28, 0, -12],
      "The second mounting point sits across the exposed center board. Check the actual print before choosing a stand.",
      "中央の基板を挟んだ反対側にも固定穴があります。スタンドを選ぶ際には、お使いのケースの形状を確認してください。",
      { radius: 2.3, finish: "matte-plastic", cutouts: [hole(-1, -16.1, 3.3)] }),
    part("licheerv-core", "pcb", "LicheeRV Nano core board", "演算用の小型基板", "#212526",
      [22.9, 37.7, 1.2], [0, 0, 4.7], [0, 0, 0],
      "Two rows of 14 contacts run beside the camera. The board links the camera input, the display output and the processor.",
      "カメラの両側に14個ずつ端子が並びます。カメラ入力と画面出力をプロセッサーにつなぐ基板です。",
      { radius: .7, cutouts: Array.from({ length: 14 }, (_, i) => (i - 6.5) * 2.54)
        .flatMap(y => [hole(-10.16, y, 1.15), hole(10.16, y, 1.15)]) }),
    part("sg2002", "chip", "SG2002 processor", "SG2002 演算チップ", slate,
      [11.5, 11.5, 1.4], [-2, 3.9, 6.1], [-14, 16, 10],
      "The neural processor runs compatible vision models on the camera. Compare detection time with the time needed to draw the preview.",
      "対応する画像認識モデルを本体で実行できます。検出にかかる時間と、プレビューの描画にかかる時間を比べてみましょう。"),
    part("radio", "chip", "Wi-Fi 6 and Bluetooth LE", "無線通信モジュール", steel,
      [12.8, 8.6, 1.5], [0, -10, 6.2], [17, -13, 11],
      "The wireless module provides two connection options for the Wi-Fi edition shown here. Sipeed also offers Ethernet versions.",
      "この無線対応版ではWi-FiとBluetooth LEを使えます。有線通信に対応した別の仕様もあります。", metal),
    part("usb-c", "port", "USB-C interface", "USB-C端子", steel,
      [9.8, 7.7, 3.3], [0, -18.05, 2.3], [0, -23, -9],
      "The lower socket provides power and USB 2.0 data. Its Type-C shape alone does not tell you the transfer rate.",
      "下端にある給電とUSB 2.0通信用の端子です。端子の形だけでは通信速度を判断できません。", { opens: "y" }),
    part("microphone", "mic", "Analog microphone", "アナログマイク", steel,
      [3.1, 3.1, 1.4], [6.1, -8.8, 3.3], [17, -14, -14],
      "The board can sample sound alongside video. An audio trigger and a visual detection are separate signals.",
      "映像と一緒に音も取り込めます。音によるきっかけと画像認識の結果を別々の信号として扱えます。",
      { shape: "cylinder", finish: "metal" }),
    part("camera-link", "port", "22-contact camera connector", "カメラ用22極端子", "#dad9cc",
      [15.6, 3, 1.8], [0, 16.4, 3], [0, 20, -14],
      "The camera sends image data through CSI. A separate DSI interface carries the preview toward the display.",
      "撮像データはCSIで基板に入ります。画面へプレビューを送る経路には別のDSI端子を使います。",
      { shape: "box" }),
    part("sensor", "sensor", "4 MP GC4653 option", "GC4653 撮像素子の例", "#182c33",
      [16.2, 16.2, 1.5], [0, 5, 3.2], [0, 0, -17],
      "This study shows the GC4653 option. Sipeed also lists the OS04A10, so check the sensor model when choosing camera settings.",
      "ここではGC4653を図示しています。OS04A10にも対応するため、カメラ設定を選ぶ前に撮像素子の型番を確認しましょう。"),
    part("lens-seat", "shell-back", "Square lens base", "レンズの角形台座", carbon,
      [16.2, 16.2, 6.5], [0, 5, -.9], [0, 0, -29],
      "The square base surrounds the image sensor and supports the round lens barrel in this simplified view.",
      "撮像素子の周囲にある角形の台座です。図では円筒形の鏡筒を支える部分として示しています。", seam),
    part("lens", "camera", "Camera lens", "撮影レンズ", ink,
      [13.2, 13.2, 9], [0, 5, -8.75], [0, 0, -45],
      "The lens faces away from the display. Its projection from the case changes with the installed optics.",
      "画面とは反対の方向を向くレンズです。ケースからの突き出し量はレンズによって変わります。",
      { ...barrel, facing: "back" }),
  ],
};

const piBrief = "https://pip-assets.raspberrypi.com/categories/1044-raspberry-pi-ai-camera/documents/RP-008147-DS-1-ai-camera-product-brief.pdf";
const piAi: Study = {
  deviceId: "raspberry-pi-ai-camera",
  name: "Raspberry Pi AI Camera",
  orientation: "upright", shape: "board", cornerRadius: 1.5,
  dimensions: dimensions([25, 24, 11.9], piBrief),
  sources: [piBrief, "https://www.raspberrypi.com/products/ai-camera/",
    "https://www.raspberrypi.com/documentation/accessories/ai-camera.html",
    "https://www.raspberrypi.com/news/raspberry-pi-ai-camera-on-sale-now/"],
  parts: [
    part("sensor-pcb", "pcb", "Camera module board", "カメラモジュール基板", "#12805a",
      [25, 24, 1], [0, 0, -2.05], [0, 0, 0],
      "This board shares its outline and mounting pattern with Camera Module 3. The AI Camera needs more space in front for the larger optics.",
      "外形と取り付け穴の配置はカメラモジュール3と共通です。AIカメラはレンズが大きいため、前方により広い空間が必要です。",
      { radius: 1.5, cutouts: [-10.5, 10.5].flatMap(x => [hole(x, 10, 3.5), hole(x, -2.5, 3.5)]),
        windows: [-8.7, -7.4, -6.1, -4.8].map(x => dot(x, 7.8, .83, brass)) }),
    part("upper-mounts", "stand", "Upper mounting pair", "上側の固定穴", brass,
      [24.55, 3.65, .22], [0, 10, -2.72], [0, 10, -6],
      "The two upper holes are 21 mm apart, center to center. A single strip represents the metal around both holes in this view.",
      "上の2穴は中心間の距離が21ミリです。図では穴の周りの金属部分を1本の帯で表しています。",
      { radius: .95, cutouts: [hole(-10.5, 0, 2.2), hole(10.5, 0, 2.2)], ...metal }),
    part("lower-mounts", "stand", "Lens-height mounting pair", "レンズと同じ高さの固定穴", brass,
      [24.55, 3.65, .22], [0, -2.5, -2.72], [0, -5, -7],
      "The lower holes line up with the optical axis, 12.5 mm below the upper pair. The lens sits below the center of the PCB.",
      "上の穴から12.5ミリ下にある2穴の間にレンズの中心があります。基板の中心より少し下です。",
      { radius: .95, cutouts: [hole(-10.5, 0, 2.2), hole(10.5, 0, 2.2)], ...metal }),
    part("rp2040", "chip", "RP2040 controller", "RP2040 制御チップ", carbon,
      [7, 7, 1.3], [-3.9, 3.9, -3.3], [-9, 4, -14],
      "The RP2040 manages transfers to the camera sensor. The neural network itself runs inside the IMX500.",
      "RP2040は撮像素子へのデータ転送を管理します。ニューラルネットワークの計算はIMX500内で行います。"),
    part("flash", "chip", "16 MB model cache", "16MBのモデル保存用メモリー", ink,
      [5, 4.2, 1.25], [5.1, 4.1, -3.28], [10, 4, -13],
      "The controller can reuse recently loaded models from this flash memory. That can shorten the next start with the same model.",
      "直前に使ったモデルをフラッシュメモリーから再利用できます。同じモデルなら次回の起動時間を短縮できる場合があります。"),
    part("ribbon-connector", "port", "Camera ribbon connector", "カメラケーブル用端子", "#ebe6d6",
      [19.6, 5.65, 2.55], [0, -9.12, -3.9], [0, -14, -12],
      "The flat cable carries the image and inference results to a Raspberry Pi. The two supplied cable types fit different Pi camera connectors.",
      "フラットケーブルで画像と推論結果を送ります。接続先のラズベリーパイの端子に合わせて、付属の2種類から選べます。",
      { radius: .4, windows: Array.from({ length: 15 }, (_, i) => dot(i - 7, 2.28, .53, brass)) }),
    part("cable-lock", "port", "Ribbon retention bar", "ケーブルの固定具", "#48372e",
      [18.3, 2.25, .62], [0, -10.7, -5.56], [0, -23, -18],
      "The narrow bar marks the cable side of the socket. A camera cable needs clearance beyond this edge of the board.",
      "この細い部分がケーブルの出る側です。基板の端よりも外側に、ケーブルを通す余裕が必要です。",
      { radius: .24 }),
    part("imx500", "sensor", "Sony IMX500", "ソニー製撮像素子 IMX500", "#18242e",
      [12.8, 16.5, 1.1], [0, -.15, -.93], [0, 1, 10],
      "This 12.3 MP sensor forms a picture and runs a neural network. The network may use a smaller crop than the full frame.",
      "1230万画素の撮像素子の内部で画像を作り、推論も実行します。推論では画像の一部だけを使う場合があります。",
      { radius: .32, windows: [{ size: [6.2, 4.7], offset: [0, -2.35], color: "#463c65" }] }),
    part("lens-block", "shell-front", "Lens housing", "レンズの保持枠", carbon,
      [12.5, 12.5, 3.4], [0, -2.5, 1.4], [0, 0, 19],
      "The square housing sets the lens over the sensor. In the exploded view, follow the line through the opening to the imaging area.",
      "角形の枠が撮像素子の上にレンズを保持します。分解表示で中央の穴から撮像面まで光の通り道をたどれます。",
      { radius: .75, cutouts: [hole(0, 0, 6.6)], finish: "matte-plastic" }),
    part("lens", "camera", "Adjustable-focus lens", "手動でピントを合わせるレンズ", ink,
      [8.6, 8.6, 2.05], [0, -2.5, 4.19], [0, 0, 29],
      "The lens has a 4.74 mm focal length. Compare the sharpness of near and distant details in a single still image.",
      "焦点距離は4.74ミリです。1枚の静止画の中で、近くと遠くの細部がそれぞれどう写るか比べてみましょう。",
      barrel),
  ],
};

// Both OAK drawings dimension the optical axis from the bottom. Keep the
// 75 mm stereo baseline intact and model the distinct undersides on each kit.
function oak(s2: boolean): Study {
  const sheet = s2
    ? "https://raw.githubusercontent.com/luxonis/oak-hardware/master/DM9098_OAK-D-S2/Datasheet/OAK-D-S2_Datasheet.pdf"
    : "https://raw.githubusercontent.com/luxonis/oak-hardware/master/DM9095_OAK-D-LITE_DepthAI_USB3C/Datasheet/OAK-D-Lite_Datasheet.pdf";
  const [w, h, t]: V = s2 ? [97, 29.5, 22.9] : [91, 28, 17.5];
  const z = t / 2, bottom = -h / 2;
  const opticalY = bottom + (s2 ? 19.51 : 19);
  const mountY = bottom + (s2 ? 12 : 18.5);
  const usbX = s2 ? 13.5 : -15.5, tripodX = s2 ? -37.5 : 30;
  const mono = s2 ? "OV9282" : "OV7251", rgb = s2 ? "IMX378" : "IMX214";
  const ribDepth = s2 ? 7.3 : 2.9;
  const lensDepth = z - 1.25;
  const side = s2 ? "#464a51" : "#23272e";
  const slotXs = Array.from({ length: s2 ? 27 : 31 }, (_, i) =>
    (i - (s2 ? 13 : 15)) * (s2 ? 3.35 : 2.82));
  const stereo = (x: number) => part(
    x < 0 ? "stereo-left" : "stereo-right", "camera",
    (x < 0 ? "Left" : "Right") + " monochrome camera · " + mono,
    (x < 0 ? "正面左のモノクロカメラ " : "正面右のモノクロカメラ ") + mono,
    s2 ? "#222832" : "#393e46", [7.8, 7.8, lensDepth], [x, opticalY, lensDepth / 2 + .1],
    [Math.sign(x) * 17, 12, 35],
    x < 0
      ? s2 ? "This 1280 × 800 sensor uses a global shutter. Each frame captures the whole view at the same instant."
        : "This 640 × 480 global-shutter sensor captures one half of the stereo pair. Look for a textured edge visible in both views."
      : "The two outer lenses sit 75 mm apart. Compare where the same edge falls in each image to see how depth is inferred.",
    x < 0
      ? s2 ? "1280×800画素の撮像素子です。グローバルシャッターで画面全体を同時に露光します。"
        : "640×480画素のグローバルシャッター式です。左右の画像の両方に写る、模様のある輪郭を探してみましょう。"
      : "外側のレンズの間隔は75ミリです。同じ輪郭が左右の画像でどれだけずれるかを見ると、奥行きが分かる仕組みを確認できます。",
    barrel,
  );

  return {
    deviceId: s2 ? "luxonis-oak-d-s2" : "luxonis-oak-d-lite",
    name: s2 ? "Luxonis OAK-D S2" : "Luxonis OAK-D Lite",
    orientation: "upright", shape: "box", cornerRadius: s2 ? 4.5 : 4.9,
    dimensions: dimensions([w, h, t], sheet),
    sources: [sheet, s2 ? "https://docs.luxonis.com/hardware/products/oak-d-s2"
      : "https://docs.luxonis.com/hardware/products/oak-d-lite",
      s2 ? "https://shop.luxonis.com/products/oak-d-s2" : "https://shop.luxonis.com/products/oak-d-lite-1"],
    parts: [
      part("rear-fins", "shell-back", "Rear cooling fins", "背面の放熱フィン", side,
        [w - 2.4, h - 2, ribDepth - .12], [0, 0, -z + ribDepth / 2], [0, 0, -50],
        s2 ? "The S2 has a deep ribbed back. Compare its side profile with the shallower OAK-D Lite before choosing a bracket."
          : "The shallow ribs on the back increase the surface exposed to air. Turn the unit sideways to see their height.",
        s2 ? "背面には奥行きのあるフィンがあります。固定具を選ぶ前に、薄型のライト版と側面の形を見比べてください。"
          : "背面の浅い溝によって空気に触れる面積が増えます。横から見るとフィンの高さが分かります。",
        { radius: 3.7, finish: "anodized", cutouts: [
          ...slotXs.filter(x => Math.abs(Math.abs(x) - 37.5) > 4.3)
            .map(x => slot(x, 0, s2 ? 1.35 : 1.1, Math.abs(x) > 40 ? h - 10 : h - 5.9, 0)),
          hole(-37.5, mountY, 5.6), hole(37.5, mountY, 5.6),
        ] }),
      part("mount-plate", "shell-back", "Rear M4 mounting pair", "背面のM4固定穴", carbon,
        [w - .8, h - 1, 1.55], [0, .15, -z + ribDepth + .825], [0, 0, -30],
        "The rear holes are 75 mm apart. They share the stereo pair’s spacing, but their vertical position comes from the mounting drawing.",
        "背面の固定穴は左右に75ミリ離れています。左右のカメラと同じ間隔でも、高さは取り付け図で別に確認します。",
        { radius: 4, finish: "anodized", cutouts: [hole(-37.5, mountY - .15, 4), hole(37.5, mountY - .15, 4)] }),
      part("vision-chip", "chip", "RVC2 vision processor", "RVC2 画像処理チップ", ink,
        [13.5, 13.5, 1.15], [5, 1, -1.79], [12, 5, -18],
        "The camera can detect objects and calculate depth on the device. Compare a detection box with the depth inside that box.",
        "物体の検出と奥行きの計算をカメラ内で行えます。検出枠の位置と、枠内の奥行きを見比べてみましょう。"),
      part("imu", "sensor", "Inertial sensor", "慣性センサー", slate,
        [4.2, 4.2, .92], [-13, -3, -1.69], [-14, -11, -18],
        s2 ? "Current specifications list a nine-axis BNO086. Some earlier units use a six-axis BMI270, so check the actual sensor before relying on a magnetometer."
          : "The BMI270 measures acceleration and angular velocity. The Kickstarter edition shipped without this sensor.",
        s2 ? "現行仕様は9軸のBNO086です。初期の一部には6軸のBMI270を採用しているため、地磁気を使う場合は実機の型番を確認しましょう。"
          : "BMI270で加速度と角速度を測ります。クラウドファンディングで出荷された初期版にはこのセンサーがありません。"),
      part("vision-board", "pcb", "Vision electronics", "画像処理基板", s2 ? "#223439" : "#24372f",
        [w - 6, h - 6.5, 1.1], [0, .55, -.61], [0, 0, 0],
        "The outer cameras form a depth pair. The center camera adds color, so the three images have different jobs.",
        "両端のカメラで距離を求め、中央のカメラで色を記録します。3つの映像はそれぞれ役割が異なります。",
        { radius: 2.75 }),
      part("case", "shell-back", "Stereo camera enclosure", "ステレオカメラの筐体", side,
        [w, h - .65, t - ribDepth - 3.3], [0, .325, ribDepth / 2], [-12, -24, -8],
        s2 ? "This study shows the standard USB S2. Its front has three optical openings and no infrared projector."
          : "The standard Lite relies on visible detail for stereo matching. Plain, untextured surfaces can be difficult to match.",
        s2 ? "標準のUSB接続版を示しています。正面には3つの光学窓があり、赤外線投光器は搭載していません。"
          : "ライト版は映像に写る模様を手がかりにして左右の画像を照合します。無地の面では対応する場所を見つけにくくなります。",
        { radius: 4.4, hollow: { wall: 1.6 }, finish: "anodized" }),
      part("usb-c", "port", "Underside USB-C", "底面のUSB-C端子", steel,
        [11, .48, 4.8], [usbX, bottom + .33, 2.2], [s2 ? 7 : -7, -25, 2],
        s2 ? "Look underneath the camera. The USB-C connector carries power and data, with the small indicator nearby."
          : "The USB-C connector sits off center underneath the camera. Allow space for the cable as well as the camera body.",
        s2 ? "底面にある給電と通信用の端子です。すぐ近くに小さな表示灯があります。"
          : "底面の中央から少しずれた位置にあります。設置するときはカメラ本体のほかにケーブルの空間も必要です。",
        { opens: "y", radius: .2 }),
      part("tripod-socket", "stand", "Quarter-inch tripod socket", "三脚用のねじ穴", ink,
        [6.3, .56, 6.3], [tripodX, bottom + .3, -1], [Math.sign(tripodX) * 11, -23, -10],
        "The single ¼-20 mounting point faces down. It offers a different mounting direction from the pair of holes on the back.",
        "底面にある1か所の三脚用ねじ穴は1/4インチの規格です。背面の2穴とは固定する方向が異なります。",
        { shape: "cylinder", axis: "y", finish: "metal" }),
      ...(s2 ? [part("status-led", "led", "Bottom indicator", "底面の表示灯", "#89b8bf",
        [1.1, .49, 1.1], [0, bottom + .32, .5], [0, -29, 10],
        "The indicator is visible from below. The three windows facing the scene are all cameras.",
        "表示灯は下から見えます。被写体を向いた正面の3つの窓はすべてカメラです。",
        { shape: "cylinder", axis: "y", glow: "#174248" })] : []),
      stereo(-37.5),
      part("color-camera", "camera", rgb + " color camera", rgb + " カラーカメラ", carbon,
        [7.8, 7.8, lensDepth], [0, opticalY, lensDepth / 2 + .1], [0, 19, 40],
        s2 ? "The 12 MP color sensor uses a rolling shutter. Its image may look different from the global-shutter views when an object moves."
          : "The 13 MP center camera provides color detail. Both fixed-focus and autofocus versions exist, so check the variant for close work.",
        s2 ? "1200万画素のカラー撮像素子はローリングシャッター式です。動く物体の写り方が左右のカメラと異なることがあります。"
          : "中央の1300万画素カメラで色や細部を捉えます。近くを撮るときは、固定焦点版と自動焦点版のどちらかを確認しましょう。",
        barrel),
      stereo(37.5),
      part("optical-mask", "shell-front", "Three-aperture front panel", "カメラ窓が3つある前面パネル", "#101116",
        [w - 1.6, h - 1.6, 1.52], [0, 0, z - .8], [0, 0, 60],
        s2 ? "All three optical centers are 19.51 mm above the base in the mechanical drawing. The centerline is above the middle of the case."
          : "All three cameras look out 19 mm above the base. Use the lens row as the height reference when framing a test target.",
        s2 ? "メーカー図面では3つのレンズの中心が底面から19.51ミリの高さに並びます。筐体の中央より上です。"
          : "3つのレンズの中心は底面から19ミリの位置にあります。テスト用の被写体を置くときは、この列の高さが目安です。",
        { radius: 4.1, finish: "plastic", cutouts: [-37.5, 0, 37.5].map(x => hole(x, opticalY, 8.45)) }),
    ],
  };
}

const ae3Spec = "https://openmv.io/products/openmv-ae3";
const ae3: Study = {
  deviceId: "openmv-ae3",
  name: "OpenMV AE3",
  orientation: "upright", shape: "board", cornerRadius: 1.65,
  dimensions: dimensions([30, 30, 9], ae3Spec),
  sources: [ae3Spec, "https://docs.openmv.io/v5.0.0/openmvcam/quickref/openmv-ae3.html"],
  parts: [
    part("main-board", "pcb", "Square camera board", "正方形のカメラ基板", "#c63231",
      [29.8, 29.5, .9], [0, .25, -2.65], [0, 0, 0],
      "The red board has four M1.6 mounting holes. The side contacts and the larger corner holes serve different purposes.",
      "赤い基板の四隅にはM1.6用の固定穴があります。側面の接点とは役割が異なります。",
      { radius: 1.65, cutouts: corners(13.1, 12.95, 1.8),
        windows: [
          ...[-13.35, 13.35].flatMap(x => [9.3, 6.4, 3.5, .6, -2.3, -5.2, -8.1]
            .filter(y => x < 0 || y > -6).map(y => dot(x, y, 1.63, brass))),
          ...[6.3, 7.5, 8.7, 9.9].map(x => dot(x, 14.2, .75, brass)),
        ],
      }),
    part("imu", "sensor", "Motion sensor", "慣性センサー", carbon,
      [3.7, 3.7, 1], [0, 8.5, -3.7], [0, 10, -18],
      "The accelerometer and gyroscope sit beneath the camera module. Their readings can help distinguish camera motion from movement in the scene.",
      "カメラの下に加速度センサーとジャイロがあります。カメラ自体の動きと被写体の動きを見分ける手がかりになります。"),
    part("board-link", "port", "Rear board connector", "背面の基板間端子", ink,
      [6.6, 3, 1.24], [0, -12.2, -3.8], [0, -12, -15],
      "The small connector on the reverse carries signals to a carrier or expansion board. Turn the model over to find it near the lower edge.",
      "拡張基板やキャリア基板との信号のやり取りに使います。裏返すと下端に見える小さな端子です。",
      { shape: "box", cutouts: [slot(0, 0, 5.2, 1.2, .15)] }),
    part("ensemble-e3", "chip", "Alif Ensemble E3 processor", "演算チップ Ensemble E3", "#aaa9a4",
      [8.35, 8.6, 1.16], [.4, -.72, -1.52], [0, -3, 15],
      "Two Cortex-M55 cores and two neural accelerators share this chip. Compare a simple motion trigger with a classifier in OpenMV IDE.",
      "2個のCortex-M55コアと2個の推論アクセラレーターを内蔵します。OpenMV IDEで簡単な動き検出と画像分類を比べられます。",
      { radius: .25, ...metal, windows: [dot(-3.43, -3.5, .55, slate)] }),
    part("octal-flash", "chip", "32 MB octal flash", "32MBのフラッシュメモリー", carbon,
      [7, 9, 1.25], [-8.05, -.78, -1.48], [-15, -2, 11],
      "The dark rectangular package provides persistent program and file storage. It is separate from the working memory inside the processor.",
      "黒い長方形の部品にプログラムやファイルを保存できます。プロセッサー内の作業用メモリーとは別の記憶装置です。",
      { radius: .22, windows: [dot(-2.75, 3.7, .56, slate)] }),
    part("wireless", "chip", "Wi-Fi and Bluetooth module", "無線通信モジュール", "#c8b89a",
      [6.15, 8.3, 1.45], [8.62, .6, -1.4], [15, 3, 11],
      "Wi-Fi and Bluetooth provide wireless links. For a parts counter, consider sending only the count after local inference.",
      "Wi-FiとBluetoothで通信できます。部品を数える用途なら、本体で認識して個数だけを送る方法があります。",
      { radius: .2, ...metal, windows: [dot(-2.35, 3.49, .52, carbon)] }),
    part("tof", "sensor", "8 × 8 time-of-flight sensor", "8×8区画の測距センサー", ink,
      [3.7, 7.5, 1.4], [-9.7, 10.27, -1.42], [-14, 11, 13],
      "This sensor reports distance in 64 zones. Its small depth grid and the color camera image have very different resolutions.",
      "64区画ごとに距離を測ります。カラー画像と比べて、奥行きの情報は大きな区画に分かれています。",
      { radius: .42, windows: [dot(0, 1.95, 1.3, "#3e5661"),
        { size: [2.15, .85], offset: [0, -.38], color: "#4c525d" }, dot(0, -2.45, 1.14, "#98567b")] }),
    part("mic", "mic", "Microphone", "マイク", steel,
      [1.7, 1.7, 1], [-6.68, 7.35, -1.63], [-12, 4, 21],
      "The small inlet next to the lens picks up sound. Sound detection can act as a trigger for image processing.",
      "レンズの横にある小さな集音口です。音を検出した時点で画像処理を始める使い方ができます。",
      { shape: "cylinder", windows: [dot(0, 0, .98, ink)] }),
    part("sensor-module", "sensor", "PAG7936 global shutter", "PAG7936 撮像素子", "#181b1e",
      [10.8, 10.55, 1.45], [0, 9.23, -1.39], [0, 2, 14],
      "The global shutter exposes the frame at once. The published modes include 1280 × 800 at 30 fps and 640 × 400 at 120 fps.",
      "画面全体を同時に露光する方式です。1280×800画素では毎秒30コマ、640×400画素では毎秒120コマで撮影できます。",
      { radius: .5, windows: [{ size: [4.6, 3.3], offset: [0, -.7], color: "#3d445f" }] }),
    part("lens-mount", "shell-front", "M8 lens mount", "M8レンズマウント", carbon,
      [10.1, 10.1, 1.68], [0, 8.5, .27], [0, 3, 25],
      "The M8 marking describes the lens mount. The standard lens has a separate focal length specification of 3.1 mm.",
      "M8はレンズの取り付け規格です。標準レンズの焦点距離は別の数値で、3.1ミリです。",
      { ...barrel, cutouts: [hole(0, 0, 5.3)] }),
    part("lens", "camera", "Color camera lens", "カラーカメラのレンズ", "#252728",
      [8.9, 8.9, 2.5], [0, 8.5, 2.45], [0, 3, 35],
      "The lens sits toward the upper edge, above the processor. Aim using the optical center when comparing a target with the range sensor.",
      "プロセッサーより上の、基板の上端に近い位置にあります。測距結果と比べるときはレンズの中心を目安に対象物を置きます。",
      barrel),
    part("qwiic", "port", "Qwiic connector", "センサー拡張端子", "#eddfc3",
      [7.1, 5.4, 2.75], [-7.03, -12.25, -.72], [-12, -13, 11],
      "The light-colored Qwiic socket is an expansion connection for peripherals. The wider metal socket beside it is USB-C.",
      "淡い色のQwiic端子は周辺機器の拡張用です。隣の幅が広い金属製の端子はUSB-Cです。",
      { radius: .34, windows: [-1.5, -.5, .5, 1.5].map(x => dot(x, 1.92, .52, brass)) }),
    part("usb-c", "port", "High-speed USB-C", "高速USB-C端子", steel,
      [10.15, 8.1, 2.96], [4.35, -10.85, -.61], [9, -14, 12],
      "This port links the camera to OpenMV IDE on a computer. Compare the preview frame rate with the processing rate on the board.",
      "パソコンのOpenMV IDEとカメラをつなぐ端子です。プレビューの更新速度と基板での処理速度を比べてみましょう。",
      { opens: "y", radius: .58 }),
    part("user-button", "button", "User button", "ユーザーボタン", "#ece4d5",
      [3.3, 4.35, 1.84], [13.31, -8.34, -1.19], [13, -10, 10],
      "An application can use this button to mark a frame of interest during a test, without a keyboard.",
      "アプリから操作を読み取れば、キーボードを使わずに試験中の気になるコマに印を付けられます。",
      { radius: .4 }),
  ],
};

export const visionStudies: Study[] = [recamera, maixcam, piAi, oak(false), oak(true), ae3];
