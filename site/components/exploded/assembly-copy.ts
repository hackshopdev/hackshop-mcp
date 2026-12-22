// Display copy for the assembly packages. Preserve source text for unfamiliar labels.
const labels: Record<string, string> = {
  "Connections and agent flow": "接続とエージェントの流れ",
  "Cradle and cable opening are free of stringing.": "台座とケーブル穴に糸引きが残っていない。",
  "The Orb sits without force or wobble.": "Orb が無理なく収まり、ぐらつかない。",
  "PWR and BOOT buttons stay clear.": "PWR と BOOT ボタンがスタンドに干渉しない。",
  "The plug seats fully without bending the cable at the opening.": "プラグが奥まで入り、開口部でケーブルが折れ曲がっていない。",
  "A computer or USB power source powers the Orb through the cable.": "コンピューターまたは USB 電源からケーブルを通じて Orb に給電します。",
  "Flashing and the serial monitor need a data-capable cable.": "書き込みとシリアルモニターにはデータ通信対応ケーブルが必要です。",
  "Hold the upper PWR button to record a push-to-talk voice note through the dual microphones.": "上側の PWR ボタンを押している間、2つのマイクで音声を録音します。",
  "Muse status, text replies and received color images appear on the 466 × 466 AMOLED.": "466 × 466 の AMOLED に Muse の状態、テキストの返答、受信したカラー画像を表示します。",
  "Stock Muse replies are text. Spoken replies need a separate TTS integration.": "標準の返答はテキストです。読み上げには音声合成（TTS）との連携が必要です。",
  "Assembled": "完成図", "Guided build": "組立手順", "Connections & agent flow": "接続と信号の流れ",
  "All three assemblies": "3つの構成部品", "Purchased Orb": "購入した Orb 本体",
  "Printed stand": "3Dプリント製スタンド", "USB-C data cable": "USB-C データケーブル",
  "Buy, keep closed": "完成品のまま使う部品", "Print": "3Dプリント", "Route and plug in": "配線・接続",
  "Make the stand": "スタンドを作る", "Seat the purchased Orb": "Orb 本体を載せる",
  "Route the data cable": "データケーブルを通す",
  "Orb seats in the cradle": "Orb と台座のはめ合い", "Plug into the Orb": "Orb への接続",
  "Through the stand opening": "スタンドの開口部", "Cable to the computer": "コンピューターへの配線",
  "USB power": "USB 給電", "Flash and serial": "書き込みとシリアル通信", "Ask Muse": "Muse に話しかける",
  "Read the reply": "画面で返答を読む", "Spoken reply": "音声での返答",
  "Power": "電源", "Data": "データ", "Muse input": "Muse への入力", "Muse output": "Muse からの出力",
  "You": "利用者", "Computer or USB power": "コンピューターまたは USB 電源", "Your Muse VM": "自分の Muse VM",
  "Orb USB-C port": "Orb の USB-C 端子", "Computer-side plug": "コンピューター側プラグ",
  "Device-side plug": "機器側プラグ", "PWR button (push to talk)": "PWR ボタン（押して話す）",
  "Built-in microphones and speaker (inside the sealed Orb, not shown)": "内蔵マイクとスピーカー（Orb 内部のため非表示）",
  "Round AMOLED": "円形 AMOLED", "Official CAD": "公式 CAD", "Published dimensions": "公表寸法",
  "Generated CAD": "生成した CAD", "Schematic": "模式図",
  "Sealed · bought finished, never opened": "完成品のまま使用", "You make and fit this": "自分で組み付ける部品",
  "not built yet": "実機未製作", "physical prototype shown": "実物の試作品を掲載", "validated build": "実機検証済み",
  "Place": "配置", "Insert": "挿入", "Connect": "接続", "Route the cable": "配線", "Fasten": "固定",
  "Back up": "バックアップ", "Flash": "書き込み", "Pair": "ペアリング", "Verify": "動作確認",
  // reSpeaker voice node
  "Press the plug straight onto the small round connector with the board unplugged.": "電源を外した状態で、プラグを小さな丸い端子に真上から押し込みます。",
  "The small board's port, not the larger port at the other end.": "小さい基板側の端子です。反対側の大きい端子ではありません。",
  "The socket is on the underside of the board. The plug is keyed and needs no force.": "ソケットは基板の裏面にあります。プラグには向きがあり、力は要りません。",
  "Two 10 × 10 × 8 mm blocks. The drawing does not say how they stay in place.": "10 × 10 × 8 mm のブロック2個です。固定方法は図面に書かれていません。",
  "Two screws hold it. The other two studs only support the board.": "ねじ2本で固定します。残りの2本のスタッドは基板を支えるだけです。",
  "Read the reply in the app": "アプリで返答を読む",
  "All parts in order": "部品の順番", "Electronics": "電子部品", "Enclosure": "ケース", "Plug in": "接続",
  "Microphone board with XIAO": "XIAO 付きマイク基板", "Wi-Fi antenna": "Wi-Fi アンテナ", "Enclosed speaker": "箱入りスピーカー",
  "Acrylic case": "アクリルケース", "Feet and small plate": "脚と小プレート", "Two board screws": "基板用ねじ2本",
  "Attach the Wi-Fi antenna": "Wi-Fi アンテナを取り付ける", "Flash and pair the loose board": "組み付け前の基板に書き込み、ペアリングする",
  "Build the case around the speaker": "スピーカーを入れてケースを組む", "Fit the feet and small plate": "脚と小プレートを取り付ける",
  "Connect the speaker": "スピーカーを接続する", "Fix the microphone board": "マイク基板を固定する", "Reconnect the XIAO": "XIAO にケーブルを戻す",
  "The plug sits flat and does not lift when you let go.": "プラグが水平に収まり、手を離しても浮かない。",
  "The text reply appears in the Muse app.": "Muse アプリにテキストの返答が表示される。",
  "The board is unplugged before you continue.": "次へ進む前に、基板からケーブルを抜いてある。",
  "The cone has room to move.": "スピーカーのコーンが何にも触れない。", "No panel bends when the screws are snug.": "ねじを締めてもパネルが反らない。",
  "All four feet touch the table and the small plate sits level.": "4つの脚が机に接し、小プレートが水平になっている。",
  "The plug went in without force.": "プラグが無理なく入った。", "Nothing is plugged into either USB-C port.": "どちらの USB-C 端子にも何も挿していない。",
  "Both microphones and both USB-C ports are clear.": "2つのマイクと両方の USB-C 端子がふさがれていない。",
  "The question test still works.": "もう一度質問して、返答が表示される。",
  "Antenna onto the XIAO": "XIAO へのアンテナ接続", "USB-C into the XIAO": "XIAO への USB-C 接続", "Speaker plug into SPK": "SPK 端子へのスピーカー接続",
  "Foam between case and plate": "ケースと小プレートの間のフォーム", "Board on the studs": "スタッドに載せた基板",
  "Muse app on your phone": "スマートフォンの Muse アプリ", "Cable plug": "ケーブルのプラグ", "XIAO USB-C port": "XIAO の USB-C 端子",
  "XIAO BOOT button (hold to talk)": "XIAO の BOOT ボタン（押して話す）", "Two microphones": "2つのマイク", "SPK socket": "SPK 端子", "Speaker": "スピーカー",
  "The XIAO port powers the node in daily use.": "普段は XIAO の端子から給電します。",
  "Muse firmware goes in through the XIAO port. The audio chip's own firmware uses the larger port.": "Muse のファームウェアは XIAO の端子から書き込みます。音声チップのファームウェアには大きい方の端子を使います。",
  "Hold BOOT on the XIAO, speak and release.": "XIAO の BOOT を押したまま話し、離します。",
  "The reply appears as text in the Muse app.": "返答は Muse アプリにテキストで表示されます。",
  "The speaker is wired, but Muse playback on this board is not verified.": "スピーカーは接続しますが、この基板での Muse の音声再生は未確認です。",
};

export function assemblyLabel(label: string, ja: boolean): string {
  return ja ? labels[label] ?? label : label;
}

const instructions: Record<string, string> = {
  "print-stand": "スタンドを横向きにプリントし、台座と USB-C 用の開口部に残った糸引きを取り除きます。",
  "seat-orb": "ケースを閉じたまま Orb を台座に載せ、側面のボタンが両方とも押せることを確認します。",
  "connect-cable": "データ通信に対応した USB-C ケーブルをスタンドの穴に通し、無理な力をかけずに接続します。",
  "attach-antenna": "組み付け前の基板を、XIAO を上にして乾いた非金属の台に置きます。ケーブルは何も挿しません。アンテナのプラグを XIAO の小さな丸い端子に真上から押し込みます。",
  "flash-xiao": "データケーブルを、大きい方の USB-C 端子ではなく小さい XIAO に挿します。BOOT に手が届くうちに書き込みとペアリングを済ませ、質問を1つ試します。終わったら基板からケーブルを抜きます。",
  "build-case": "底板のフォーム2個の上にスピーカーを置き、線を天板の穴に通します。4枚の壁を溝に立て、60 mm のスタッド4本と M3 ねじ8本で上下の板をつなぎます。外側のパネル4枚を両面テープで壁に貼ります。",
  "fit-small-plate": "ケースの下に脚を4つ付けます。小プレートの下から M2 ねじで 10 mm のスタッド4本を固定します。スピーカーの線を穴から引き出し、フォーム2個の上に小プレートを載せます。",
  "connect-speaker": "ケーブルを抜いた基板を、マイクが上、XIAO が下になる向きで小プレートの上に持ちます。向きの決まったプラグを裏側の SPK 端子に挿します。アンテナは小プレートの上に置きます。",
  "fix-board": "マイクを上にして、基板を4本のスタッドに載せます。基板の2つの穴に M2 × 6 ねじを通し、軽く締めます。",
  "connect-power": "ケーブルを XIAO に戻し、たるみを残します。BOOT は基板の裏側になります。XIAO の USB-C 側から、細いプラスチックか木の棒で押します。金属は使いません。",
};

export function assemblyInstruction(step: { id: string; instruction: string }, ja: boolean): string {
  return ja ? instructions[step.id] ?? step.instruction : step.instruction;
}

type IntroKey = "build" | "assembled" | "evidence";

/** What each build's panel says before a step or part is chosen. English evidence text lives in the package. */
const intros: Record<string, Partial<Record<IntroKey, { en: string; ja: string }>>> = {
  "muse-desk-orb": {
    build: {
      en: "Three steps take you from a printed stand to a powered Orb. The purchased Orb is seated whole; it is never opened.",
      ja: "スタンドの製作から給電までを3つの手順で確認します。Orb はケースを開けず、完成品のまま台座に載せます。",
    },
    assembled: {
      en: "one sealed device you buy and keep closed, and the parts you make and connect. Tap one to see where its geometry comes from.",
      ja: "部品を選ぶと、購入した完成品か、自分で製作・接続する部品かを確認でき、形状の出典も参照できます。",
    },
    evidence: { en: "", ja: "スタンドのはめ合い、ケーブルの余裕、Muse の応答は実機で未確認です。" },
  },
  "muse-respeaker-voice-node": {
    build: {
      en: "Flash and test the loose board first, while its buttons are easy to reach. Then build the speaker case and put the board on top, as in Seeed's drawing.",
      ja: "まずボタンに手が届くうちに、組み付け前の基板で書き込みと動作確認を済ませます。次に Seeed の図面の順番でスピーカーケースを組み、最後に基板を載せます。",
    },
    assembled: {
      en: "a ready-soldered board, the speaker and the acrylic kit around it. Tap one to see where its geometry comes from.",
      ja: "はんだ付け済みの基板、スピーカー、アクリルケースなどです。部品を選ぶと形状の出典を確認できます。",
    },
    evidence: {
      en: "",
      ja: "Hackshop ではまだ実機を製作していません。手順は Seeed の図面に基づきますが、はめ合い、アンテナの位置、Muse の音声再生は実機で未確認です。",
    },
  },
};

export function assemblyIntro(packageId: string, key: IntroKey, ja: boolean): string {
  return intros[packageId]?.[key]?.[ja ? "ja" : "en"] ?? "";
}
