import type { DeviceEntry } from "./types.js";

// These are examples of observable checks, never claims of compatibility.
// Use a stock function only when the manufacturer's instructions support it.
type Example = readonly [string, string];
// Choose a check for the specific model first. The category examples below
// still cover unfamiliar models and devices supplied by API callers.
const checks = new Map<string, Example>();
function add(ids: readonly string[], en: string, ja: string) {
  const check: Example = [en, ja];
  for (const id of ids) checks.set(id, check);
}

add(
  ["raspberry-pi-4b", "raspberry-pi-5"],
  "Read the model printed on the Pi. On a running system, compare the OS and audio devices with the Linux setup guide before installing Muse.",
  "基板の印字でPiの機種を確認します。起動済みなら、Museを入れる前にOSと音声機器をLinuxの手順書と照合します。",
);
add(
  ["raspberry-pi-zero-2w"],
  "Check for “Zero 2 W” on the board. Match the connectors to your adapters before starting the Linux setup.",
  "基板の「Zero 2 W」の印字を確認します。Linuxの設定を始める前に、手持ちの変換アダプターと端子の形を見比べましょう。",
);
add(
  ["dell-wyse-5070", "hp-t620-plus", "intel-nuc", "lenovo-thinkcentre-tiny"],
  "On the existing system, check whether your chosen microphone and speaker appear in the sound settings. Leave recording off.",
  "今のOSのサウンド設定を開き、使いたいマイクとスピーカーが一覧に出るか確認します。録音は不要です。",
);
add(
  [
    "seeed-respeaker-lite-xiao-esp32s3", "home-assistant-voice-pe", "espressif-esp32-s3-box-3",
    "aipi-lite",
  ],
  "Find the microphone and the mute control or indicator in the manual. How will you tell when the assistant can hear you?",
  "説明書でマイクの位置とミュート操作や表示を探し、音声を拾う状態をどう見分けるか確かめます。",
);
add(
  [
    "espressif-esp32-c5-devkitc-1", "espressif-esp32-c6-devkitc-1",
    "espressif-esp32-s3-devkitc-1", "esp32-devkit-c",
  ],
  "Find the USB connector used for programming in the board diagram. Match it to a data cable you own before connecting anything.",
  "基板図で書き込みに使うUSB端子を探し、手持ちのデータ通信用ケーブルと形が合うか、つなぐ前に確認します。",
);
add(
  ["seeed-xiao-nrf54l15-sense", "beken-bk7258-ai-toy-dev-board"],
  "Read the full board name on the label. Does it match the target in the setup instructions, including the suffix? Leave the firmware as it is.",
  "ラベルの基板名と手順書の対象機種を末尾の文字まで照合します。今のファームウェアはそのままにします。",
);
add(
  ["m5stack-sticks3", "m5stack-stickc-plus2"],
  "Read the complete model name on the case. Do you have a StickS3 or a StickC Plus2? Match it to the setup target.",
  "ケースの型番を読み、StickS3とStickC Plus2のどちらか確かめてから、設定手順の対象機種と照合します。",
);
add(
  ["m5stack-cores3", "m5stack-core2-v1-0"],
  "Match the model and revision on the case with the board in the setup guide. Check the generation before choosing any add-ons.",
  "ケースにある機種名と版を手順書の対象基板と照合します。拡張部品を選ぶ前に世代を確認しましょう。",
);
add(
  ["m5stack-stackchan"],
  "Compare your base and controller labels with the parts list. Identify the moving joints in the drawing before turning anything on.",
  "台座と制御基板の型番を部品表と照合し、電源を入れる前に図で関節の位置を確かめます。",
);
add(
  ["m5stack-cardputer-adv"],
  "Find the model suffix on the case. If a text editor is already installed, type a test word, then erase it. Are the keys easy to reach?",
  "本体の型番の末尾を確認します。既存のエディターがあれば、短い単語を打って消し、指が届きやすいか試しましょう。",
);
add(
  ["m5stack-stopwatch"],
  "With the unit off, hold it the way you would at the bench. Can you reach one button by touch without hitting a second one?",
  "電源を切った状態で作業時と同じように持ち、隣のボタンに触れずに指先で一つのボタンを選べるか試します。",
);
add(
  ["seeed-sensecap-watcher"],
  "Find the backup and recovery steps for your exact Watcher in the guide. Pause here if you cannot identify how to restore it.",
  "手元のWatcherに合うバックアップと復元の手順を探します。元に戻す方法を確認できるまで、書き込みには進みません。",
);
add(
  ["seeed-sensecap-indicator"],
  "Place the display where you plan to read it. Can you make out one existing value without picking it up?",
  "設置したい場所に置き、持ち上げなくても画面に出ている数値を一つ読み取れるか試します。",
);
add(
  ["waveshare-esp32-s3-touch-amoled-1-75c", "waveshare-esp32-s3-touch-amoled-1-75"],
  "Check the box or order for a final C. The screens are the same size but use different firmware profiles.",
  "箱や注文履歴で型番の末尾にCがあるか確認します。画面サイズは同じでも、フラッシュ容量と書き込み設定が異なります。",
);
add(
  [
    "seeed-reterminal-e1001", "seeed-reterminal-e1002", "seeed-reterminal-e1003",
    "seeed-reterminal-sticky",
  ],
  "Cut paper to the documented screen size. Write the next event in black and place the paper where you’ll read it. Is the time clear?",
  "画面の寸法に合わせて紙を切り、次の予定を黒字で書きます。使いたい場所に置き、時刻がはっきり読めるか試します。",
);
add(
  [
    "ideaspark-esp32-1-9-lcd", "waveshare-esp32-c6-touch-amoled-1-8",
    "waveshare-esp32-c6-lcd-1-47",
  ],
  "Sketch one reminder at the screen’s actual size. Is there room for both a time and a short label?",
  "画面と同じ大きさの紙に予定を一つ書きます。時刻と短い用件の両方が収まるか試します。",
);
add(
  [
    "waveshare-esp32-p4-wifi6-touch-lcd-3-5", "waveshare-esp32-s3-touch-lcd-7",
    "waveshare-esp32-p4-wifi6-touch-lcd-4-3", "guition-jc3248w535", "freenove-fnk0104b",
    "sunton-esp32-2432s028r", "waveshare-esp32-s3-touch-lcd-4-3b",
    "waveshare-esp32-c5-touch-lcd-3-5",
  ],
  "Compare the full board code with the display guide. Sketch two touch targets on paper at actual size. Can you tap one without covering the other?",
  "基板の型番を画面の図と照合します。実寸の紙にボタンを二つ描き、片方を隠さずにもう片方を押せるか試しましょう。",
);
add(
  [
    "apple-ipad-mini-4", "ipad-2", "onn-7-2024-kiosk", "google-pixel-3a", "oneplus-5t",
    "samsung-galaxy-s9", "google-nexus-5x",
  ],
  "Open a sample day in the existing browser. Can you read the next event from across the table? No calendar login is needed.",
  "標準ブラウザーで予定表の見本を開き、テーブルの向こうから次の予定が読めるか試します。カレンダーへのログインは不要です。",
);
add(
  [
    "electric-objects-eo1", "tidbyt-gen1", "ulanzi-tc001-awtrix-ng", "geekmagic-smalltv-ultra",
    "chumby",
  ],
  "On an existing setup, look at one clock or picture from the intended spot. How much information is easy to take in at a glance?",
  "設定済みの機器で時計や写真を表示し、設置場所から一目でどこまで読めるか試しましょう。",
);
add(
  [
    "barnes-noble-nook-touch", "amazon-kindle-paperwhite-gen2", "kobo-clara-hd", "remarkable-2",
    "boox-poke-3", "kindle-paperwhite-7th-gen-koreader", "remarkable-1-toltec",
  ],
  "Open a local page in the normal reader. Adjust the text size for your usual viewing distance. How many lines still fit?",
  "標準のリーダーで端末内のページを開きます。普段の距離から読みやすい文字サイズに調整し、何行収まるか数えてみましょう。",
);
add(
  [
    "amazon-echo-show-5-2nd-gen-techo5", "amazon-echo-show-5-1st-gen-techo5",
    "amazon-echo-show-8-1st-gen-techo5", "amazon-echo-spot-1st-gen-techo5",
  ],
  "Read the clock from the intended position. Then check the generation on the label against the guide before choosing a reuse option.",
  "置きたい場所から時計が読めるか試します。再利用の方法を選ぶ前に、ラベルの機種と世代を資料で確認しましょう。",
);
add(
  ["amazon-echo-dot-2nd-gen-echocli"],
  "If audio is already paired, try a short sound at low volume. Can you stop it from the source device?",
  "接続済みなら小さな音量で短い音を流し、再生元の端末から停止できるか確かめます。",
);
add(
  [
    "pimoroni-hyperpixel-4", "waveshare-7-5-epaper-hat", "waveshare-10-3-epaper",
    "pimoroni-inky-impression-7-3",
  ],
  "Compare the display revision and connector with the manufacturer’s guide. Which controller and cable does this version need?",
  "画面の版と端子をメーカーの資料と照合します。この版に必要な制御基板とケーブルを確認しましょう。",
);
add(
  ["lilygo-ttgo-t5-epaper", "lilygo-t-display-s3", "lilygo-t5-epaper-s3", "m5stack-coreink"],
  "Find the board revision and match it to the manufacturer’s screen example. Which direction is up in the sample image?",
  "基板の版に合うメーカーの表示例を探し、見本の画像で画面の上方向を確認します。",
);
add(
  ["atari-flashback"],
  "Read the model number on the console. On an existing setup, move one place in the game menu and back. Does each press move exactly once?",
  "本体の型番を確認します。接続済みならゲーム一覧で選択位置を一つ動かして戻し、1回押すと一つだけ動くか試します。",
);
add(
  ["valve-steam-link"],
  "On the hardware box, try moving between two menu items with the existing controller. Can you go back without starting a stream?",
  "専用機のメニューで、手元のコントローラーを使って隣の項目に移動します。配信を始めずに元の項目へ戻れるか試しましょう。",
);
add(
  ["chromecast-1st-gen"],
  "Check the generation on the device. On an existing setup, see whether a trusted sending app lists this receiver. Leave casting off.",
  "本体の世代を確認します。設定済みなら普段使うアプリの送信先一覧に機器があるか調べます。画面の送信は不要です。",
);
add(
  ["olimex-esp32-poe"],
  "Find the exact board revision in the manual. Check which power options are allowed for that revision before connecting anything.",
  "手元の基板の版を説明書で探し、何も接続せずに、その版で使える給電方法を確認します。",
);
add(
  [
    "nvidia-jetson-orin-nano-super-devkit", "nvidia-jetson-agx-orin-64gb-devkit",
    "nvidia-jetson-agx-thor-devkit", "nvidia-jetson-nano-4gb-devkit", "synaptics-coralboard-sl",
    "seeed-recomputer-super-j4012",
  ],
  "Pick a vendor example with a sample image. Compare its board and software requirements with your existing system before installing anything.",
  "メーカーの画像サンプルを一つ選び、インストールの前に必要な基板とソフトウェアの版を手元の環境と照合します。",
);
add(
  ["waveshare-hailo-8-m2"],
  "Compare the module’s key and length with the slot specifications in your computer’s manual. Check both before opening the case.",
  "パソコンを開ける前に、モジュールの端子の切り欠きと長さが仕様書にあるスロットの条件に合うか調べます。",
);
add(
  ["sonoff-nspanel-original", "sonoff-basic-r2", "shelly-1"],
  "Use the model on the packaging or in the existing app to find its manual. Leave the enclosure closed and all wiring untouched.",
  "箱や設定済みアプリの型番を使って対応する説明書を探します。本体は開けず、配線には触れません。",
);
add(
  ["sonoff-zbdongle-e"],
  "Compare the final letter on the product label with the adapter name in the setup guide. Keep the current pairing and firmware.",
  "ラベルの型番の末尾の文字を設定手順にあるアダプター名と照合します。ペアリングやファームウェアは変更しません。",
);
add(
  ["irobot-roomba-980-dorita", "dreame-l10-pro-valetudo"],
  "With the robot parked, compare the status in its existing app with the indicator on the robot. Keep the robot still.",
  "停止中のロボットの表示と、設定済みアプリの状態表示を見比べます。走行させる必要はありません。",
);
add(
  ["ricoh-theta-sc"],
  "Find the still image and video symbols in the manual. Which mode is indicated on the camera? Leave the shutter untouched.",
  "説明書で静止画と動画のマークを探し、今の表示がどちらか確認します。シャッターは押しません。",
);
add(
  ["oculus-quest-1"],
  "Compare the exact headset generation with the requirements of one app you want to run. Check current support before buying accessories.",
  "使いたいアプリを一つ選び、ヘッドセットの世代が今も対応しているか確認してから周辺機器を検討します。",
);
add(
  ["rabbit-r1"],
  "Find a menu that already works on your device. Can you move one item with the wheel and return to the same place?",
  "利用できるメニューでホイールを使い、一つ隣の項目へ移動して元の位置に戻れるか試します。",
);
add(
  ["logitech-harmony-hub-aioharmony"],
  "Look at one existing activity in the app. Which devices would it control? Leave the activity stopped and all settings unchanged.",
  "設定済みアプリで操作の組み合わせを一つ選び、対象の機器を読み取ります。実行や設定変更は不要です。",
);
add(
  [
    "wyze-cam-v2", "wyze-cam-v2-dafang-hacks", "wyze-cam-v3-wz-mini-hacks",
    "atom-cam-2-thingino",
  ],
  "On an existing setup, point the camera at a small object away from people. Check the framing in the live view without saving a clip.",
  "設定済みのカメラを人が映らない場所で小物に向け、映る範囲をライブ画面で確かめます。動画の保存は不要です。",
);
add(
  ["arduino-uno-r3"],
  "Find the built-in LED on the board diagram. On an existing setup, compare its behavior with the example that is already loaded.",
  "基板図で内蔵LEDの位置を探します。設定済みなら、書き込み済みの例と実際の点灯の様子を見比べましょう。",
);
add(
  ["clockworkpi-picocalc"],
  "In a text editor that is already installed, type a short formula as text and erase it without running or saving it. Are the keys comfortable?",
  "エディターがあれば、短い式を文字として入力し、実行や保存をせずに消します。キーの押しやすさを試しましょう。",
);

const everydayChecks: Record<string, Example> = {
  display: [
    "Use the normal viewer or a documented demo to show one sample item, such as ‘09:00 · Walk’. Can you read it at the intended viewing distance?",
    "標準の表示機能や資料にあるデモで「9時　散歩」などの見本を1件表示し、使う場所から読める距離を確かめます。",
  ],
  speaker: [
    "At a low volume, play a short sample using the normal controls. Check that you can hear it and stop it again.",
    "通常の操作で短い音を小さな音量で再生し、使う場所で聞こえるか、停止できるかを確かめます。",
  ],
  handheld: [
    "Open a menu with the usual controls, select a harmless item such as Help, then go back. Which action would your project reuse?",
    "普段の操作でメニューを開き、ヘルプなどを表示して元に戻ります。作りたいものに使えそうな操作を一つ選びます。",
  ],
  bulb: [
    "If brightness control is already available, change it a little with the normal control. Check the light, then restore the original setting.",
    "すでに調光できる場合は、いつもの操作で明るさを少し変えます。変化を確認したら元に戻します。",
  ],
  wearable: [
    "Open the normal watch display and read one value at a glance. Check whether it is large enough for the intended use.",
    "いつもの表示画面を開き、一目で時刻などの値を読めるか確かめます。使いたい場面に合う文字の大きさを考えます。",
  ],
  router: [
    "On equipment you manage, compare the model and revision on the label with the read-only status page. Leave network settings unchanged.",
    "自分で管理している機器で、本体ラベルの型番と版を読み取り専用の状態画面と照合します。ネットワーク設定は変更しません。",
  ],
  sensor: [
    "Use a manufacturer sample or a harmless object, away from people. Check whether the intended input produces a visible change, without saving or sharing recordings.",
    "メーカーの見本か人のいない場所に置いた小物を使い、入力に応じて表示が変わるかを確かめます。録画や共有はしません。",
  ],
  input: [
    "Use the normal controls to move a selection by one item, then back. Check for a single response to each press.",
    "いつもの操作で選択位置を一つ動かしてから元に戻し、1回の操作に対して1回だけ反応するか確かめます。",
  ],
  sbc: [
    "Compare one documented startup indicator with what you see on an existing setup. If setup is incomplete, note which prerequisite is missing.",
    "設定済みの機器で、起動時の表示を資料と1点照合します。まだ起動できない場合は、足りないものを記録します。",
  ],
  "mini-pc": [
    "On an existing setup, open the usual system information screen. Check the installed model against the project requirements.",
    "設定済みの機器でシステム情報を開き、表示される型番をプロジェクトの要件と照合します。",
  ],
};
const hostCheck: Example = [
  "Look up the required host and interface. Compare both with the computer you already have and flag any mismatch before ordering.",
  "必要な本体の機種と接続方式を資料で確認し、手元の機器と照合します。違いがあれば注文前に書き出します。",
];
const fallback: Example = [
  "Choose a read-only check from the manual, such as comparing the model label with the supported models. Record what matches and what is still missing.",
  "対応機種の一覧と本体の型番を照合するなど、設定を変えずにできる確認を説明書から一つ選びます。一致した点と不明な点を書き出します。",
];

// Keep compatibility checks alongside the source links, before the first test.
export function modelRequirement(id: string): readonly [string, string] | undefined {
  if (id === "gopro-hero4") return [
    "Match HERO4 Black or Silver to its own manual. The two models have different controls. Open GoPro does not support HERO4.",
    "HERO4はBlackとSilverで操作方法が異なります。機種名と取扱説明書を照合します。HERO4はOpen GoProの対象外です。",
  ];
  if (id === "gopro-hero567") return [
    "Match the Black model number to its manual. Open GoPro does not support HERO5, HERO6 or HERO7. Use the archived community notes only as background.",
    "Blackの機種名と取扱説明書を照合します。HERO5・6・7はOpen GoProの対象外です。更新を終了した有志の資料は参考情報としてお読みください。",
  ];
  if (id === "lifx-a19-aiolifx") return [
    "Check the bulb in the Home Assistant LIFX integration. For a Python project, use lifx-async. The older aiolifx library is archived.",
    "Home AssistantのLIFX連携で使える機能を電球の種類ごとに確認します。Pythonではlifx-asyncが使えます。旧ライブラリのaiolifxは更新を終了しています。",
  ];
}

export function firstCheck(device: Pick<DeviceEntry, "id" | "category">): Example {
  const check = checks.get(device.id);
  if (check) return check;
  if (device.id === "gopro-hero4") return [
    "With the camera on, find the Photo and Video icons in the manual. Which one matches the camera status screen? Leave recording off.",
    "電源を入れた状態で、取扱説明書の写真と動画のアイコンを見比べます。カメラのステータス画面にはどちらが表示されていますか。録画は不要です。",
  ];
  if (device.id === "gopro-hero567") return [
    "Frame a small object on the table. Can you see both ends on the camera’s rear screen? Leave recording off.",
    "卓上の小物にカメラを向け、背面のプレビュー画面で小物の両端が収まるか確かめます。録画は不要です。",
  ];
  if (device.id === "lifx-a19-aiolifx") return [
    "Test a quiet reminder on a light you control. Note its brightness, dim it one step, then restore it. If you use Home Assistant, check that its readout follows both changes.",
    "音を鳴らさずに合図を送れるか、自分が操作できる照明で試します。元の明るさをメモし、1段階暗くしてから元に戻します。Home Assistantを使っている場合は、画面の値も変わってから元に戻るか確認します。",
  ];
  if (device.id === "raspberry-pi-ai-hat-plus" || device.id === "raspberry-pi-ai-hat-plus-2") return hostCheck;
  if (!device.category || !Object.hasOwn(everydayChecks, device.category)) return fallback;
  return everydayChecks[device.category] ?? fallback;
}
