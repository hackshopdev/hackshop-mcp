import { COLORS as C } from "../palette";
import type { Vec3 } from "../types";
import type { Study, StudyPart } from "./study";

type Text = [english: string, japanese: string];
type Description = [title: Text, role: Text];
type Features = Pick<StudyPart, "shape" | "axis" | "facing" | "radius" | "color" | "outline"
  | "cutouts" | "windows" | "path" | "thickness" | "glow" | "finish" | "display"
  | "displayResolution" | "opens" | "hollow">;
type Design = {
  deviceId: string;
  name: string;
  dimensions: Study["dimensions"];
  sources: string[];
  // Measurements describe the illustration in the open position.
  lens: [centre: number, width: number, height: number, radius: number];
  frame: string;
  trim: string;
  angle: number;
  bridge: Description;
  arms: [Description, Description];
  tips: [Description, Description];
  details: StudyPart[];
};

function part(
  id: string, kind: StudyPart["kind"], color: string,
  size: Vec3, position: Vec3, explode: Vec3,
  [[name, nameJa], [lesson, lessonJa]]: Description, shape: Partial<Features> = {},
): StudyPart {
  return { id, kind, color, name, nameJa, size, position, explode, lesson, lessonJa, ...shape };
}

function estimated([width, height, depth]: Vec3, url: string, note: string): Study["dimensions"] {
  const estimate = (value: number) => ({ value, url, approx: true, note });
  return { w: estimate(width), h: estimate(height), t: estimate(depth) };
}

// The viewer faces the wearer, so the wearer's right is at negative x.
// The bridge and through-openings stay visible when glass is hidden. Arms
// extend towards negative z. Their ends drop and turn in towards the ears.
function spectacles(design: Design): Study {
  const { deviceId, name, dimensions, sources, frame, trim, angle } = design;
  const w = dimensions.w.value, h = dimensions.h.value, t = dimensions.t.value;
  const front = t / 2 - 5;
  const top = h / 2 - 9;
  const [cx, lw, lh, r] = design.lens;
  const half = (lw + 7) / 2, rise = (lh + 7) / 2;
  const parts: StudyPart[] = [];
  for (const i of [0, 1] as const) {
    const sign = i ? 1 : -1;
    const side = i ? "left" : "right";
    const noun = i ? "左" : "右";
    const ear = sign * (w / 2 - 4.6);
    const x = sign * cx;
    const corner = Math.min(r + 2.8, 18.5);
    const outline: Vec3[] = [
      [-half + angle, -rise, corner], [half - angle, -rise, corner],
      [half, rise, Math.max(4, corner * .68)], [-half, rise, Math.max(4, corner * .68)],
    ];
    parts.push(
      part(side + "-rim", "shell-front", frame, [2 * half, 2 * rise, 5.4],
        [x, 0, front], [sign * 22, 7, 28],
        [[i ? "Left rim" : "Right rim", noun + "のリム"], i
          ? ["Follow the rim out to the hinge. The narrow joint links the front of the glasses to the long arm behind it.",
             "リムを外側にたどると、小さなヒンジが前枠と後ろに伸びるつるをつないでいます。"]
          : ["The opening follows the lens edge. Separate the layers to see how much of the frame sits above the line of sight.",
             "レンズの縁に沿って枠が開いています。層を離すと、視線より上にある枠の厚みが分かります。"]],
        { outline, cutouts: [{ shape: "rect", size: [lw, lh], radius: r }], finish: "plastic" }),
      part(side + "-lens", "glass", "#bfd3de", [lw - .36, lh - .36, 1.45],
        [x, 0, front + .4], [sign * 20, -14, 60],
        [[i ? "Left lens" : "Right lens", noun + "レンズ"], i
          ? ["The two lenses share a bridge. Look at the frame head-on to compare their spacing with the positions of the sensors.",
             "左右のレンズを中央のブリッジがつなぎます。正面から見ると、レンズの間隔とセンサーの位置を見比べられます。"]
          : ["This clear surface sits in the rim. The drawing shows its outline only and leaves out optical power and lens curvature.",
             "透明なレンズがリムに収まります。図では輪郭だけを示し、度数やレンズ面の曲率は再現していません。"]],
        { radius: r - .18, finish: "glass" }),
      part(side + "-arm", "shell-back", frame, [6.5, 8, t - 48],
        [ear, top, 21], [sign * 42, 8, -15], design.arms[i], { radius: 2.8 }),
      part(side + "-tip", "shell-back", trim, [15, h - 2, 45],
        [sign * (w / 2 - 7.6), 0, -t / 2 + 22.5], [sign * 40, -16, -40], design.tips[i],
        {
          shape: "tube", finish: "rubber", thickness: 2.8,
          path: [[sign * 3, top, 22.5], [sign * 3, top, 14], [sign * 2.3, top - 1.4, 5],
            [0, top - 7, -8], [-sign * 3.7, -8.5, -19.5]],
        }),
    );
  }
  const bridgeW = 2 * cx - lw + 5;
  parts.push(part("bridge", "shell-front", frame, [bridgeW, 6.4, 5.8],
    [0, top - 2.2, front], [0, 33, 22], design.bridge, { radius: 2.5 }));
  return {
    deviceId, name, dimensions, sources, shape: "box", orientation: "upright",
    parts: [...parts, ...design.details],
  };
}

const haloHardware = "https://docs.brilliant.xyz/halo/hardware/";
const haloBounds = "https://docs.brilliant.xyz/halo/halo.stl";
const halo = spectacles({
  deviceId: "brilliant-labs-halo", name: "Brilliant Labs Halo",
  sources: [haloHardware, "https://brilliant.xyz/products/halo", "https://docs.brilliant.xyz/halo/halo/",
    "https://docs.brilliant.xyz/halo/halo-sdk-lua/", haloBounds],
  // Only the three spans of the manufacturer's assembly inform the envelope.
  // No facets or model data are embedded in this original drawing.
  dimensions: estimated([140, 45, 159], haloBounds,
    "Open temples. Rounded bounds of Brilliant's assembly in its hardware manual. STL carries no unit declaration, so the drawing assumes millimetres."),
  frame: "#161920", trim: "#252a37", lens: [33.5, 52, 34, 9.3], angle: 2.3,
  bridge: [["Bridge", "ブリッジ"],
    ["The bridge sets the spacing between the lenses. The small display sits higher, near the top edge of one rim.",
     "ブリッジが左右のレンズの間隔を保ちます。小さなディスプレイは片側のリムの上部にあります。"]],
  arms: [
    [["Right temple and power", "右のつると電源"],
      ["Two 150 mAh cells supply the glasses. Compare the time spent drawing a status update with the time the screen stays idle.",
       "150mAhの電池2個から電力を供給します。状態を描き直す時間と、表示を変えずに待つ時間を比べてみましょう。"]],
    [["Left temple and controls", "左のつると操作部"],
      ["A button sits under the left arm. Halo also senses taps with an accelerometer, so an app can offer two ways to advance a page.",
       "左のつるの下にボタンがあります。加速度センサーでタップも検出できるので、ページ送りに2通りの操作を用意できます。"]],
  ],
  tips: [
    [["Right audio contact", "右の骨伝導部"],
      ["Halo sends sound through two bone-conduction speakers. A short cue in the right channel can indicate a turn.",
       "左右に骨伝導スピーカーがあります。右チャンネルだけに短い音を出すと、曲がる方向を伝えられます。"]],
    [["Left audio contact", "左の骨伝導部"],
      ["Each speaker has its own amplifier. Play the same short cue through the left channel to check that the two directions are distinct.",
       "スピーカーごとにアンプがあります。同じ短い音を左側でも鳴らし、左右を聞き分けられるか確かめられます。"]],
  ],
  details: [
    part("camera", "camera", C.camera, [8.8, 8.8, 6.4], [-64.2, 13.5, 75], [-52, 22, 33],
      [["Global shutter camera", "グローバルシャッターカメラ"],
       ["The 640 × 480 camera exposes the whole frame at once. A rotating paper disc is a simple subject for comparing motion between frames.",
        "640×480画素の全体を同時に露光します。紙の円盤を回すと、コマごとの位置の違いを観察できます。"]],
      { radius: 2.3 }),
    part("microdisplay", "screen", C.screenOff, [10.4, 9.1, 4.4], [-27.5, 15.1, 69.5], [-18, 30, -20],
      [["OLED display module", "有機EL表示モジュール"],
       ["The software exposes a 256 × 256 drawing area on the microdisplay. Try a single large number before adding smaller status labels.",
        "小型ディスプレイの描画領域は256×256画素です。まず大きな数字を1つ表示し、その後で小さな補足を加えてみましょう。"]],
      { display: "counter", displayResolution: [256, 256], radius: 1.6 }),
    part("controller", "chip", C.chip, [1.4, 5.7, 16], [61.45, 13.5, 46], [5, 39, -8],
      [["Balletto B1 controller", "Balletto B1 制御チップ"],
       ["The Bluetooth processor runs Lua scripts on the glasses. A phone can send a new value while a script draws it locally.",
        "Bluetooth対応のプロセッサーが眼鏡上でLuaを実行します。スマートフォンから新しい値を送ると、眼鏡側のスクリプトで描画できます。"]],
      { radius: .3, windows: [{ size: [.62, 2.8], offset: [0, .6], color: C.shield }] }),
    part("button", "button", "#3769d9", [3.4, 1.6, 10], [65.4, 8.8, 34], [34, -32, 13],
      [["Underside button", "つるの下のボタン"],
       ["A physical press works without a spoken command. Use the programmable input to dismiss a notification in a quiet room.",
        "声を出さずに押せるボタンです。アプリの入力に割り当てておけば、静かな場所でも通知を閉じられます。"]],
      { radius: .7 }),
    part("charge", "port", "#4267a0", [5.5, 1, 14], [65.4, 9.1, -14], [38, -31, -17],
      [["Magnetic charging contact", "マグネット式充電端子"],
       ["A magnetic connector meets the charging pins. The white light on the left arm pulses while charging and stays lit when full.",
        "マグネット式のコネクターが充電端子に接続します。左のつるの白いランプは充電中に明滅し、満充電になると点灯します。"]],
      { finish: "metal", radius: .41,
        windows: [-1.3, 1.3].map(x => ({ size: [.9, .56], offset: [x, 0], color: "#e3b360" })) }),
  ],
});

const miSpecs = "https://www.mi.com/prod/xiaomi-ai-glasses-pro/specs";
const mi = spectacles({
  deviceId: "xiaomi-ai-glasses-pro", name: "Xiaomi AI Glasses Pro",
  sources: [miSpecs, "https://www.mi.com/prod/xiaomi-ai-glasses-pro",
    "https://www.ithome.com/1/038/007.htm", "https://www.ithome.com/1/040/115.htm"],
  dimensions: estimated([140, 45, 135], miSpecs,
    "Small amber frame. Xiaomi lists 48□23–135 for lens width, bridge and temple length. Outer spans are estimates from that sizing and the product photos."),
  frame: "#90512a", trim: "#543321", lens: [35.5, 48, 38, 16.8], angle: .36,
  bridge: [["Amber bridge", "琥珀色のブリッジ"],
    ["The smaller frame is marked 48□23–135. The first two numbers give lens width and bridge spacing. The third is the length of a temple.",
     "小さいフレームの表記は48□23–135です。順にレンズの横幅、ブリッジの幅、つるの長さをミリメートルで示します。"]],
  arms: [
    [["Right temple and hinge", "右のつるとヒンジ"],
      ["The titanium hinge lets the arm swing outward. Compare the slender curved tip with the thicker section beside the frame.",
       "チタン製のヒンジでつるが外側に開きます。細く湾曲した耳掛けと、前枠寄りの厚い部分を比べてみましょう。"]],
    [["Left temple and microphone", "左のつるとマイク"],
      ["Xiaomi lists one microphone on each arm. A fan behind you and a voice in front reach these points from different directions.",
       "左右のつるにはマイクが1つずつあります。背後の扇風機の音と正面の話し声は、異なる方向からマイクに届きます。"]],
  ],
  tips: [
    [["Right ear hook", "右の耳掛け"],
      ["The ear hook curves behind the ear. View it from the side to see why the arm length and the depth of the open frame differ.",
       "耳の後ろに沿って先端が曲がります。側面から見ると、つるの長さと眼鏡を開いたときの奥行きが違う理由が分かります。"]],
    [["Left ear hook", "左の耳掛け"],
      ["The temple narrows before the downward bend. This detail matters when comparing the small frame with the larger D-shaped version.",
       "つるは下に曲がる手前で細くなります。小さい丸型と大きいD型のフレームを見比べるときの目印です。"]],
  ],
  details: [
    part("capture", "camera", "#593728", [10, 9, 6.5], [-64, 13.5, 63.25], [-48, 18, 48],
      [["First-person camera", "一人称視点のカメラ"],
       ["The main camera looks down by 10°. Place a ruler near the edge of a desk and see how much of it appears in a short clip.",
        "メインカメラは10度下を向いています。机の端に定規を置いて短い動画を撮り、どの目盛りまで映るか見てみましょう。"]],
      { radius: 2.8 }),
    part("context", "camera", "#4b2f20", [10, 9, 6.5], [64, 13.5, 63.25], [48, 19, 48],
      [["Scene sensing camera", "周囲を認識するカメラ"],
       ["A separate camera supplies visual context. The two corner blocks illustrate the capture and sensing roles. Their placement is schematic.",
        "もう1台のカメラが周囲の様子を捉えます。左右のブロックは撮影と状況認識の役割を区別するための模式図です。"]],
      { radius: 2.8 }),
    part("right-eye", "camera", "#754221", [5.3, 10, 3.8], [-9.2, 3, 58], [-17, -26, -26],
      [["Right eye camera", "右眼用カメラ"],
       ["Two small cameras inside the nose rests look back toward the eyes. Rotate the model to find their inward-facing lenses.",
        "鼻当ての内側には、目に向いた小型カメラが2台あります。図を回転して、装着する人の方を向いたレンズを探しましょう。"]],
      { radius: 2.2, facing: "back" }),
    part("left-eye", "camera", "#754221", [5.3, 10, 3.8], [9.2, 3, 58], [17, -26, -26],
      [["Left eye camera", "左眼用カメラ"],
       ["Infrared illumination helps the cameras follow eye movements. A gaze-enabled app can use this input to select an object.",
        "赤外線で目を照らし、カメラで動きを追います。視線入力に対応するアプリでは、見ている物を選択する手掛かりになります。"]],
      { radius: 2.2, facing: "back" }),
    part("voice", "mic", "#bd8658", [4.6, 4.6, 2], [0, 10.6, 58.6], [0, -7, -36],
      [["Nose-rest voice pickup", "鼻当ての音声センサー"],
       ["A voice pickup at the nose rest joins four microphones on the frame and arms. The array samples the same phrase at several points.",
        "鼻当ての音声センサーと、前枠やつるにある4個のマイクを組み合わせます。複数の位置で同じ言葉を拾えます。"]],
      { shape: "cylinder", windows: [{ size: [1.4, 1.4], offset: [0, 0], color: C.chip }] }),
  ],
});

const qwen = "https://device.qianwen.com/";
const handsOn = "https://www.zhidx.com/p/600405.html";
const qwenPhotos = "https://www.cqnews.net/web/content_1559663761900257280.html";
const n1 = spectacles({
  deviceId: "qwen-glasses-n1-pro", name: "Qwen AI Glasses N1 Pro",
  sources: [qwen, handsOn, "https://www.ithome.com/1/012/400.htm", qwenPhotos],
  dimensions: estimated([145, 50, 150], handsOn,
    "Approximate open pose. The hands-on report gives an arm width of about 8 mm. The proportions of the curved front and open arms follow launch photos."),
  frame: "#292628", trim: "#4b3b34", lens: [34, 52, 40, 13], angle: 1.45,
  bridge: [["Keyhole bridge", "鍵穴形のブリッジ"],
    ["The N1 Pro uses a rounded rectangular frame with a keyhole bridge. The opening widens just above the nose pads.",
     "角に丸みを付けたフレームの中央に鍵穴形のブリッジがあります。鼻パッドのすぐ上で開口部が広がります。"]],
  arms: [
    [["Right battery arm", "右のバッテリー側のつる"],
      ["The replaceable battery sits on the wearer's right. With the frame facing you, look for it on the left side of the drawing.",
       "交換式バッテリーは装着する人の右側にあります。眼鏡を正面から見ると、図の左側に見えます。"]],
    [["Left temple", "左のつる"],
      ["The slim arm carries the frame back toward the ear. The hands-on report describes a width of about 8 mm near the front.",
       "細いつるが前枠から耳まで伸びています。実機を紹介した記事では、前寄りの幅は約8mmとされています。"]],
  ],
  tips: [
    [["Right ear support", "右の耳掛け"],
      ["The bend supports the back of the glasses. Turn the model sideways to compare its position with the battery section.",
       "曲がった先端が眼鏡の後部を支えます。図を横に向け、電池の位置と見比べてみましょう。"]],
    [["Left ear support", "左の耳掛け"],
      ["This tip turns inward behind the ear. The two curved ends and the bridge give the glasses three points of support.",
       "耳の後ろで先端が内側に曲がります。左右の耳掛けとブリッジの3か所で眼鏡を支えます。"]],
  ],
  details: [
    part("scene-camera", "camera", "#41342d", [10, 9.8, 6.4], [65.6, 15.5, 70.7], [39, 19, 47],
      [["Scene camera", "撮影カメラ"],
       ["The outward camera records the scene in front of you. Put two objects on a table and compare the frame with what your eyes can see.",
        "外向きのカメラが目の前の光景を記録します。机に物を2つ置き、撮影範囲と自分の視野を比べてみましょう。"]],
      { radius: 2.6 }),
    part("eye-tracker", "camera", "#51403d", [6, 5, 4], [-10, 12.4, 65.4], [-34, 23, -32],
      [["Gaze tracking optics", "視線追跡用の光学部"],
       ["An inward-facing camera and infrared light track eye movements. Try selecting one of two objects in an app that supports gaze input.",
        "内向きカメラと赤外線で目の動きを捉えます。視線入力に対応するアプリで、並んだ2つの物から1つを選んでみましょう。"]],
      { facing: "back", radius: 1.7 }),
    part("pad-right", "sensor", "#a6adae", [5.2, 12.4, 4.6], [-7.8, 1.2, 65.1], [-18, -28, -30],
      [["Optical nose pad", "光学センサー付き鼻パッド"],
       ["Qwen places an optical sensor at the nose pad. Its contact with the wearer serves a different purpose from the nearby gaze camera.",
        "鼻パッドには光学センサーがあります。肌に触れる位置で使うため、近くにある視線追跡用カメラとは役割が違います。"]],
      { radius: 2.45, windows: [{ size: [3, 5], offset: [0, .4], color: "#213832" }] }),
    part("pad-left", "sensor", "#bcc0c3", [5.2, 12.4, 4.6], [7.8, 1.2, 65.1], [18, -28, -30],
      [["Second nose pad", "反対側の鼻パッド"],
       ["The two pads set the distance between your eyes and the frame. A shift here also moves the eye camera relative to the wearer.",
        "左右のパッドが目と前枠の距離を保ちます。ここがずれると、目に対するカメラの位置も変わります。"]],
      { radius: 2.45, finish: "rubber" }),
    part("battery", "battery", "#5a4943", [1.9, 7.8, 37], [-71.1, 16, -4], [-43, 32, -14],
      [["Exchangeable battery", "交換式バッテリー"],
       ["The N1 Pro can keep running through a battery exchange. The highlighted strip represents the removable section along the arm.",
        "N1 Proは電池の交換中も動作を続けられます。色を変えた帯は、つるに沿った交換部分を模式的に表しています。"]],
      { radius: .84, finish: "matte-plastic" }),
    part("compute", "chip", "#645044", [9.8, 9, 6.4], [-65.7, 15.5, 70.7], [-39, 19, 47],
      [["Processing functions", "画像と音声の処理部"],
       ["Three processors divide imaging, wireless audio and low-power visual sensing. This block groups those roles for comparison with the two cameras.",
        "3つのチップが画像処理、無線音声、低消費電力の視覚認識を分担します。2種類のカメラと比べやすいよう、図では処理部を1つにまとめています。"]],
      { radius: 2.6, windows: [{ size: [4.8, 4.8], offset: [0, 0], color: C.chip }] }),
  ],
});

const clipReport = "https://www.52audio.com/archives/1794189440421.html";
const clip: Study = {
  deviceId: "qwen-clip", name: "Qwen Clip", shape: "box", orientation: "upright",
  sources: [qwen, clipReport, handsOn, "https://www.ithome.com/1/009/846.htm"],
  dimensions: estimated([36, 28, 18], clipReport,
    "A single earpiece, with the sound outlet facing the viewer. Approximate proportions from the QW-SE01 teardown and the 11 mm driver described in launch coverage. The case is omitted."),
  parts: [
    part("clip", "shell-back", "#44547a", [25, 14, 4], [0, 6.5, 0], [0, 17, -5],
      [["Flexible C bridge", "しなやかなC字ブリッジ"],
       ["The bridge curves around the outer ear. It holds the audio pod near the ear canal while leaving the opening clear.",
        "耳の外側に沿って曲がるブリッジです。耳の穴をふさがず、音を出す部分をその近くに保ちます。"]],
      { shape: "tube", thickness: 1.48, finish: "rubber",
        path: [[-10.7, -5.4, 0], [-11, -.4, 0], [-7.3, 3.9, 0], [0, 5.45, .1], [7.2, 4, 0], [10.8, -.5, 0], [10.7, -5.4, 0]] }),
    part("wire", "stand", C.connector, [23, 12, 1], [0, 6.5, 0], [0, 24, 12],
      [["Titanium memory wire", "形状記憶チタンワイヤー"],
       ["A 0.5 mm titanium wire runs inside the soft cover. The thin core gives the clip its spring, while the outer layer spreads contact over the ear.",
        "柔らかいカバーの中に直径0.5mmのチタン線が通ります。細い芯が弾力を生み、外側の層が耳に当たる面を広げます。"]],
      { shape: "tube", thickness: .25, finish: "metal",
        path: [[-10.7, -5.4, 0], [-11, -.4, 0], [-7.3, 3.9, 0], [0, 5.45, .1], [7.2, 4, 0], [10.8, -.5, 0], [10.7, -5.4, 0]] }),
    part("sound-pod", "shell-front", "#51658c", [14.6, 14.6, 13.4], [-10, -5.8, -1.6], [-19, -1, -17],
      [["Acoustic housing", "音響ハウジング"],
       ["The rounded front pod contains the driver and its air chamber. The other end of the clip carries the touch surface and charging contacts.",
        "丸い前側のケースにドライバーと空気室があります。反対側にはタッチ操作面と充電端子があります。"]],
      { shape: "cylinder", hollow: { wall: 1.05, floor: "back" }, finish: "metal" }),
    part("driver", "speaker", "#222e46", [11, 11, 4.2], [-10, -5.8, 2.3], [-19, -4, 7],
      [["11 mm driver", "11mm ドライバー"],
       ["The driver moves a diaphragm to push air toward the ear. A spoken phrase is a useful test of clarity when the room gets noisier.",
        "ドライバーが振動板を動かし、耳に向けて空気を振動させます。周囲の音が大きくなったときは、短い言葉を聞き比べると明瞭さが分かります。"]],
      { shape: "cylinder", finish: "matte-plastic" }),
    part("guard", "shell-front", "#798cad", [13.6, 13.6, 1.85], [-10, -5.8, 6.65], [-22, -12, 24],
      [["Sound outlet guard", "音の出口の保護板"],
       ["A metal guard covers the sound outlet. The drawn slots show the direction of the opening and simplify the fine mesh.",
        "音が出る部分を金属板で保護しています。図のスリットは細かい網目を簡略化し、音の出口の向きを示したものです。"]],
      { shape: "cylinder", finish: "metal",
        cutouts: [-2, -1, 0, 1, 2].map(i => ({ shape: "rect", size: [1, 8.7 - 1.3 * Math.abs(i)], offset: [i * 1.72, 0], radius: .46 })) }),
    part("voice", "mic", C.mic, [2.3, 2.3, 1.2], [-10.4, 5.9, 1], [-23, 11, 14],
      [["Bridge microphone", "ブリッジのマイク"],
       ["The bridge has a microphone opening. Compare a translation of your own short sentence in a quiet room and beside a fan.",
        "ブリッジにマイクの開口部があります。自分で短い文を読み、静かな部屋と扇風機の近くで翻訳結果を比べてみましょう。"]],
      { shape: "cylinder", windows: [{ size: [1.1, 1.1], offset: [0, 0], color: C.screenOff }] }),
    part("rear-pod", "shell-back", "#354568", [14.9, 17.2, 13.6], [9.9, -4.3, -.6], [20, -3, -19],
      [["Rear pod", "耳の後ろのケース"],
       ["The second pod sits behind the ear. Both earpieces have the same form, so either can go on either ear.",
        "もう一方のケースは耳の後ろに回ります。左右のイヤホンは同じ形で、どちらの耳にも装着できます。"]],
      { radius: 7.3, hollow: { wall: .98, floor: "back" }, finish: "metal" }),
    part("touch", "button", "#829ac6", [13.2, 15.2, 1.9], [9.9, -4, 6.86], [24, -3, 24],
      [["Touch surface", "タッチ操作面"],
       ["A long press on the outer surface brings up the assistant. Compare pressing the control with speaking the wake phrase.",
        "外側の操作面を長押しするとアシスタントを呼び出せます。長押しと声で呼びかける方法を試してみましょう。"]],
      { radius: 6.4, finish: "metal", windows: [{ size: [5.1, 1.05], offset: [0, 3.2], color: "#bacde6" }] }),
    part("wear", "sensor", "#171f31", [5.4, 6.3, .95], [9.9, -3.2, -7.88], [17, 12, -32],
      [["Optical wear sensor", "光学式の装着センサー"],
       ["The inside surface senses when the earpiece is worn. Remove one during playback and check whether the player pauses.",
        "内側のセンサーが装着状態を読み取ります。再生中に片方を外して、プレーヤーが一時停止するか確かめてみましょう。"]],
      { radius: 2.6, windows: [{ size: [2, 2], offset: [0, 1.25], color: "#1c7869" }] }),
    part("contacts", "port", "#273451", [7.4, 2.8, 1.15], [9.9, -11.6, 2.54], [22, -21, 6],
      [["Charging contacts", "充電用の接点"],
       ["The contacts meet metal springs in the case. The companion exterior view shows how the pair sit together in the tray.",
        "ケース内の金属ばねに接点が当たって充電します。外観の3Dモデルでは、2個のイヤホンがトレイに収まる様子を見られます。"]],
      { radius: 1.25, windows: [-1.95, 1.95].map(x => ({ size: [1.81, 1.81], offset: [x, 0], color: "#ebc16e" })) }),
  ],
};

const charmSpecs = "https://www.meta.com/muse-charm/charm/";
const charm: Study = {
  deviceId: "meta-muse-charm", name: "Meta Muse Charm", shape: "box", orientation: "upright", cornerRadius: 18,
  sources: [charmSpecs, "https://www.meta.com/en-gb/help/muse-charm/1841581116861280/"],
  dimensions: {
    w: { value: 53.6, url: charmSpecs, note: "Meta's device dimensions. The detachable strap is excluded." },
    h: { value: 53.4, url: charmSpecs },
    t: { value: 21.9, url: charmSpecs },
  },
  parts: [
    part("rim", "shell-front", "#181922", [50.4, 50.4, 1.75], [0, -.9, 10.05], [0, 3, 46],
      [["Front bezel", "前面ベゼル"],
       ["The black border frames the square display and leaves an opening for the smaller camera at the top. The active display is 36 mm across.",
        "正方形の表示面を黒い枠が囲み、上部に小さなカメラ用の穴があります。実際に表示できる幅は36mmです。"]],
      { radius: 16.7, cutouts: [
        { shape: "rect", size: [36.1, 36.1], offset: [0, -1.55], radius: 11.8 },
        { shape: "circle", size: [4.8, 4.8], offset: [0, 20.7] },
      ] }),
    part("screen", "screen", C.screenOff, [36, 36, 1.15], [0, -2.45, 8.72], [0, 0, 26],
      [["466 × 466 OLED", "466×466画素の有機EL画面"],
       ["Try a large listening indicator and a single action on this square display. Leave the rounded corners clear when sketching a control.",
        "正方形の画面に音声入力中の表示と操作ボタンを1つ描いてみましょう。丸い四隅を避けると、ボタンが欠けずに収まります。"]],
      { radius: 11.78, display: "avatar", displayResolution: [466, 466], finish: "screen" }),
    part("self-camera", "camera", C.camera, [4.6, 4.6, 3.4], [0, 19.8, 8.5], [-15, 27, 28],
      [["5 MP front camera", "前面の500万画素カメラ"],
       ["The smaller camera faces the person holding the screen. Turn the model around to compare it with the outward camera.",
        "小さい方のカメラは画面を見る人に向いています。図を裏返すと、外向きのカメラとの違いが分かります。"]],
      { shape: "cylinder" }),
    part("button", "button", "#696971", [12.2, 2.2, 12.2], [0, 25.6, .3], [0, 28, 4],
      [["Fingerprint button", "指紋センサー付きボタン"],
       ["The round top button doubles as a fingerprint sensor. It gives the person holding the device a physical way to unlock it.",
        "上部の丸いボタンは指紋センサーも兼ねています。本体を手に持ったまま、指を当ててロックを解除できます。"]],
      { shape: "cylinder", axis: "y", finish: "metal" }),
    part("volume-up", "button", "#55555f", [1.6, 6.8, 3.25], [26, 4, 1], [22, 12, 10],
      [["Volume up", "音量を上げるボタン"],
       ["The split volume control gives louder playback a dedicated key. Raise the volume by a single step to compare two spoken replies.",
        "分かれた音量ボタンの片方で、再生音を大きくできます。1段階上げて、音声の返答の聞こえ方を比べてみましょう。"]],
      { radius: .73 }),
    part("volume-down", "button", "#44454b", [1.6, 6.8, 3.25], [26, -4, 1], [22, -12, 10],
      [["Volume down", "音量を下げるボタン"],
       ["The second key lowers the speaker level without covering the display. This leaves a caption or image visible during adjustment.",
        "もう片方のボタンで音を小さくします。画面を手で隠さずに、字幕や画像を見たまま調整できます。"]],
      { radius: .73 }),
    part("mic-array", "mic", C.pcbDark, [26.8, 3.1, 2.5], [0, -22, 6.6], [-22, -17, 15],
      [["Three microphones", "3個のマイク"],
       ["Three microphones collect sound from different positions. The three dots group their inputs for the drawing and simplify the real spacing.",
        "3個のマイクが異なる位置で音を拾います。図の3つの点は入力をまとめて示したもので、実際の間隔は簡略化しています。"]],
      { radius: 1.42, windows: [-10, 0, 10].map(x => ({ size: [1.65, 1.65], offset: [x, 0], color: C.aluminum })) }),
    part("storage", "chip", "#262c35", [19, 14.6, 2.6], [0, 5.4, 5.4], [28, 24, -12],
      [["Memory and storage", "メモリとストレージ"],
       ["The device lists 4 GB of RAM for work in progress and 64 GB of storage for saved data. This single block represents both functions.",
        "動作中の処理に使う4GBのメモリと、データを保存する64GBのストレージがあります。図では2つの役割を1つにまとめています。"]],
      { radius: 1.45 }),
    part("cell", "battery", C.battery, [28.8, 29, 5.8], [0, -1.9, .7], [-25, -4, -13],
      [["Rechargeable battery", "充電式バッテリー"],
       ["The screen, radios and cameras draw from the same battery. Compare the battery level before and after a short video session.",
        "画面、無線通信、カメラが共通の電池を使います。短い動画を撮影し、前後で電池残量を比べてみましょう。"]],
      { radius: 5.3, finish: "metal" }),
    part("usb", "port", C.connector, [9.5, 5.1, 3.4], [0, -24, -1.8], [-12, -23, -9],
      [["USB-C charging port", "充電用USB-C端子"],
       ["The device charges through USB-C. Keep the charging lead separate when comparing the dimensions of the device and a case.",
        "本体はUSB-Cで充電します。ケースに収まるか考えるときは、本体とは別に充電ケーブルを通す場所も見ておきましょう。"]],
      { opens: "y", radius: .83 }),
    part("speaker", "speaker", "#23242b", [23.4, 23.4, 6.8], [0, -.8, -6.5], [0, -19, -33],
      [["Rear speaker", "背面スピーカー"],
       ["A single speaker on the back plays spoken answers. Turn the device on its side to see how the outlet faces away from the screen.",
        "背面のスピーカーから音声の回答が流れます。横から見ると、音の出口が画面の反対側にあることが分かります。"]],
      { shape: "cylinder" }),
    part("scene-camera", "camera", C.camera, [7.2, 7.2, 3.9], [0, 16.7, -8.25], [20, 25, -34],
      [["9 MP rear camera", "背面の900万画素カメラ"],
       ["The rear camera looks toward objects beyond the display. Point it at a tool you own and check which visible features the assistant describes.",
        "背面カメラが画面の向こうにある物を捉えます。手持ちの工具を映して、目で分かる特徴のうちどれが説明されるか確かめてみましょう。"]],
      { shape: "cylinder", facing: "back" }),
    part("smoke-cover", "shell-back", "#464850", [50.6, 51.2, 20], [0, -1.1, -.95], [0, 4, -56],
      [["Smoke rear cover", "スモーク色の背面カバー"],
       ["The rear view places the camera above the speaker. Separate the cover to see which opening belongs to each part.",
        "背面から見るとスピーカーの上にカメラがあります。カバーを離して、どの開口部がどちらの部品に対応するか見てみましょう。"]],
      { radius: 17.6, hollow: { wall: 1.28, floor: "back" },
        cutouts: [
          { shape: "circle", size: [23.7, 23.7], offset: [0, .3] },
          { shape: "circle", size: [7.35, 7.35], offset: [0, 17.8] },
        ] }),
  ],
};

export const opticsStudies: Study[] = [halo, mi, n1, clip, charm];
