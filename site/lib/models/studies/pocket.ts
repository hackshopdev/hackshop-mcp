import { COLORS as C } from "../palette";
import type { Cutout, Vec3 } from "../types";
import type { Study, StudyPart } from "./study";

// Measured envelopes, illustrative internals. The layers group functions,
// not mechanical assemblies. On watches the envelope excludes the strap.
type Caption = [name: string, nameJa: string, lesson: string, lessonJa: string];
type Pair = [number, number];
type Detail = Pick<StudyPart, "shape" | "finish" | "windows" | "radius" | "axis" | "opens" | "cutouts" | "hollow" | "display" | "displayResolution" | "facing">;

function part(
  id: string, kind: StudyPart["kind"], color: string, size: Vec3, position: Vec3, explode: Vec3,
  [name, nameJa, lesson, lessonJa]: Caption, detail: Detail = {},
): StudyPart {
  return { id, kind, color, size, position, explode, name, nameJa, lesson, lessonJa, ...detail };
}

// The face and back share the same coordinate system as their apertures.
// Seat the camera bodies slightly deeper to leave room for the lens rings.
function seat(piece: StudyPart, side: 1 | -1, thickness: number): StudyPart {
  const [x, y] = piece.position;
  const inset = piece.kind === "camera" ? 0.7 : 0.04;
  return { ...piece, position: [x, y, side * (thickness / 2 - piece.size[2] / 2 - inset)] };
}

function aperture({ shape, size, position, radius }: StudyPart): Cutout {
  return {
    shape: shape === "cylinder" ? "circle" : "rect",
    size: [size[0] + 0.25, size[1] + 0.25], offset: [position[0], position[1]],
    radius: radius ?? 0.25,
  };
}

interface Pocket {
  deviceId: string;
  name: string;
  sources: [string, ...string[]];
  envelope: Vec3;
  radius: number;
  body: [color: string, finish: StudyPart["finish"], description: Caption];
  bezel: [color: string, description: Caption];
  front: StudyPart[];
  back: StudyPart[];
  inside: StudyPart[];
  edges: StudyPart[];
}

function pocket(spec: Pocket): Study {
  const { deviceId, name, sources, envelope: [w, h, t], radius, body, bezel, front, back, inside, edges } = spec;
  const url = sources[0];
  const width = w - (edges.some((p) => p.kind === "button") ? 1.6 : 0);
  const height = h - (edges.some((p) => p.kind === "port") ? 0.2 : 0);
  const lift = Math.round(h * 0.29);
  return {
    deviceId, name, sources, orientation: "upright", shape: "box", cornerRadius: radius,
    dimensions: { w: { value: w, url }, h: { value: h, url }, t: { value: t, url } },
    parts: [
      ...front.map((p) => seat(p, 1, t)),
      part("bezel", "shell-front", bezel[0], [width, height, 1], [0, 0, t / 2 - 0.5], [0, 0, lift],
        bezel[1], { radius, finish: "plastic", cutouts: front.map(aperture) }),
      ...inside,
      ...edges,
      ...back.map((p) => seat(p, -1, t)),
      part("housing", "shell-back", body[0], [width, height, t - 1], [0, 0, -0.5], [0, 0, -lift],
        body[2], { radius, finish: body[1], hollow: { wall: 0.75, floor: "back" }, cutouts: back.map(aperture) }),
    ],
  };
}

function display(width: number, resolution: Pair, lift: number, caption: Caption, content: StudyPart["display"] = "counter") {
  const height = Math.round(100 * width * resolution[1] / resolution[0]) / 100;
  return part("display", "screen", C.screenOff, [width, height, 0.95], [0, 0, 0], [0, 0, lift],
    caption, { displayResolution: resolution, display: content, radius: 0.5 });
}

function lens(id: string, at: Pair, diameter: number, explode: Vec3, caption: Caption) {
  return part(id, "camera", "#303842", [diameter, diameter, 0.9], [...at, 0], explode,
    caption, { shape: "cylinder", finish: "metal", facing: explode[2] < 0 ? "back" : "front" });
}

function grille(y: number, width: number, explode: Vec3, caption: Caption) {
  return part("speaker", "speaker", "#434a52", [width, 2, 0.9], [0, y, 0], explode, caption, {
    radius: 0.9,
    windows: Array.from({ length: 9 }, (_, i) => ({ size: [0.7, 0.7], offset: [(i - 4) * width / 10, 0], color: "#101215" })),
  });
}

function cell(size: Vec3, position: Vec3, explode: Vec3, caption: Caption) {
  return part("battery", "battery", "#b4bbc0", size, position, explode, caption, { finish: "metal", radius: 1.6 });
}

function socket(id: string, width: number, x: number, edgeY: number, explode: Vec3, caption: Caption) {
  return part(id, "port", C.connector, [width, 5, 3.2], [x, edgeY - Math.sign(edgeY) * 2.5, -0.3], explode,
    caption, { opens: "y", radius: 0.7 });
}

function fingerprint(y: number, color: string, caption: Caption) {
  return part("fingerprint", "sensor", color, [11, 11, 1], [0, y, 0], [28, -4, -24], caption, { shape: "cylinder" });
}

function sideKey(id: string, x: number, y: number, length: number, color: string, caption: Caption) {
  const sign = Math.sign(x);
  const travel = Math.abs(x) < 20 ? 11 : 22;
  return part(id, "button", color, [0.8, length, 2.4], [x - sign * 0.4, y, -0.25], [sign * travel, 2, 0],
    caption, { finish: "metal", radius: 0.38 });
}

// All phone and tablet chip packages sit on the illustrative board plane.
// Watch boards have a separate stack, above a smaller battery.
function board(size: Pair, at: Pair, color: string, caption: Caption) {
  return part("logic-board", "pcb", color, [...size, 0.7], [...at, -0.35], [0, 0, -1], caption, { radius: 2 });
}
function chip(id: string, size: Pair, at: Pair, explode: Vec3, caption: Caption) {
  return part(id, "chip", C.chip, [...size, 1.1], [...at, 0.55], explode, caption, { radius: 0.5 });
}

const mini = pocket({
  deviceId: "apple-ipad-mini-4", name: "Apple iPad mini 4 (2015)",
  sources: ["https://support.apple.com/en-us/112002"],
  envelope: [134.8, 203.2, 6.1], radius: 10,
  body: ["#d4bfa4", "anodized", ["Gold enclosure", "ゴールドの筐体",
    "A stand for this 6.1 mm tablet needs room for the charging cable below the lower edge.",
    "厚さ 6.1 mm の本体をスタンドに載せるなら、下端に充電ケーブルを通す余裕を持たせます。"]],
  bezel: [C.caseWhite, ["Portrait bezel", "画面の縁",
    "The wide ends leave room for the camera and Home button. A landscape mount puts those controls at opposite sides.",
    "縦長の画面の上下にカメラとホームボタンがあります。横向きに固定すると、それぞれ左右の端に来ます。"]],
  front: [
    display(119.7, [1536, 2048], 99, ["7.9-inch Retina display", "7.9 インチの Retina ディスプレイ",
      "The laminated panel packs 326 pixels into each inch. Four pixels here cover roughly the width of two on an older 163 ppi screen.",
      "全面貼り合わせの画面は 1 インチあたり 326 画素です。横に 4 画素並べた幅は 163 ppi の画面での 2 画素分に相当します。"], "avatar"),
    lens("facetime", [0, 90.3], 4.7, [0, 32, 72], ["FaceTime HD camera", "前面の FaceTime HD カメラ",
      "This 1.2 MP camera records 720p video. Place a video stand so the lens faces the caller at eye level.",
      "前面の 120 万画素カメラは 720p 動画に対応します。ビデオ通話ではレンズが目の高さに来るように置きます。"]),
    part("touch-id", "button", "#bb9c75", [12, 12, 0.92], [0, -90.2, 0], [0, -30, 65],
      ["Home button with Touch ID", "指紋センサー付きホームボタン",
        "The Home button also reads fingerprints. A stand lip can block the sensor even if the entire display is visible.",
        "ホームボタンは指紋センサーを兼ねます。画面がすべて見えていても、スタンドの縁でボタンが隠れることがあります。"],
      { shape: "cylinder", finish: "metal", windows: [{ size: [10.8, 10.8], offset: [0, 0], color: "#f6f5f0" }] }),
  ],
  back: [
    lens("rear-camera", [56, 90], 7.6, [23, 19, -37], ["8 MP rear camera", "背面の 800 万画素カメラ",
      "Tap to focus on a part marking. A top-down camera mount must align the corner lens with the workpiece.",
      "部品の刻印をタップしてピントを合わせられます。真上から撮るときは本体の角にあるレンズを被写体の真上に置きます。"]),
  ],
  inside: [
    board([24, 139], [46, 1], "#203837", ["Logic board", "メイン基板",
      "This strip groups the tablet’s processors and interfaces by function. The connectors are drawn separately to show where a stand needs clearance.",
      "細長い基板に演算系と入出力系を模式的にまとめています。スタンドと干渉しやすい端子は個別に示しました。"]),
    chip("a8", [16, 16], [46, 28], [41, 10, 30], ["Apple A8", "A8 プロセッサ",
      "The 64-bit A8 runs apps and prepares the pixels shown on the Retina display.",
      "64 ビットの A8 がアプリを実行し、Retina ディスプレイの表示を処理します。"]),
    chip("m8", [9, 9], [46, -5], [42, -7, 16], ["M8 motion coprocessor", "M8 モーションコプロセッサ",
      "The M8 handles motion data. An accelerometer responds to acceleration while a gyroscope measures rotation.",
      "M8 は動きのデータを処理します。加速度は加速度センサーで、回転の速さはジャイロで測ります。"]),
    cell([88, 149, 3.1], [-14, 1, -0.35], [-26, -8, -22], ["19.1 Wh battery", "19.1 Wh のバッテリー",
      "Apple gives the original energy capacity in watt-hours. The runtime of a used tablet also depends on battery condition and screen brightness.",
      "19.1 Wh は新品時の公称エネルギー量です。中古端末の駆動時間は電池の劣化や画面の明るさでも変わります。"]),
    part("stereo", "speaker", C.speaker, [75, 6, 2.8], [0, -85, -0.3], [-16, -41, 4],
      ["Stereo speakers", "ステレオスピーカー",
        "The two channels are shown together. Check whether the base muffles either channel before using the tablet for spoken prompts.",
        "左右のチャンネルを一組で示しています。音声案内に使う前に、台座で片方の音がこもらないか確かめます。"],
      { windows: [-26, 26].map((x) => ({ size: [19, 2], offset: [x, 0], color: "#101215" })) }),
  ],
  edges: [
    socket("power-lightning", 10, 0, -101.6, [0, -45, -14], ["Lightning connector", "Lightning 端子",
      "This is the cable connection for power and syncing. The mini 4 uses a Lightning plug at the tablet end.",
      "充電や同期に使います。mini 4 の本体側には Lightning プラグが必要です。"]),
    socket("headphone-jack", 5.8, -51, 101.6, [-16, 29, -12], ["Headphone jack", "イヤホンジャック",
      "The 3.5 mm jack provides wired listening while the Lightning connector is in use.",
      "Lightning 端子を使っている間も、3.5 mm ジャックから有線で音を聴けます。"]),
  ],
});

const ipad = pocket({
  deviceId: "ipad-2", name: "Apple iPad 2",
  sources: ["https://support.apple.com/en-us/111990", "https://cdsassets.apple.com/live/6GJYWVAV/user/ma1569_ipad_2_user_guide.pdf"],
  envelope: [185.7, 241.2, 8.8], radius: 14,
  body: [C.aluminum, "metal", ["Tablet enclosure", "タブレットの筐体",
    "At 185.7 mm across, the iPad 2 gives a portrait dashboard substantially more physical width than the mini 4.",
    "本体の幅は 185.7 mm。縦置きの表示端末にすると、mini 4 よりも横幅を広く使えます。"]],
  bezel: ["#17191c", ["Wide bezel", "幅広のベゼル",
    "The broad border leaves space to grip the tablet. Keep mounting clips clear of the front camera and Home button.",
    "幅広の縁を持つと画面に指が触れにくくなります。固定具は前面カメラとホームボタンを避けて配置します。"]],
  front: [
    display(147.8, [768, 1024], 110, ["9.7-inch IPS display", "9.7 インチの IPS 液晶",
      "The 4:3 panel has 768 × 1,024 pixels in portrait. Try large numbers and a few high-contrast controls on a wall dashboard.",
      "縦置きでは 768 × 1,024 画素の 4:3 画面です。壁掛け表示には大きな数字と、背景から見分けやすい少数のボタンが向いています。"]),
    lens("front-camera", [0, 109.5], 5, [0, 33, 80], ["VGA front camera", "前面の VGA カメラ",
      "This camera captures VGA video. For a close view of small labels, compare the rear camera’s 720p image.",
      "前面カメラの動画は VGA 画質です。小さなラベルを映すなら、背面カメラの 720p 映像とも見比べてみましょう。"]),
    part("home", "button", "#33363b", [13, 13, 0.9], [0, -109.4, 0], [0, -40, 76],
      ["Home button", "ホームボタン",
        "The round button returns to the Home screen. Leave finger space below the panel when using a dock.",
        "丸いボタンを押すとホーム画面に戻ります。ドックを使うときは画面の下に指が入る隙間を残します。"],
      { shape: "cylinder", windows: [{ size: [10, 10], offset: [0, 0], color: "#191c20" }] }),
  ],
  back: [
    lens("rear-camera", [80, 108.2], 7.5, [24, 17, -47], ["720p rear camera", "背面の 720p カメラ",
      "The rear camera captures up to 30 frames per second at 720p. A fixed view can show hand movements over a work mat.",
      "背面カメラは 720p で毎秒最大 30 コマを撮影できます。固定すると作業マットの上で手を動かす様子を映せます。"]),
  ],
  inside: [
    board([32, 171], [66, 3], "#214c41", ["Main electronics", "メイン基板",
      "The board represents the path between the touch interface, A5 and display. The drawn layout groups functions for clarity.",
      "タッチ入力から A5 を経て表示に至る経路を表す基板です。図では機能ごとに整理して配置しています。"]),
    chip("a5", [19, 19], [66, 34], [46, 5, 32], ["Dual-core A5", "デュアルコアの A5",
      "The 1 GHz A5 runs the app. A small readout with infrequent updates is a useful starting point for this older processor.",
      "1 GHz の A5 でアプリが動きます。この世代では、まず更新頻度を抑えたシンプルな数値表示から試せます。"]),
    part("motion", "sensor", "#58738b", [9, 9, 1.1], [65, -19, 0.55], [48, -14, 14],
      ["Motion sensors", "モーションセンサー",
        "The accelerometer senses the pull of gravity at rest. The gyroscope adds how quickly the tablet turns.",
        "静止時の加速度センサーからは重力の向きが分かります。ジャイロは本体を回す速さを測ります。"]),
    cell([123, 175, 4.8], [-21, 3, -0.3], [-35, -8, -31], ["25 Wh battery", "25 Wh のバッテリー",
      "The original lithium-polymer pack stored 25 Wh. Treat that figure as a design value when comparing secondhand tablets.",
      "内蔵リチウムポリマー電池の公称容量は 25 Wh です。中古機を比べる際は設計上の値として扱います。"]),
    part("speaker", "speaker", C.speaker, [31, 12, 4], [65, -103, -0.8], [29, -35, -10],
      ["Built-in speaker", "内蔵スピーカー",
        "The single speaker can play a timer chime. Test audibility from the normal viewing distance.",
        "内蔵スピーカーは 1 基です。タイマーに使うなら、普段画面を見る位置で終了音が聞こえるか試します。"],
      { windows: Array.from({ length: 9 }, (_, i) => ({ size: [1.2, 6], offset: [(i - 4) * 3, 0], color: "#12151b" })) }),
  ],
  edges: [
    socket("power-dock", 25, 0, -120.6, [0, -50, -14], ["30-pin dock connector", "30 ピンの Dock 端子",
      "The wide 30-pin connector distinguishes this generation. Check the tablet end of a cable before selecting a charging stand.",
      "幅広の 30 ピン端子がこの世代の特徴です。充電スタンドを選ぶ前にケーブルの本体側の形状を確認します。"]),
    socket("headphone-jack", 6, -74, 120.6, [-24, 32, -12], ["Stereo headphone jack", "ステレオイヤホンジャック",
      "The 3.5 mm socket carries stereo audio to headphones independently of the dock connector.",
      "Dock 端子とは別に、3.5 mm ジャックからヘッドホンへステレオ音声を出力できます。"]),
  ],
});

const pixel = pocket({
  deviceId: "google-pixel-3a", name: "Google Pixel 3a",
  sources: ["https://support.google.com/pixelphone/answer/16043605?hl=en", "https://support.google.com/pixelphone/answer/7157629?hl=en"],
  envelope: [70.1, 151.3, 8.2], radius: 8.2,
  body: ["#e3dfee", "matte-plastic", ["Pixel 3a enclosure", "Pixel 3a の筐体",
    "Use the 70.1 mm width to distinguish this phone from the larger 3a XL. Allow extra room for a case.",
    "本体幅 70.1 mm の Pixel 3a です。大きい 3a XL とはサイズが違います。ケースを付けるときはその厚みも考慮します。"]],
  bezel: [C.glass, ["Sensor bezel", "センサーのある上縁",
    "The proximity and ambient light sensors sit near the front camera. A clip across that area can influence automatic brightness.",
    "前面カメラの近くに近接センサーと照度センサーがあります。固定具で覆うと明るさの自動調節に影響することがあります。"]],
  front: [
    display(62.2, [1080, 2220], 72, ["5.6-inch OLED", "5.6 インチの有機 EL 画面",
      "The 1,080 × 2,220 panel supports an always-on display. A dark background leaves fewer OLED pixels lit.",
      "1,080 × 2,220 画素で常時表示に対応します。背景を黒くすると、発光する画素の数を減らせます。"], "avatar"),
    lens("front-camera", [-17, 69.1], 4.6, [-16, 25, 50], ["8 MP front camera", "前面の 800 万画素カメラ",
      "The selfie camera has fixed focus. For a stationary video terminal, compare sharpness at several viewing distances.",
      "前面カメラは固定焦点です。ビデオ通話端末として据え置くなら、何通りかの距離で顔の鮮明さを見比べます。"]),
    grille(69.4, 15, [8, 22, 40], ["Top speaker", "上部スピーカー",
      "The top and bottom speakers work as a stereo pair. A clamp over the top grille can upset the balance.",
      "上部と下部のスピーカーがステレオで鳴ります。上の開口部を挟み込むと左右のバランスが崩れます。"]),
  ],
  back: [
    lens("rear-camera", [23, 64.5], 10, [16, 17, -26], ["12.2 MP dual-pixel camera", "背面の 1,220 万画素カメラ",
      "Dual-pixel phase detection helps the lens focus. Optical and electronic stabilization help steady the image.",
      "デュアルピクセル方式の位相差検出でピントを合わせ、光学式と電子式の補正で手ぶれを抑えます。"]),
    part("flash", "led", "#f3dfac", [4.3, 4.3, 0.85], [11.6, 64.5, 0], [-5, 23, -17],
      ["LED flash", "LED フラッシュ",
        "The light comes from close to the lens. Tilt a shiny label slightly if a reflection hides the printed code.",
        "レンズのすぐそばから光が当たります。印字が反射で見えにくいときは、ラベルを少し傾けてみます。"],
      { shape: "cylinder", finish: "led" }),
    fingerprint(38.5, "#bbb8c7", ["Pixel Imprint reader", "背面の指紋センサー",
      "Pixel Imprint reads a finger on the rear face. Leave this circle accessible if the phone stays in a cradle.",
      "Pixel Imprint は背面で指紋を読み取ります。スタンドに置いたまま使う場合は、丸い部分に指が届くようにします。"]),
  ],
  inside: [
    board([55, 33], [0, 38], "#214946", ["Logic board", "メイン基板",
      "The diagram groups the phone’s computing and wireless functions here. The Pixel 3a supports both Bluetooth LE and NFC.",
      "演算系と無線系をまとめて示しています。Pixel 3a は Bluetooth LE と NFC の両方に対応します。"]),
    chip("snapdragon-670", [14, 14], [-10, 39], [-26, 9, 19], ["Snapdragon 670", "Snapdragon 670 プロセッサ",
      "The eight-core processor and Adreno 615 graphics handle app logic and drawing on the OLED panel.",
      "8 コアのプロセッサと Adreno 615 が、アプリの処理と有機 EL 画面への描画を担います。"]),
    cell([54, 79, 4.5], [0, -21.5, -0.4], [-12, -10, -17], ["3,000 mAh battery", "3,000 mAh のバッテリー",
      "The original cell is rated at 3,000 mAh. Compare drain with the display dimmed and bright before choosing a dashboard setting.",
      "公称容量は 3,000 mAh です。据え置き表示の明るさを決める前に、明暗それぞれで電池の減り方を比べます。"]),
  ],
  edges: [
    sideKey("power-button", 35.05, 37, 10, "#efae52", ["Power button", "電源ボタン",
      "The short side key is the power control. Leave clearance so a phone clamp cannot hold it down.",
      "側面の短いキーが電源ボタンです。ホルダーで押し続けないよう、ボタンの位置を避けます。"]),
    socket("usb-c", 10, 0, -75.65, [0, -31, -5], ["USB-C port", "USB-C 端子",
      "Google lists an 18 W USB Power Delivery adapter. Check the adapter’s power profile as well as the plug shape.",
      "Google の仕様では USB Power Delivery 対応の 18 W アダプターを使います。プラグの形と給電仕様を両方確認します。"]),
    socket("headphone-jack", 5.7, -19.5, 75.65, [-18, 20, -10], ["3.5 mm audio jack", "3.5 mm の音声端子",
      "Wired headphones can use the top jack while the bottom USB-C port carries power.",
      "下の USB-C 端子から給電しながら、上のジャックで有線イヤホンを使えます。"]),
  ],
});

const nexus = pocket({
  deviceId: "google-nexus-5x", name: "LG Nexus 5X",
  sources: ["https://support.google.com/nexus/answer/6102470?hl=en", "https://support.google.com/nexus/answer/6102554?hl=en"],
  envelope: [72.6, 147, 7.9], radius: 8,
  body: ["#a2cccc", "matte-plastic", ["Ice enclosure", "アイスカラーの筐体",
    "The 5X has a central rear camera and a separate fingerprint reader below. A narrow side grip leaves both in reach.",
    "背面中央にカメラ、その下に指紋センサーがあります。側面だけを細く挟むと両方を使えます。"]],
  bezel: ["#181b1f", ["Front surround", "前面のフレーム",
    "The two horizontal slots have different jobs. The earpiece sits above the display and the media speaker below it.",
    "上下の細長い開口部は用途が違います。画面の上は通話用の受話口、下はメディア用のスピーカーです。"]],
  front: [
    display(64.8, [1080, 1920], 70, ["5.2-inch Full HD LCD", "5.2 インチのフル HD 液晶",
      "In landscape the 1,920 × 1,080 screen fits a 16:9 video frame without cropping.",
      "横置きにすると 1,920 × 1,080 画素。16:9 の映像を切り取らずに画面いっぱいに表示できます。"]),
    lens("selfie", [-20, 65.7], 4.6, [-17, 20, 48], ["5 MP front camera", "前面の 500 万画素カメラ",
      "The front camera uses an f/2.0 lens. A side clamp that extends over the upper corner may enter the frame.",
      "前面レンズの絞りは F2.0 です。上の角まで覆う固定具は映像に写り込むことがあります。"]),
    part("earpiece", "speaker", "#434951", [15, 2.2, 0.9], [0, 65.6, 0], [6, 21, 40],
      ["Call earpiece", "通話用の受話口",
        "The upper slot directs call audio toward the ear. Keep it clear when testing ordinary phone calls.",
        "上の開口部から通話相手の声が聞こえます。通常の通話を試すときはここをふさがないようにします。"],
      { radius: 1, windows: [{ size: [13, 0.95], offset: [0, 0], color: "#0b0e13" }] }),
    grille(-65, 16, [8, -21, 40], ["Front loudspeaker", "前面スピーカー",
      "The single media speaker faces forward. A stand with a high front lip can muffle spoken instructions.",
      "メディア用のスピーカーは前向きに 1 基あります。前縁が高いスタンドでは音声案内がこもることがあります。"]),
  ],
  back: [
    lens("rear-camera", [0, 56], 14, [0, 20, -26], ["12.3 MP main camera", "背面の 1,230 万画素カメラ",
      "The rear sensor has 1.55 µm pixels and can capture 4K at 30 frames per second. Its centered position suits a straight overhead view.",
      "背面のセンサーは画素ピッチ 1.55 µm で、4K 動画を毎秒 30 コマで撮影できます。レンズが中央にあり、真上からの構図を決めやすい配置です。"]),
    part("focus-flash", "sensor", "#4a4a49", [6.8, 10, 1], [14.6, 56, 0], [21, 17, -18],
      ["Focus and flash module", "測距部とフラッシュ",
        "Infrared laser assistance helps autofocus estimate distance. The dual LED flash provides visible light for the exposure.",
        "赤外線レーザーによる測距がオートフォーカスを補助します。撮影時に被写体を照らすのは 2 灯の LED です。"],
      { radius: 3, finish: "glass" }),
    fingerprint(34.8, "#729e9c", ["Nexus Imprint reader", "Nexus Imprint 指紋センサー",
      "The lower circle is a touch target for fingerprint recognition. Its location matters when sizing the back plate of a cradle.",
      "下側の円は指紋認証用のタッチ面です。スタンドの背板の高さを決めるときは、この位置を確認します。"]),
  ],
  inside: [
    board([55, 30], [0, 34], "#286064", ["Sensor and logic board", "センサーと演算系の基板",
      "The 5X has an Android Sensor Hub for motion and other sensor data. This schematic groups it with the application electronics.",
      "5X は動きなどのセンサー情報を扱う Android Sensor Hub を備えます。図ではアプリの処理系と同じ基板にまとめました。"]),
    chip("snapdragon-808", [13, 13], [-10, 36], [-27, 8, 20], ["Snapdragon 808", "Snapdragon 808 プロセッサ",
      "The six-core processor runs Android apps. Its Adreno 418 graphics processor draws frames for the Full HD panel.",
      "6 コアのプロセッサで Android アプリが動き、Adreno 418 がフル HD 画面の映像を描きます。"]),
    cell([55, 77, 4.3], [0, -22, -0.35], [-13, -11, -18], ["2,700 mAh battery", "2,700 mAh のバッテリー",
      "The original pack is rated at 2,700 mAh. A long camera session draws power differently from a static display.",
      "公称容量は 2,700 mAh。長時間のカメラ撮影と静止画の表示では、消費電力が変わります。"]),
  ],
  edges: [
    socket("usb-c", 10, 0, -73.5, [0, -29, -4], ["USB Type-C connector", "USB Type-C 端子",
      "The 5X specification lists 15 W USB-C charging. Leave space for the plug below a portrait mount.",
      "5X の公称充電電力は USB-C で 15 W です。縦置きの台の下にプラグを挿せる隙間を残します。"]),
    socket("headphone-jack", 5.7, 21, -73.5, [13, -23, -14], ["Headset socket", "ヘッドセット端子",
      "Both audio and charging cables leave through the lower edge. Check clearance for two plugs when sizing a dock.",
      "音声用と充電用のケーブルはどちらも下端から出ます。ドックには 2 本のプラグが入る余裕を持たせます。"]),
  ],
});

const galaxy = pocket({
  deviceId: "samsung-galaxy-s9", name: "Samsung Galaxy S9 (Exynos)",
  sources: [
    "https://news.samsung.com/in/samsung-india-launches-galaxy-s9-s9-with-dual-aperture-super-slow-mo-ar-emoji-and-make-for-india-innovations",
    "https://www.samsung.com/ph/support/mobile-devices/what-are-the-new-samsung-galaxy-s9-and-s9-specs/",
    "https://semiconductor.samsung.com/processor/showcase/smartphone/",
  ],
  envelope: [68.7, 147.7, 8.5], radius: 9,
  body: ["#867393", "plastic", ["Lilac Purple housing", "ライラックパープルの筐体",
    "This 68.7 mm wide S9 has one rear camera. The wider S9+ uses two and needs a different mount.",
    "幅 68.7 mm の S9 は背面カメラが 1 基です。幅が広くカメラが 2 基ある S9+ とは、固定具の寸法が異なります。"]],
  bezel: [C.glass, ["Sensor strip", "画面上部のセンサー帯",
    "The narrow strip above the display contains both imaging and iris sensing. A clip can block one while leaving the other visible.",
    "画面上の細い部分に、撮影用カメラと虹彩センサーがあります。片方が見えていても、固定具でもう片方が隠れることがあります。"]],
  front: [
    display(64.1, [1440, 2960], 70, ["5.8-inch Super AMOLED", "5.8 インチの有機 EL 画面",
      "The panel has 1,440 × 2,960 pixels. This drawing flattens the curved edges, so keep important touch targets away from the sides.",
      "パネルは 1,440 × 2,960 画素です。図では側面の曲面を平らに表現しています。よく使うボタンは両端から離して配置します。"], "avatar"),
    lens("front-camera", [16, 69.4], 4.6, [17, 20, 47], ["8 MP autofocus camera", "前面の 800 万画素カメラ",
      "The f/1.7 front camera supports autofocus. A video kiosk can accommodate people standing at different distances.",
      "F1.7 の前面カメラは自動でピントを合わせます。通話端末の前に立つ人との距離が変わる場面で役立ちます。"]),
    part("iris", "sensor", "#283b52", [3.9, 3.9, 0.9], [-15, 69.4, 0], [-18, 20, 47],
      ["Iris sensor", "虹彩センサー",
        "The iris scanner takes a reading for authentication. The separate front camera handles ordinary video.",
        "虹彩センサーは認証用に目の虹彩を読み取ります。通常の動画撮影は別の前面カメラが担当します。"],
      { shape: "cylinder", finish: "glass", windows: [{ size: [2.4, 2.4], offset: [0, 0], color: "#141c2d" }] }),
    grille(69.6, 11.5, [0, 27, 35], ["Upper speaker", "上部スピーカー",
      "This is one half of the stereo system. Play separate left and right test sounds after fitting a mount.",
      "ステレオ再生を担うスピーカーの一方です。固定後に左右の音を別々に鳴らして確認します。"]),
  ],
  back: [
    lens("dual-aperture", [0, 50.8], 12.5, [0, 21, -28], ["12 MP dual-aperture camera", "絞り切り替え式の背面カメラ",
      "A single lens switches between f/1.5 and f/2.4. The larger f/1.5 opening lets in more light for dim scenes.",
      "1,200 万画素のカメラは 1 本のレンズで F1.5 と F2.4 を切り替えます。暗い場面では開口の大きい F1.5 がより多くの光を取り込みます。"]),
    part("reader", "sensor", "#66576f", [12.6, 8.4, 0.96], [0, 38.5, 0], [24, -3, -20],
      ["Rear fingerprint reader", "背面の指紋センサー",
        "The rounded rectangle below the camera is the fingerprint surface. Allow finger room all the way to its lower edge.",
        "カメラの下にある角丸の面が指紋センサーです。下端まで指が触れられるように空間を残します。"],
      { radius: 3.1, finish: "matte-plastic" }),
    part("heart-sensor", "sensor", "#36313b", [5.1, 6.7, 0.9], [-12.5, 49, 0], [-21, 15, -16],
      ["Heart rate sensor", "心拍センサー",
        "The rear sensing area serves a different purpose from the camera and the fingerprint pad. The diagram marks it separately.",
        "背面にはカメラや指紋センサーのほかに、心拍を検出する部分があります。図ではそれぞれを個別に選べます。"],
      { finish: "glass", radius: 1.7 }),
  ],
  inside: [
    board([52, 36], [0, 39], "#1d5544", ["Main board", "メイン基板",
      "The S9 pairs its processor with 4 GB of working memory. The board and chip locations are schematic.",
      "S9 はプロセッサと 4 GB の作業用メモリを組み合わせています。基板とチップの配置は模式図です。"]),
    chip("exynos-9810", [14, 14], [-10, 40], [-25, 8, 21], ["Exynos 9810", "Exynos 9810 プロセッサ",
      "This study covers the eight-core Exynos version. Processor choice varies by market, so confirm the model before comparing devices.",
      "図は 8 コアの Exynos 搭載版です。販売地域によってプロセッサが異なるため、比較するときは型番を確認します。"]),
    cell([53, 76, 4.1], [0, -20.5, 0], [-13, -14, -11], ["3,000 mAh battery", "3,000 mAh のバッテリー",
      "The S9 has a 3,000 mAh rating. The higher 3,500 mAh figure belongs to the S9+.",
      "S9 の公称容量は 3,000 mAh です。3,500 mAh は大きい S9+ の値です。"]),
    part("charging-coil", "antenna", "#b57742", [38, 38, 0.6], [0, -8, -2.72], [12, -17, -28],
      ["Wireless charging coil", "ワイヤレス充電コイル",
        "The S9 supports WPC and PMA charging. The ring illustrates magnetic coupling, with its location simplified for this view.",
        "WPC と PMA のワイヤレス充電に対応します。磁界を介して電力を受け取る仕組みを示すため、コイルの位置を簡略化しています。"],
      { shape: "cylinder", finish: "metal", cutouts: [{ shape: "circle", size: [26, 26] }] }),
  ],
  edges: [
    socket("usb-c", 10, 0, -73.85, [0, -30, -2], ["USB-C port", "USB-C 端子",
      "A cable provides another way to charge the phone. Leave plug clearance when arranging a vertical charging stand.",
      "ケーブルでも充電できます。縦置きの充電スタンドを考えるときは、下の端子にプラグが入るスペースを残します。"]),
  ],
});

const oneplus = pocket({
  deviceId: "oneplus-5t", name: "OnePlus 5T",
  sources: ["https://www.oneplus.com/uk/5t"],
  envelope: [75, 156.1, 7.3], radius: 8.5,
  body: ["#46484c", "anodized", ["Anodized aluminum body", "アルマイト仕上げのアルミ筐体",
    "This 7.3 mm body has two cameras near one corner. Check both lens positions before choosing a camera stand.",
    "厚さ 7.3 mm の本体の片隅に 2 基のカメラがあります。撮影台を選ぶ際は両方のレンズの位置を確認します。"]],
  bezel: ["#131519", ["Display surround", "画面のフレーム",
    "The 5T supports on-screen navigation. Include the space used by the navigation bar when designing a full-height control panel.",
    "5T は画面上のナビゲーションに対応しています。縦長の操作画面を作るときは、ナビゲーションバーの分も見込んでおきます。"]],
  front: [
    display(68.3, [1080, 2160], 74, ["6.01-inch AMOLED", "6.01 インチの有機 EL 画面",
      "The panel is twice as tall as it is wide in portrait. Two square tiles can share the screen before allowing for system bars.",
      "縦向きでは高さが幅のちょうど 2 倍です。システムバーを除く前なら、正方形のパネルを縦に 2 枚並べられる比率です。"]),
    lens("front-camera", [-16.4, 73], 4.8, [-17, 22, 51], ["16 MP front camera", "前面の 1,600 万画素カメラ",
      "The IMX371 front sensor supports 1080p video at 30 frames per second. Still image resolution and video resolution differ.",
      "前面の IMX371 は 1080p 動画を毎秒 30 コマで撮影できます。静止画と動画で記録する画素数は異なります。"]),
    part("light-sensor", "sensor", "#364356", [3.4, 3.4, 0.95], [14, 73, 0], [16, 22, 48],
      ["Ambient light sensor", "照度センサー",
        "Light reaching this sensor helps the phone adapt to its surroundings. A mounting clip can cast a shadow across it.",
        "周囲の明るさを検出します。固定具の影がかかると、実際より暗い環境として検出することがあります。"],
      { shape: "cylinder", finish: "glass" }),
  ],
  back: [
    lens("imx398", [25.5, 67.1], 9.5, [17, 17, -31], ["16 MP main camera", "主カメラの IMX398",
      "The IMX398 pairs an f/1.7 lens with 1.12 µm pixels. Compare its pixel size with the second camera.",
      "1,600 万画素の IMX398 は F1.7 のレンズと 1.12 µm の画素を組み合わせています。もう一方のカメラと画素の大きさを比べてみましょう。"]),
    lens("imx376k", [14.6, 67.1], 9.5, [-3, 25, -26], ["20 MP secondary camera", "副カメラの IMX376K",
      "The IMX376K uses 1.0 µm pixels. OnePlus lists the same focal length for both rear cameras despite their different pixel counts.",
      "2,000 万画素の IMX376K は画素ピッチが 1.0 µm です。両カメラは画素数が違いますが、公称焦点距離は同じです。"]),
    part("flash", "led", "#f6dfaa", [4.8, 4.8, 0.9], [5, 67.1, 0], [-20, 18, -17],
      ["Dual LED flash", "デュアル LED フラッシュ",
        "The two emitters share a small area next to the cameras. A hood around the lenses can cast a shadow when the flash fires.",
        "カメラの横の小さな部分に LED が 2 灯あります。レンズを囲むフードがあると発光時に影が出ることがあります。"],
      { shape: "cylinder", finish: "led" }),
    fingerprint(41.2, "#232629", ["Fingerprint reader", "指紋センサー",
      "The circular reader sits on the back. Check access with the phone in its normal grip before adding a rear accessory.",
      "丸い読み取り面は背面にあります。背面にアクセサリーを付けるときは、普段の持ち方で指が届くか確認します。"]),
  ],
  inside: [
    board([57, 35], [0, 41], "#234341", ["Main board", "メイン基板",
      "The 5T was sold with 6 or 8 GB of RAM. Confirm the variant before estimating how many apps can stay in memory.",
      "5T にはメモリ 6 GB 版と 8 GB 版があります。複数のアプリを動かす計画なら、先に実機の容量を確認します。"]),
    chip("snapdragon-835", [14, 14], [-11, 41], [-28, 8, 19], ["Snapdragon 835", "Snapdragon 835 プロセッサ",
      "The eight-core processor runs applications. The Adreno 540 handles graphics for the 1,080 × 2,160 panel.",
      "8 コアのプロセッサがアプリを実行し、Adreno 540 が 1,080 × 2,160 画素の描画を担当します。"]),
    cell([58, 83, 4], [0, -22, -0.32], [-10, -10, -16], ["3,300 mAh battery", "3,300 mAh のバッテリー",
      "The original pack is rated at 3,300 mAh. Check sustained runtime with the intended camera or display workload.",
      "公称容量は 3,300 mAh です。撮影や画面表示など、実際の使い方でどれだけ電池が持つかを確かめます。"]),
  ],
  edges: [
    sideKey("alert-slider", -37.5, 52, 9, "#939895", ["Alert Slider", "通知切り替えスライダー",
      "This physical slider changes alert behavior. A mount that covers its travel can leave a notification demo silent.",
      "物理スライダーで通知の動作を切り替えます。固定具で動かせなくなると、通知音を試したいときに切り替えられません。"]),
    socket("usb-c", 10, 0, -78.05, [0, -31, -4], ["USB-C connector", "USB-C 端子",
      "OnePlus specifies USB 2.0 data and USB audio over this Type-C connector. The shape alone does not indicate transfer speed.",
      "この Type-C 端子は USB 2.0 の通信と USB オーディオに対応します。端子の形だけでは転送速度は分かりません。"]),
  ],
});

const pine = pocket({
  deviceId: "pinetime", name: "PineTime",
  sources: [
    "https://pine64.org/documentation/PineTime/Further_information/Specifications/",
    "https://pine64.org/devices/pinetime/",
    "https://wiki.pine64.org/images/6/69/PineTime_Quick_Start_Guide.pdf",
  ],
  envelope: [37.5, 40, 11], radius: 6.5,
  body: ["#505860", "metal", ["Watch case", "時計本体のケース",
    "PINE64 uses zinc alloy and plastic. The 37.5 × 40 × 11 mm envelope describes the watch body without its strap.",
    "亜鉛合金と樹脂を使ったケースです。37.5 × 40 × 11 mm はバンドを含まない本体の寸法です。"]],
  bezel: ["#181d22", ["Square display frame", "正方形画面の外枠",
    "The quoted 1.3 inches measures the diagonal of the active square. Each side of the lit area is about 23 mm.",
    "公称 1.3 インチは正方形の表示領域の対角線です。表示部分の一辺は約 23 mm です。"]],
  front: [
    display(23.34, [240, 240], 24, ["240 × 240 IPS touchscreen", "240 × 240 画素のタッチ液晶",
      "The capacitive panel senses a finger on the same surface that displays the watch face. Try one large touch target on a timer screen.",
      "静電容量式で、文字盤と同じ面からタッチを検出します。タイマー画面では大きな操作ボタンを 1 つ置くと押しやすくなります。"]),
  ],
  back: [
    part("heart-sensor", "sensor", "#233b35", [11.8, 11.8, 1.1], [0, 0, 0], [0, -7, -8],
      ["Heart rate sensor", "心拍センサー",
        "This sensor faces the wrist. The step counter uses a separate motion sensor, so the two readings can change independently.",
        "手首側を向いた心拍センサーです。歩数は別の加速度センサーから求めるため、2 つの値はそれぞれ独立して変化します。"],
      { shape: "cylinder", finish: "glass" }),
    part("dock-contacts", "port", "#c79e53", [7, 2.7, 0.95], [0, -12.1, 0], [-10, -6, -7],
      ["Two-pin charging contact", "充電用の 2 極接点",
        "The two contacts meet matching pins on the charging cradle. The magnets in the cradle help align them.",
        "充電台の 2 本のピンが背面の接点に当たります。台に内蔵された磁石が位置合わせを助けます。"],
      { radius: 1.3, finish: "metal" }),
  ],
  inside: [
    part("logic-board", "pcb", "#1c593e", [30, 31, 0.8], [0, 0, 0.6], [0, 0, 1],
      ["Watch electronics", "時計のメイン基板",
        "The diagram separates display control, radio, storage and motion sensing to show their roles in a watch face.",
        "文字盤が動く仕組みを追えるよう、表示制御、無線通信、記憶、動きの検出を分けて示しています。"],
      { radius: 4 }),
    part("nrf52832", "chip", C.chip, [7, 7, 1.2], [-6.5, 4.5, 1.6], [-9, 5, 7],
      ["Nordic nRF52832", "nRF52832 マイコン",
        "The 64 MHz controller runs watch software and communicates through Bluetooth LE. Its working memory is 64 KB.",
        "64 MHz のマイコンが時計のソフトウェアを実行し、Bluetooth LE で通信します。作業用メモリは 64 KB です。"]),
    part("st7789", "chip", "#34404c", [13, 3.8, 1], [0, 11.8, 1.5], [1, 11, 6],
      ["ST7789 display controller", "ST7789 表示コントローラー",
        "The ST7789 controls the LCD. Redrawing just the seconds field can reduce the pixel data sent for each tick.",
        "ST7789 が液晶を制御します。毎秒、秒数の部分だけを描き直すと、転送する画素データを減らせます。"]),
    part("spi-flash", "chip", C.chip, [6.5, 4.7, 1.2], [6.7, 5, 1.6], [9, 4, 7],
      ["4 MB serial flash", "4 MB の外部フラッシュメモリ",
        "This extra storage keeps data without power. The controller also contains its own 512 KB flash.",
        "電源を切ってもデータが残る外部メモリです。マイコンにも別に 512 KB のフラッシュメモリがあります。"]),
    part("acceleration", "sensor", "#45668d", [4.6, 4.6, 1.1], [-6.5, -5.8, 1.55], [-10, -5, 6],
      ["Accelerometer", "加速度センサー",
        "Repeated changes in acceleration give the step counter a signal to work with. The software decides which movements count as steps.",
        "加速度の繰り返しの変化が歩数計の手がかりです。どの動きを 1 歩と数えるかはソフトウェアが判断します。"]),
    part("vibration", "motor", "#9a9fa7", [8.5, 8.5, 2.2], [6.5, -6.5, 2.1], [10, -7, 5],
      ["Vibration motor", "振動モーター",
        "A short vibration can signal that a timer has finished even when the wearer is looking away.",
        "タイマーの終了を短い振動で伝えれば、画面を見ていないときも気づけます。"],
      { shape: "cylinder", finish: "metal" }),
    cell([26, 26, 3], [0, 0, -1.5], [-9, -3, -4], ["Lithium-polymer cell", "リチウムポリマー電池",
      "PINE64 specifies 170–180 mAh. Frequent display updates and vibration both draw from this small energy supply.",
      "PINE64 の公称容量は 170〜180 mAh です。頻繁な画面更新と振動のどちらも、この小さな電池の電力を使います。"]),
  ],
  edges: [
    sideKey("side-button", 18.75, 0, 6.4, "#a6aaac", ["Power button", "電源ボタン",
      "The side button provides a physical control alongside the touch panel. A case needs space for a fingertip here.",
      "画面のタッチ操作に加えて、側面には物理ボタンがあります。保護ケースには指で押せる隙間が必要です。"]),
  ],
});

const bangle = pocket({
  deviceId: "banglejs-2", name: "Bangle.js 2",
  sources: ["https://www.espruino.com/Bangle.js2", "https://www.espruino.com/Bangle.js2%20Technical"],
  envelope: [36, 43, 12], radius: 7,
  body: ["#242931", "matte-plastic", ["ABS watch case", "ABS 樹脂のケース",
    "The 36 × 43 × 12 mm body takes a 20 mm watch strap. The dimensions in this model exclude the strap.",
    "36 × 43 × 12 mm の本体に幅 20 mm のバンドを取り付けられます。図の寸法にはバンドを含めていません。"]],
  bezel: ["#101315", ["Touch surround", "タッチ画面の外枠",
    "The active area is square within a taller case. Keep tap targets inside the 176 × 176 pixel canvas.",
    "縦長のケースの中に正方形の表示領域があります。タップするボタンは 176 × 176 画素の範囲に収めます。"]],
  front: [
    display(23.35, [176, 176], 25, ["Always-on color LCD", "常時表示のカラー液晶",
      "This 3-bit panel can show eight colors. Give a route marker a distinct shape as well as a distinct color.",
      "3 ビットで 8 色を表示する液晶です。道案内の目印は色に加えて形も変えると見分けやすくなります。"]),
  ],
  back: [
    part("heart-sensor", "sensor", "#1a3a33", [12.5, 8.7, 1.2], [0, -1, 0], [0, -8, -8],
      ["Wrist sensor", "手首側の心拍センサー",
        "Espruino lists VC31 and VC31B sensor versions. Check which version a low-level example assumes before comparing output.",
        "Espruino の資料には VC31 と VC31B の両方が載っています。出力を比較する際は、サンプルが想定するセンサーの型番を確認します。"],
      { radius: 4, finish: "glass" }),
    part("contacts", "port", "#c79c4b", [13.5, 2.5, 1], [0, 12.5, 0], [10, 6, -7],
      ["Four rear contacts", "背面の 4 極接点",
        "The outer pair is for charging. The four contacts are grouped here to show where the magnetic cable meets the watch.",
        "充電に使うのは両端の 2 極です。磁石式ケーブルが接する位置を示すため、4 極を一組で表しています。"],
      { radius: 1.2, finish: "metal" }),
  ],
  inside: [
    part("logic-board", "pcb", "#264a62", [29, 33, 0.8], [0, 0, 0.6], [0, 0, 1],
      ["Sensor board", "センサー基板",
        "Apps can combine satellite position, movement and air pressure. These functional blocks show where each kind of information originates.",
        "アプリでは衛星測位、動き、気圧の情報を組み合わせられます。各情報をどこから取得するか、機能ごとに分けて示しています。"],
      { radius: 4 }),
    part("nrf52840", "chip", C.chip, [7.5, 7.5, 1.3], [-6.5, 8.5, 1.65], [-10, 8, 7],
      ["Nordic nRF52840", "nRF52840 マイコン",
        "The 64 MHz processor runs JavaScript on the watch and handles Bluetooth LE. A script has 256 KB of total device RAM to share with the runtime.",
        "64 MHz のマイコンで JavaScript が動き、Bluetooth LE も扱います。合計 256 KB の RAM をスクリプトと実行環境が共有します。"]),
    part("satellite", "chip", C.shield, [8.2, 7, 1.4], [6.1, 8.5, 1.7], [11, 8, 8],
      ["GPS and GLONASS receiver", "衛星測位受信機",
        "The receiver works with GPS and GLONASS. A route display should show when a position fix is still pending.",
        "GPS と GLONASS の信号を受け取ります。経路を表示するアプリでは、位置が確定するまで測位中と分かる表示にします。"],
      { finish: "metal" }),
    part("kx022", "sensor", "#527794", [4.8, 4.8, 1.1], [-7, -0.5, 1.55], [-12, 0, 6],
      ["KX022 accelerometer", "KX022 加速度センサー",
        "Three axes capture changes in wrist movement. At rest, gravity provides a reference for tilt.",
        "手首の動きの変化を 3 軸で捉えます。静止時には重力の方向を基準に傾きを求められます。"]),
    part("magnetometer", "sensor", "#353c4e", [4.3, 4.3, 1.1], [6.2, -0.5, 1.55], [12, 0, 6],
      ["Three-axis magnetometer", "3 軸地磁気センサー",
        "The compass uses magnetic field direction. Compare readings away from the magnetic charging cable.",
        "磁界の向きを方位磁針の手がかりにします。磁石式の充電ケーブルから離して値を比べてみましょう。"]),
    part("barometer", "sensor", C.shield, [5.2, 5.2, 1.2], [-7, -9, 1.6], [-10, -8, 6],
      ["Pressure sensor", "気圧センサー",
        "Changes in pressure can help estimate changes in height. Weather also affects pressure, so choose a reference point for the route.",
        "気圧の変化から高低差を推定できます。気圧は天候にも左右されるため、経路上に基準点を決めます。"],
      { finish: "metal", windows: [{ size: [1, 1], offset: [0.7, 0.7], color: C.chip }] }),
    part("vibration", "motor", "#a7a9ad", [8, 8, 2.3], [6.1, -9.4, 2.15], [10, -8, 6],
      ["Haptic motor", "振動モーター",
        "A navigation app can give a brief vibration before a turn so the wearer knows when to glance at the map.",
        "曲がり角の手前で短く振動させると、地図を見るタイミングを知らせられます。"],
      { finish: "metal", shape: "cylinder" }),
    cell([26, 27, 3], [0, 0, -1.5], [-9, -3, -4], ["175 mAh battery", "175 mAh のバッテリー",
      "The 175 mAh cell powers the always-on LCD. Satellite tracking and the backlight add to the watch’s power draw.",
      "175 mAh の電池が常時表示の液晶に給電します。衛星測位やバックライトを使うと消費電力が増えます。"]),
  ],
  edges: [
    sideKey("button", 18, 0, 5.4, "#686e76", ["Launcher button", "アプリ一覧ボタン",
      "From the unlocked clock screen, press the single side button to see the app launcher. The touchscreen handles scrolling and selection.",
      "ロックを解除した時計画面で側面のボタンを押すとアプリ一覧が開きます。スクロールや選択は画面に触れて行います。"]),
  ],
});

export const studies: Study[] = [mini, ipad, pixel, nexus, galaxy, oneplus, pine, bangle];
