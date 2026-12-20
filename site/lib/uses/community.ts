import data from "./community.json";

// Community builds credited on the /uses pages. Records below id 100 in
// community.json are copied unchanged from the research file usecases.json
// (see its "source" note); test/uses-data.test.ts checks that. Records 100 and
// up come from the 2026-12-19 research pass ("source_2026_12_19"). The short
// descriptions below are Hackshop's own words, not quotes from the posts.
// None of these builds are by Hackshop.

export type UsesLocale = "en" | "ja";

export interface CommunityRecord {
  id: number;
  url: string;
  author: string;
  date: string;
  device: string;
  ai: string;
  repo: string | null;
  lang: string;
  use_case: string;
}

export const COMMUNITY_SOURCE: string = data.source;
export const COMMUNITY_RECORDS: CommunityRecord[] = data.records;

const what: Record<number, Record<UsesLocale, string>> = {
  1: {
    en: "Hey Muse: Alexa taken off an Echo Show 5, with a local wake word and Muse answering instead.",
    ja: "Hey Muse：Echo Show 5からAlexaを外し、ローカルのウェイクワードでMuseが応答します。",
  },
  4: {
    en: "Muse running on a bare ESP32 with a spoken voice, plus a tutorial repository.",
    ja: "素のESP32でMuseを音声付きで動かした作例。手順をまとめたリポジトリも公開されています。",
  },
  6: {
    en: "A paper-like living-room note with the household's to-dos, calendar and weather, driven by Muse.",
    ja: "家族のToDo、予定、天気を、紙のように読めるリビングの電子ペーパーに。更新はMuseです。",
  },
  7: {
    en: "A Japanese post recommending the Switch Science StopWatch with Hackshop's Muse build.",
    ja: "スイッチサイエンスのStopWatchとHackshopのMuseビルドを紹介した投稿です。",
  },
  8: {
    en: "Near-instant voice calls with Muse on the StopWatch's round screen, using an Irodori TTS voice.",
    ja: "StopWatchの丸い画面で、Museとほぼ待ち時間なしの音声通話。声はIrodori TTSです。",
  },
  11: {
    en: "A homemade smartwatch that holds Muse conversations, with a trimmed Japanese font and published changes.",
    ja: "Museと会話できる自作スマートウォッチ。日本語フォントを軽くして、変更点も公開しています。",
  },
  12: {
    en: "Muse given a palm-size Stack-chan robot body that nods, tilts and looks up while you talk.",
    ja: "Museに手のひらサイズのスタックチャンの体を。話している間、うなずいたり首をかしげたりします。",
  },
  13: {
    en: "A fridge-door e-paper that rotates local events, football results and a word of the day.",
    ja: "冷蔵庫の扉の電子ペーパーに、地域のイベント、サッカーの結果、今日の単語を順番に表示します。",
  },
  15: {
    en: "A baby feeding and sleep log on a reTerminal E1001. Claude wrote the firmware.",
    ja: "授乳と睡眠の記録をreTerminal E1001に表示。ファームウェアはClaudeが書きました。",
  },
  16: {
    en: "Talk to the fridge: it searches the web and draws recipe cards on an e-ink screen.",
    ja: "冷蔵庫に話しかけると、Webを検索してレシピカードを電子ペーパーに描きます。",
  },
  17: {
    en: "Ask Claude, ChatGPT or Gemini over MCP to put the weather, a picture or a morning card on e-paper.",
    ja: "Claude、ChatGPT、GeminiにMCP経由で頼むと、天気や画像、朝のカードを電子ペーパーに表示します。",
  },
  19: {
    en: "A pocket charm: hold it, talk, and Gemini answers aloud and draws on the round screen.",
    ja: "ポケットサイズのお守り型。話しかけるとGeminiが声で答え、丸い画面に絵も描きます。",
  },
  20: {
    en: "A press-to-record life recorder whose transcripts become todos, reminders or agent jobs.",
    ja: "押して録音するライフレコーダー。文字起こしをToDo、リマインダー、エージェントの作業に振り分けます。",
  },
  24: {
    en: "A breadboard ESP32 body that lets Claude sense the room, make faces, beep and vibrate.",
    ja: "ブレッドボードのESP32でClaudeに体を。部屋の様子を感じ取り、表情、ビープ音、振動で反応します。",
  },
  28: {
    en: "The official StackChan running a self-hosted voice stack as a Hermes agent.",
    ja: "公式StackChanで、自前サーバーの音声処理をHermesエージェントとして動かす作例です。",
  },
  29: {
    en: "AI Stack-chan Ex: voice chat you can interrupt, with web search and function calling set up from a web page.",
    ja: "AI Stack-chan Ex：途中で割り込める音声会話。Web検索や関数呼び出しをWeb画面から設定できます。",
  },
  30: {
    en: "Two Stack-chans in a three-way chat. When you go quiet, they keep talking to each other.",
    ja: "2台のスタックチャンと3人で会話。こちらが黙ると、ロボット同士で話し続けます。",
  },
  33: {
    en: "Voice Stick: hold the StickS3 button and your speech is typed into the app in front on your Mac.",
    ja: "Voice Stick：StickS3のボタンを押して話すと、Macで開いているアプリに文字が入力されます。",
  },
  34: {
    en: "Hold a button and ask: a Hermes agent answers aloud while its face talks on the screen.",
    ja: "ボタンを押して質問すると、Hermesエージェントが声で答え、画面の顔も一緒に話します。",
  },
  36: {
    en: "A Bluetooth lamp that animates while Claude Code works and turns purple when it needs your input.",
    ja: "Claude Codeの作業中はアニメーションし、入力が必要になると紫に変わるBluetoothランプです。",
  },
  37: {
    en: "A post about Anthropic's open-source desk buddy: an M5StickC Plus that shows what Claude is doing and approves or denies prompts.",
    ja: "Anthropicが公開したデスクバディの紹介。M5StickC PlusにClaudeの状況を表示し、許可・拒否をボタンで操作します。",
  },
  100: {
    en: "Tearoff: a skill that gives Claude Code or Hermes a receipt printer for briefings, lists and job receipts.",
    ja: "Tearoff：Claude CodeやHermesにレシートプリンターを使わせるスキル。朝のまとめやリスト、作業の控えを印刷します。",
  },
  101: {
    en: "Shortorder: a Go service with HTTP and MCP endpoints that prints receipts on a USB thermal printer from a Raspberry Pi.",
    ja: "Shortorder：Raspberry PiにつないだUSBサーマルプリンターで印刷する、HTTPとMCPに対応したGo製のサービス。",
  },
  102: {
    en: "Inkless: a wireless ESP32 receipt printer built around a QR204 58 mm thermal module, with Claude writing the slips.",
    ja: "Inkless：ESP32とQR204（58mm）の感熱モジュールで作ったワイヤレスのレシートプリンター。印刷する内容はClaudeが書きます。",
  },
  103: {
    en: "Claude Code session state on a Ulanzi TC001 running AWTRIX 3, driven by Claude Code hooks.",
    ja: "AWTRIX 3を入れたUlanzi TC001に、Claude Codeのセッション状況をフック経由で表示します。",
  },
  104: {
    en: "Claude's five-hour and weekly plan limits on an AWTRIX NG pixel clock, through the status line and MQTT.",
    ja: "Claudeの5時間と週ごとの利用上限を、ステータスラインとMQTT経由でAWTRIX NGのピクセル時計に表示します。",
  },
  105: {
    en: "Claude Code usage shown on a Tidbyt running the self-hosted Tronbyt firmware.",
    ja: "自前で動かすTronbytのファームウェアを入れたTidbytに、Claude Codeの使用状況を表示します。",
  },
  106: {
    en: "A standalone flight radar for the Cheap Yellow Display, using the free adsb.lol feed.",
    ja: "無料のadsb.lolを使った、Cheap Yellow Display単体で動くフライトレーダー。",
  },
  107: {
    en: "Contrail: the flights passing overhead, listed on a Cheap Yellow Display.",
    ja: "Contrail：頭上を通過する便を、Cheap Yellow Displayに一覧表示します。",
  },
  108: {
    en: "An ADS-B radar on a Cheap Yellow Display that reads a local dump1090 receiver instead of an online feed.",
    ja: "オンラインのフィードではなく、手元のdump1090受信機のデータを表示するCheap Yellow DisplayのADS-Bレーダー。",
  },
  109: {
    en: "Classic games for the CYD: chess, checkers, Othello, Connect Four and more, against the computer or other CYDs.",
    ja: "CYD向けの定番ゲーム集。チェス、チェッカー、オセロ、四目並べなどを、コンピューターやほかのCYDと対戦できます。",
  },
  110: {
    en: "Touchscreen chess on a CYD with a minimax engine that runs on the board.",
    ja: "ボード上で動くミニマックスのエンジンと対戦する、CYDのタッチ画面チェス。",
  },
  111: {
    en: "An ESPHome component that reads the Indicator's CO2 and tVOC sensors from its RP2040.",
    ja: "IndicatorのRP2040からCO2とtVOCのセンサー値を読み取る、ESPHomeのコンポーネント。",
  },
  112: {
    en: "A JSON config that turns the SenseCAP Indicator into a Home Assistant panel with its sensors and switches.",
    ja: "JSONの設定で、SenseCAP Indicatorをセンサーとスイッチ付きのHome Assistant用パネルにします。",
  },
};

// Japanese for the descriptive parts of the copied "device" and "ai" fields,
// which the /ja credit cards show under each build. Kept here, not in
// community.json, because that file must stay a verbatim copy of the research
// records. Product and project names stay as written; a field with no entry
// is only names (e.g. "ESP32", "Muse") and is shown as-is in English.
const jaFields: Record<number, { device?: string; ai?: string }> = {
  1: { device: "Amazon Echo Show 5（第2世代）、LineageOS→TECHO5 Linux", ai: "Muse（Meta）" },
  4: { ai: "Muse＋OpenAIの音声" },
  6: { device: "Seeed reTerminal E1002（7.3インチのカラー電子ペーパー）" },
  7: { device: "M5Stack Stopwatch（ESP32-S3、1.75インチの丸型AMOLED）" },
  11: { device: "Waveshare ESP32-S3 AMOLED 2.06で作った自作スマートウォッチ（リポジトリ名から推定）" },
  12: { device: "M5Stack Core2で動くスタックチャン" },
  13: { device: "Zectrixの電子ペーパーディスプレイ" },
  15: { ai: "Claude Opus（ファームウェアを作成）" },
  16: { device: "冷蔵庫に貼ったNote4cの電子ペーパー", ai: "Gemini Live（ツール呼び出し）" },
  17: { device: "reTerminal StickyとreTerminal E1002", ai: "MCP経由のClaude（ChatGPT、Gemini、Grokにも対応）" },
  19: { device: "30ドルの丸型AMOLED端末" },
  20: { device: "ESP32-S3の自作レコーダー（1100mAh）", ai: "Piのエージェント" },
  24: {
    device: "ESP32のブレッドボード（OLEDの顔、圧電ブザー、マイク、振動モーター、加速度センサー）",
    ai: "Claude（ほかのリモートLLMでも可）",
  },
  28: { ai: "xiaozhi-esp32-server経由のHermes Agent（ローカル）" },
  29: { device: "スタックチャン（CoreS3。Core2／AtomS3Rでも可）" },
  30: { device: "スタックチャン2台" },
  33: { ai: "音声認識（Opus音声をBLEでmacOSアプリへ送信）" },
  34: { device: "ESP32（M5Stack StickS3など）" },
  36: { device: "MoonsideのBLE LEDランプ" },
  37: { device: "M5StickC Plus（Cardputerでも可）", ai: "Claude（Cowork／Claude Code）" },
  100: { device: "レシートプリンター", ai: "Claude CodeまたはHermes Agent（スキル）" },
  101: { device: "Raspberry PiにつないだUSBサーマルプリンター", ai: "MCPクライアント（Go製のHTTP・MCPサービス）" },
  102: { device: "ESP32とQR204（58mmの感熱プリンター）", ai: "プロジェクト独自のプロキシ経由のClaude" },
  103: { device: "AWTRIX 3を入れたUlanzi TC001", ai: "Claude Code（フック）" },
  104: { device: "AWTRIX NGを入れたUlanzi TC002", ai: "Claude Code（ステータスライン、MQTT）" },
  105: { device: "Tronbytを入れたTidbyt" },
  106: { device: "ESP32のCheap Yellow Display", ai: "なし（adsb.lolのデータ）" },
  107: { device: "ESP32のCheap Yellow Display", ai: "なし（フライトデータのフィード）" },
  108: { device: "手元のdump1090受信機とつないだCheap Yellow Display", ai: "なし（ローカルのADS-B）" },
  109: { device: "ESP32のCheap Yellow Display", ai: "ボード上で動くゲームエンジン" },
  110: { device: "ESP32のCheap Yellow Display", ai: "ボード上で動くミニマックスのエンジン" },
  111: { ai: "ESPHomeとHome Assistant" },
};

export interface CommunityCredit extends CommunityRecord {
  what: Record<UsesLocale, string>;
  /** Code link worth showing: not a link back to Hackshop. */
  code: string | null;
  /** Japanese for the device / ai fields when they hold more than names. */
  ja: { device?: string; ai?: string };
}

/** The device or AI line in the page's language, with the lang it is in. */
export function creditField(
  credit: CommunityCredit,
  field: "device" | "ai",
  locale: UsesLocale,
): { text: string; lang: UsesLocale } {
  const ja = locale === "ja" ? credit.ja[field] : undefined;
  return ja ? { text: ja, lang: "ja" } : { text: credit[field], lang: "en" };
}

export function communityCredit(id: number): CommunityCredit {
  const record = COMMUNITY_RECORDS.find((r) => r.id === id);
  const text = what[id];
  if (!record || !text) throw new Error(`Unknown community record ${id}`);
  const code = record.repo && record.repo !== record.url && !/hackshop\.dev/.test(record.repo) ? record.repo : null;
  return { ...record, what: text, code, ja: jaFields[id] ?? {} };
}
