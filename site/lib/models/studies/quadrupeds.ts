import { COLORS as C } from "../palette";
import type { Study, StudyPart } from "./study";

// Two static poses. A selectable assembly can group several actuators.
// Neither the inferred joint centers nor the exploded offsets are servo angles.
type V = StudyPart["size"];
type Pair = [string, string];
const sides = [-1, 1] as const;
const yellow = "#f7bd22";
const ivory = "#f3f1eb";
const charcoal = "#292c30";

function component(
  id: string, kind: StudyPart["kind"], [name, nameJa]: Pair, color: string,
  size: V, position: V, explode: V, [lesson, lessonJa]: Pair,
  detail: Partial<StudyPart> = {},
): StudyPart {
  return { id, kind, name, nameJa, color, size, position, explode, lesson, lessonJa, ...detail };
}

const duckProduct = "https://shop.xgorobot.com/products/xgo-duck-biped-robot-electronics-kit-with-audio-video-arduino-uno-q-not-included";
const duckHardware = "https://github.com/LuwuDynamics/xgoduck_hardware";
const duckWiki = "https://wiki.xgorobot.com/kb/the-xgo-series-robot/";
const duckPhoto = "https://shop.xgorobot.com/cdn/shop/files/xd310-duck.webp?v=6443671762274397503";

function duckLeg(side: -1 | 1): StudyPart[] {
  // The robot looks toward the viewer, so its left is the viewer's right.
  const key = side > 0 ? "left" : "right";
  const en = side > 0 ? "Left" : "Right";
  const ja = side > 0 ? "左" : "右";
  return [
    component(key + "-hip", "motor", [en + " hip assembly", ja + "股関節ユニット"], ivory,
      [30, 28, 42], [side * 19, -39, 6], [side * 21, -11, 11],
      side > 0
        ? ["The left leg has five driven joints. The upper pair transfers motion from the body toward the knee.",
           "左脚には5つの駆動関節があります。上側の2つが胴体から膝に向かって動きを伝えます。"]
        : ["The right hip works with the opposite leg to shift the robot’s weight before a step.",
           "右の股関節が反対側の脚と連動し、一歩踏み出す前に体重を移します。"],
      { radius: 5, finish: "matte-plastic", windows: [
        { size: [19, 19], offset: [0, 0], color: "#cacbc5" },
        { size: [7, 7], offset: [0, 0], color: charcoal },
        ...[-1, 1].map(n => ({ size: [2.2, 2.2] as [number, number], offset: [n * 11, 10] as [number, number], color: C.chip })),
      ] }),
    component(key + "-knee", "motor", [en + " knee drive", ja + "膝の駆動部"], C.chip,
      [28, 29, 35], [side * 48, -44, 6], [side * 53, -3, -3],
      side > 0
        ? ["A bend at the knee shortens the leg’s reach. The foot can then clear the floor during the swing.",
           "膝を曲げると脚の届く距離が短くなり、足先を床から浮かせて前に振り出せます。"]
        : ["The HD1910M servos report their position with magnetic encoders. The controller uses feedback as the leg moves.",
           "HD1910Mサーボは磁気エンコーダーで位置を読み取ります。脚の動作中も制御側に位置が伝わります。"],
      { radius: 3.6, windows: [{ size: [18, 1.4], offset: [0, 8.5], color: "#45464b" }] }),
    component(key + "-ankle", "motor", [en + " lower joint set", ja + "脚下部の関節"], charcoal,
      [26, 33, 28], [side * 46, -75.2, 6], [side * 45, -26, 6],
      side > 0
        ? ["The lower actuators change the foot angle. A landing needs a stable contact patch as well as the right step length.",
           "脚の下側にあるサーボが足の角度を変えます。着地には歩幅に加えて、足裏が安定して接地することも大切です。"]
        : ["The leg servos share a serial bus. Each actuator has its own address so the controller can target an individual joint.",
           "脚のサーボは同じシリアルバスを使います。個別のアドレスがあるため、関節ごとに動きを指定できます。"],
      { radius: 3.5, windows: [
        { size: [24, 1.5], offset: [0, 5.5], color: "#101114" },
        { size: [9, 5], offset: [-side * 5, 1.9], color: ivory },
      ] }),
    component(key + "-foot", "shell-front", [en + " walking foot", ja + "足の歩行用パーツ"], yellow,
      [40, 16.5, 63], [side * 45, -100.1, 18], [side * 24, -44, 30],
      side > 0
        ? ["A broad printed foot spreads the load during a one-foot stance. This view shows the walking configuration.",
           "片足で立つとき、幅の広いプリント部品が荷重を分散します。図は歩行用の構成です。"]
        : ["The kit also supports skating on passive wheels. The legs provide the push in that configuration.",
           "受動式の車輪で滑走する構成にも対応します。滑走時に推進力を生むのは脚です。"],
      { radius: 5, finish: "plastic" }),
    component(key + "-sole", "shell-back", [en + " contact pad", ja + "の足裏"], ivory,
      [40.6, 6.5, 63.6], [side * 45, -111.75, 18], [side * 24, -65, 31],
      side > 0
        ? ["Some foot components use flexible TPU. The sole meets the floor before the rigid foot housing does.",
           "足の一部には柔軟なTPUを使います。硬い外装より先に足裏が床に接します。"]
        : ["When this pad lifts, the opposite foot carries the load. That transfer of weight is part of each step.",
           "右の足裏が浮くと、反対側の足が体重を支えます。この荷重の移動を一歩ごとに繰り返します。"],
      { radius: 2.6, finish: "rubber" }),
  ];
}

const duck: Study = {
  deviceId: "xgo-duck", name: "XGO-Duck Audio & Video Kit",
  shape: "box", orientation: "upright",
  sources: [
    duckProduct, duckWiki + "duck-specifications?model=duck",
    duckWiki + "compare?from=duck&models=lite3%2Cmini2s%2Cmini2sw%2Crider2%2Cranger%2Cduck",
    duckHardware + "/blob/master/docs/BOM.md", duckHardware,
  ],
  dimensions: {
    // Luwu lists the box size but leaves the complete standing size unspecified.
    w: { value: 132, url: duckPhoto, approx: true,
      note: "Estimated walking stance across the feet using Luwu’s assembled V6 photograph and documented 34 × 20 × 23 mm servo bodies." },
    h: { value: 230, url: duckPhoto, approx: true,
      note: "Estimated sole-to-hood height for this neck angle. Luwu does not publish a standing envelope." },
    t: { value: 120, url: duckProduct, approx: true,
      note: "Estimated from assembled views of the printed head and rear controller pack. Posture changes the depth." },
  },
  parts: [
    component("hood", "shell-front", ["V6 head shell", "V6の頭部カバー"], ivory,
      [94, 51, 56], [0, 88.8, 16], [0, 57, -21],
      ["This is the audio and video version. Both electronics bundles require the builder to supply the V6 printed body.",
       "図は音声・映像対応版です。どちらの電子部品セットでもV6の外装は利用者が別途3Dプリントします。"],
      { outline: [[-47, -25.5, 3], [47, -25.5, 3], [47, 25.5, 36], [-47, 25.5, 36]],
        cutouts: [
          { shape: "circle", size: [30, 30], offset: [0, -4] },
          { shape: "circle", size: [10.7, 10.7], offset: [-28, -7] },
          { shape: "rect", size: [14.5, 8.6], offset: [28, -7], radius: 3 },
        ], finish: "matte-plastic" }),
    component("camera-ring", "shell-front", ["Camera surround", "カメラの外周リング"], yellow,
      [29.6, 29.6, 6.7], [0, 84.8, 45.1], [-12, 35, 34],
      ["The yellow surround frames the forward camera. A browser can show its view while the robot stands still.",
       "黄色いリングが前方カメラを囲んでいます。ロボットが静止しているときもブラウザーで映像を確認できます。"],
      { shape: "cylinder", cutouts: [{ shape: "circle", size: [21.6, 21.6] }] }),
    component("camera", "camera", ["Camera and microphone", "カメラとマイク"], C.camera,
      [21, 21, 21], [0, 84.8, 39], [0, 26, 83],
      ["The microphone is part of the 2 MP camera module. The browser stream can use a lower resolution than the sensor.",
       "200万画素のカメラモジュールにマイクが内蔵されています。ブラウザー映像は撮像素子より低い解像度で配信することもあります。"],
      { shape: "cylinder", facing: "front", finish: "glass" }),
    component("range", "sensor", ["VL53L5CX depth sensor", "VL53L5CX距離センサー"], C.glass,
      [14.1, 8.2, 7.2], [28, 81.8, 42.3], [55, 16, 34],
      ["The time-of-flight sensor measures distance in 64 zones. Move a book across the camera view to compare its edge with the 8 × 8 grid.",
       "光の往復時間を使って64区画の距離を測ります。本を横に動かし、映像の輪郭と8×8の距離分布を比べられます。"],
      { radius: 2.9, finish: "glass", windows: [-3, 3].map(x =>
        ({ size: [3.9, 3.9], offset: [x, 0], color: "#305269" })) }),
    component("light", "led", ["Fill light", "補助ライト"], "#f5ecca",
      [10, 10, 7.3], [-28, 81.8, 42.3], [-36, 14, 26],
      ["The LED illuminates a nearby subject while the camera captures an image. The depth sensor has its own optical path.",
       "カメラで撮影するときに近くの被写体を照らすLEDです。距離センサーの光学系は独立しています。"],
      { shape: "cylinder", glow: "#ffeba4" }),
    component("upper-bill", "shell-front", ["Upper bill", "上くちばし"], yellow,
      [94, 5, 46], [0, 60.6, 29], [0, 15, 42],
      ["The upper bill sits just below the optical modules. It gives a fixed reference for the moving jaw.",
       "上くちばしは光学部品の下にあります。下くちばしがどれだけ動いたかを見分ける基準になります。"],
      { radius: 2.4, finish: "plastic" }),
    component("jaw", "motor", ["Beak drive and lower bill", "くちばし駆動部と下あご"], "#fbb12b",
      [93.5, 7, 65], [0, 47.5, 26], [1, -1, 73],
      ["One of the 15 servos moves the beak independently. It can open and close while the head and legs hold their positions.",
       "15個のサーボのうち1個がくちばし専用です。頭と脚を動かさずに口を開閉できます。"],
      { radius: 3.3, finish: "plastic" }),
    component("neck", "motor", ["Head and neck joints", "頭部と首の関節"], charcoal,
      [27, 59, 26], [0, 33.55, -20], [-12, 13, -8],
      ["Four joints aim the neck and head. A head tilt changes the direction of both the camera and the range sensor.",
       "首と頭部の4関節で向きを変えます。頭を傾けるとカメラと距離センサーの向きが一緒に変わります。"],
      { radius: 4.3, windows: [
        { size: [24, 2.5], offset: [0, 0], color: "#121519" },
        ...[-13, 13].map(y => ({ size: [9, 9] as [number, number], offset: [0, y] as [number, number], color: "#484d53" })),
      ] }),
    component("bridge", "shell-front", ["Printed body bridge", "胴体フレーム"], ivory,
      [70, 28.7, 57], [0, -10.5, -1.4], [0, 2, 7],
      ["The printed bridge joins the legs and neck. The audio kit adds two speakers, each rated at 3 W.",
       "プリントした胴体が両脚と首をつなぎます。音声対応キットには1個あたり定格3Wのスピーカーが2つ付属します。"],
      { radius: 8, cutouts: [-23, 23].map(x => ({ shape: "circle", size: [4, 4], offset: [x, 0] })) }),
    component("uno-q", "pcb", ["Arduino UNO Q", "Arduino UNO Q制御基板"], "#236678",
      [68.5, 53, 2.2], [0, -4, -55], [0, 0, -82],
      ["The UNO Q runs Linux and uses its STM32 for motion and sensor communication. Only the 2 GB bundle includes the board. The other kit requires a separate UNO Q.",
       "UNO QがLinuxを実行し、STM32が動作制御やセンサー通信を担当します。基板が付属するのは2GB版セットです。もう一方は別途UNO Qが必要です。"],
      { radius: 2.7, cutouts: sides.flatMap(x => sides.map(y => ({
        shape: "circle" as const, size: [3.1, 3.1] as [number, number], offset: [x * 29, y * 22] as [number, number],
      }))) }),
    component("driver", "pcb", ["V1.2 expansion board", "V1.2拡張基板"], "#285743",
      [68.55, 53.38, 2], [0, -4, -50], [0, 0, -43],
      ["The expansion board distributes power and links the servo bus to the UNO Q. The V6 backpack has different shells for different board revisions.",
       "拡張基板が電力を分配し、サーボバスとUNO Qをつなぎます。V6の背面ケースは基板の版によって形が異なります。"],
      { radius: 2, windows: sides.map(s => ({ size: [45, 4], offset: [0, 19 * s], color: "#15272a" })) }),
    component("pack", "battery", ["V1.2 battery pack", "V1.2バッテリーパック"], "#243449",
      [67, 35, 17.5], [0, -13.8, -39.2], [-39, 5, -38],
      ["Luwu lists a 3,500 mAh lithium-ion pack for this kit. Motion, sound and camera use all affect runtime.",
       "メーカーがこのキットに記載するリチウムイオン電池の容量は3,500mAhです。稼働時間は歩行や音声、カメラの使用状況で変わります。"],
      { radius: 6, finish: "matte-plastic" }),
    ...duckLeg(-1), ...duckLeg(1),
  ],
};

const petoiSpec = "https://www.petoi.com/pages/bittle-smart-robot-dog-model-overview";
const petoiManual = "https://guide.petoi.com/product/bittle-x-v2";

function bittleLeg(front: boolean, side: -1 | 1): StudyPart[] {
  const right = side === 1;
  const key = (front ? "front-" : "rear-") + (right ? "right" : "left");
  const en = (front ? "Front " : "Rear ") + (right ? "right " : "left ");
  const ja = (right ? "右" : "左") + (front ? "前脚" : "後脚");
  const hipX = front ? 36 : -37;
  const hipY = 11;
  const kneeX = front ? (right ? 13 : 32) : (right ? -60 : -70);
  const kneeY = (right ? -14 : -10);
  const pawX = front ? (right ? 9 : 50) : (right ? -45 : -80);
  const pawY = right ? -47.9 : -45;
  const thigh = Math.hypot(hipX - kneeX, hipY - kneeY);
  const shin = Math.hypot(kneeX - pawX, kneeY - pawY);
  const angle = (dx: number, drop: number) => Math.atan2(dx, drop) * 180 / Math.PI;
  const along = front ? 1 : -1;
  const tint = right ? "#fcbe17" : "#d99918";
  return [
    component(key + "-pivot", "motor", [en + "upper servo", ja + "の付け根のサーボ"], C.caseBlack,
      [20, 20, 11.6], [hipX, hipY, side * 29.3], [along * 14, 0, side * 24],
      front
        ? right
          ? ["The upper servo swings the front leg relative to the chassis. A second drive changes the angle at the knee.",
             "付け根のサーボが胴体に対して前脚を振ります。もう1つのサーボで膝の角度が変わります。"]
          : ["The left and right front servos can move separately. Their timing changes how long each foot supports the body.",
             "左右の前脚は別々に動きます。動かすタイミングに応じて、それぞれの足が体を支える時間が変わります。"]
        : right
          ? ["The rear upper servo swings the thigh. During a step the rear foot can push against the floor while the body moves forward.",
             "後脚の付け根が上脚を振ります。歩行中は後ろ足で床を押しながら胴体を前に進められます。"]
          : ["Two driven joints per leg account for eight of the dog’s nine moving joints. The neck supplies the ninth.",
             "脚ごとに2関節、4本で8関節が駆動します。9番目の関節は首にあります。"],
      { shape: "cylinder", finish: "matte-plastic",
        cutouts: [{ shape: "circle", size: [3, 3] }] }),
    component(key + "-upper", "shell-front", [en + "upper link", ja + "の上部リンク"], tint,
      [14, thigh + 14, 8.2], [(hipX + kneeX) / 2, (hipY + kneeY) / 2, side * 39.5],
      [along * 26, -12, side * 52],
      right
        ? front
          ? ["The yellow link spans the two pivots. Watch how changing the upper angle also moves the knee through an arc.",
             "黄色いリンクが2つの軸をつなぎます。付け根の角度を変えると膝も円弧を描いて動きます。"]
          : ["The link keeps a fixed distance between the upper joint and the knee. The angles change as the foot reaches forward.",
             "付け根と膝の距離を一定に保つ部品です。足を前に出すときは関節の角度が変わります。"]
        : front
          ? ["The near and far legs are drawn at different angles to show a step. The link length stays fixed as the leg turns.",
             "歩行中の違いが分かるよう、左右の脚で角度を変えています。関節が回ってもリンク自体の長さは変わりません。"]
          : ["This link carries the lower joint with it when the thigh swings. The controller coordinates both joint angles.",
             "上脚が振れるとリンクに沿って下側の関節も移動します。制御基板が2つの関節の動きを合わせます。"],
      { rotationZ: angle(kneeX - hipX, hipY - kneeY), radius: 6.8, finish: "plastic",
        cutouts: [
          { shape: "rect", size: [4.9, thigh - 12.5], radius: 2.35 },
          ...sides.map(sign => ({ shape: "circle" as const, size: [3.8, 3.8] as [number, number],
            offset: [0, sign * thigh / 2] as [number, number] })),
        ] }),
    component(key + "-lower", "motor", [en + "knee and foot", ja + "の膝と足先"], charcoal,
      [14.6, shin + 9, 9.5], [(kneeX + pawX) / 2, (kneeY + pawY) / 2, side * 48.7],
      [along * 34, -31, side * 86],
      front
        ? right
          ? ["The knee drive changes the reach of the leg. The foot is the end of the linkage and has no additional ankle motor.",
             "膝の駆動で脚の届く範囲が変わります。足先はリンクの末端で、足首専用のモーターはありません。"]
          : ["A bent knee can lift the paw clear of the floor. Straightening the leg brings the paw back toward contact.",
             "膝を曲げると足先を床から浮かせられます。脚を伸ばすと足先が再び床に近づきます。"]
        : right
          ? ["The lower link carries the contact point at its tip. Small knee changes move that point along a curve.",
             "下部リンクの先端が床に触れる部分です。膝を少し動かすだけでも接地点が曲線に沿って移ります。"]
          : ["This pose shows a raised rear paw. Its height depends on both leg joints and on the angle of the body.",
             "図では左後ろ足が浮いています。足先の高さは脚の両関節と胴体の傾きで変わります。"],
      { rotationZ: angle(pawX - kneeX, kneeY - pawY), finish: "matte-plastic",
        outline: [[-4.3, -shin / 2 - 4.5, 4], [4.3, -shin / 2 - 4.5, 4],
          [7.3, shin / 2 + 4.5, 5.5], [-7.3, shin / 2 + 4.5, 5.5]],
        cutouts: [
          { shape: "circle", size: [4.6, 4.6], offset: [0, shin / 2 - 1.3] },
          { shape: "rect", size: [4.1, shin - 11], radius: 2, offset: [0, -1.1] },
          { shape: "circle", size: [2.6, 2.6], offset: [0, -shin / 2] },
        ] }),
  ];
}

const bittle: Study = {
  deviceId: "petoi-bittle-x-v2", name: "Petoi Bittle X V2",
  shape: "box", orientation: "upright",
  sources: [
    "https://www.petoi.com/products/petoi-robot-dog-bittle-x-voice-controlled",
    petoiManual, petoiManual + "/quick-start-guide/assembling", petoiSpec,
  ],
  dimensions: {
    w: { value: 200, url: petoiSpec, note: "Standard Bittle X V2, side view. The long axis runs from tail to muzzle. This pose excludes the optional arm and camera." },
    h: { value: 110, url: petoiSpec }, t: { value: 110, url: petoiSpec },
  },
  parts: [
    component("chassis", "shell-front", ["Body frame", "胴体フレーム"], yellow,
      [96, 8, 46.8], [0, 8, 0], [0, 0, 4],
      ["The frame carries the four upper joints, the battery and the controller. The diagram shows the standard dog without the optional arm.",
       "フレームが4本の脚の付け根、バッテリー、制御基板を支えます。図はアームを付けない標準の犬型です。"],
      { radius: 3.7, finish: "plastic",
        windows: [-31, 31].map(x => ({ size: [3.3, 3.3], offset: [x, 0], color: C.chip })) }),
    component("back", "shell-back", ["Curved back", "背中のカバー"], C.caseDark,
      [83, 10.8, 44.2], [-1, 21.8, 0], [-7, 38, -16],
      ["The dark upper shell covers the electronics. A touch sensor on the back gives the V2 another way to receive input.",
       "濃い色のカバーが電子部品を覆います。V2は背中へのタッチも入力として受け取れます。"],
      { outline: [[-41.5, -5.4, 1.6], [41.5, -5.4, 1.6], [34, 4, 3.2],
          [18, 5.4, 4], [-21, 5.4, 4], [-35, 3, 3.2]], finish: "matte-plastic" }),
    component("controller", "pcb", ["BiBoard V1", "BiBoard V1制御基板"], "#226259",
      [66, 1.65, 40], [0, 13, 0], [-5, 22, 22],
      ["The V2 kit includes Petoi’s ESP32-based BiBoard V1. The board coordinates the joints and receives motion information from the gyroscope.",
       "V2にはESP32を使うBiBoard V1が付属します。関節の動きを調整し、ジャイロから回転の情報を受け取ります。"],
      { radius: 0.45 }),
    component("voice", "chip", ["Voice control", "音声認識部"], C.chip,
      [16.5, 2.15, 12], [13, 15.1, 5], [16, 35, 42],
      ["The built-in voice module recognizes spoken cues. Petoi also supports ten custom commands, including sounds you choose.",
       "内蔵の音声認識部が声の合図を聞き取ります。好きな音を含め、独自の合図を10個登録できます。"],
      { radius: 0.65 }),
    component("battery", "battery", ["Rechargeable battery", "充電式バッテリー"], "#222328",
      [67, 13.8, 36], [-3, -3, 0], [-9, -22, 9],
      ["The pack sits under the chassis in a sliding mount. It supplies the controller and the leg drives.",
       "バッテリーは胴体下のスライド式ホルダーに収まり、制御基板と脚の駆動部に電力を送ります。"],
      { radius: 6.5, windows: [{ size: [8, 2.5], offset: [21, -0.5], color: "#55595b" }] }),
    component("tail", "shell-back", ["Tail", "しっぽ"], "#1b1c20",
      [51.7, 11, 5.3], [-73.9, 14.8, 0], [-39, 12, -2],
      ["The curved tail extends the silhouette behind the chassis. The powered joints are all in the neck and legs.",
       "しっぽが胴体の後ろへ湾曲して伸びます。モーターで動く関節は首と脚にあります。"],
      { outline: [[-25.85, 4.8, 0.75], [-10, -3, 2], [20, -5.5, 2],
          [25.85, -4.7, 1.2], [25.85, 0.3, 1], [-25.85, 5.5, 0.3]], finish: "rubber" }),
    component("neck", "motor", ["Neck servo", "首のサーボ"], C.caseBlack,
      [14.2, 13.7, 14.2], [47.75, 19, 0], [26, 2, 1],
      ["One servo turns the head. The other eight move the legs, so the dog can look around while holding a stance.",
       "首のサーボが1つ、脚のサーボが合計8つあります。姿勢を保ったまま頭の向きを変えられます。"],
      { shape: "cylinder", axis: "y", finish: "matte-plastic" }),
    component("jaw", "shell-back", ["Lower head", "頭部の下側"], charcoal,
      [44, 12, 27], [77, 22, 0], [39, 11, 9],
      ["The lower head joins the neck mechanism. It turns with the head as a single unit.",
       "頭部の下側は首の機構につながり、顔全体と一緒に向きを変えます。"],
      { outline: [[-22, -4, 3], [-12, -6, 2], [18, 0, 2], [22, 6, 1.7], [-22, 6, 3]] }),
    component("head", "shell-front", ["Standard head", "標準ヘッド"], yellow,
      [45.8, 15, 28], [77, 35.6, 0], [38, 31, 3],
      ["The yellow muzzle belongs to the standard head. Camera-based projects need additional hardware.",
       "黄色い鼻先は標準ヘッドの形です。カメラを使うプロジェクトには追加の機材が必要です。"],
      { outline: [[-22.9, -7.5, 3.2], [20, -7.5, 2.4], [22.9, 0, 2.7],
          [4, 7.5, 4.5], [-22.9, 7.5, 6]], finish: "plastic",
        windows: [{ size: [4.4, 4.4], offset: [0, 0.7], color: C.glass }] }),
    ...sides.map(side => component(side > 0 ? "right-ear" : "left-ear", "shell-front",
      side > 0 ? ["Right ear", "右耳"] : ["Left ear", "左耳"], yellow,
      [11.5, 11.65, 5.7], [62.2 + side * 2.3, 49, side * 9.1], [21, 50, side * 20],
      side > 0
        ? ["The pointed ear follows the head’s movement. There is no extra servo assigned to this feature.",
           "尖った耳は頭と一緒に向きを変えます。耳専用のサーボはありません。"]
        : ["The two ear shapes make the head’s orientation easy to read from above during a turn.",
           "2つの耳の位置を見ると、旋回中の頭の向きを上から見分けやすくなります。"],
      { outline: [[-4, -5.825, 1.2], [5.75, -5.825, 1.2], [-5.75, 5.825, 0.85]], finish: "plastic" })),
    ...bittleLeg(true, -1), ...bittleLeg(true, 1),
    ...bittleLeg(false, -1), ...bittleLeg(false, 1),
  ],
};

export const robotStudies: Study[] = [duck, bittle];
