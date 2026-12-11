// Display copy for the assembly packages. Preserve source text for unfamiliar labels.
const labels: Record<string, string> = {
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
  "Mount the pre-soldered board": "はんだ付け済みの基板を載せる", "Connect the enclosed speaker": "スピーカーを接続する",
  "Assemble the acrylic stack": "アクリル板を組み付ける", "Attach the Wi-Fi antenna": "Wi-Fi アンテナを取り付ける",
  "Connect the data cable": "データケーブルを接続する",
};

export function assemblyLabel(label: string, ja: boolean): string {
  return ja ? labels[label] ?? label : label;
}

const instructions: Record<string, string> = {
  "print-stand": "スタンドを横向きにプリントし、台座と USB-C 用の開口部に残った糸引きを取り除きます。",
  "seat-orb": "ケースを閉じたまま Orb を台座に載せ、側面のボタンが両方とも押せることを確認します。",
  "connect-cable": "データ通信に対応した USB-C ケーブルをスタンドの穴に通し、無理な力をかけずに接続します。",
  "seat-board": "XIAO は reSpeaker に取り付けたまま上のアクリル板に載せます。2つのマイク穴と両方の USB-C 端子をふさがない位置に合わせます。",
  "connect-speaker": "電源を外し、スピーカープラグの向きを合わせて基板に接続します。リード線はマイク穴を避けて通します。",
  "close-enclosure": "スピーカーを上下のアクリル板で挟みます。ねじをすべて手で軽く掛け、位置をそろえてから固定します。",
  "attach-antenna": "アンテナ線を XIAO の U.FL 端子に真上から取り付けます。線に余裕を持たせ、アンテナ面を金属で覆わない位置に配置します。",
  "connect-xiao-usb": "Muse の書き込みに使うデータ対応 USB-C ケーブルは、小さい方の XIAO 基板に接続します。",
};

export function assemblyInstruction(step: { id: string; instruction: string }, ja: boolean): string {
  return ja ? instructions[step.id] ?? step.instruction : step.instruction;
}
