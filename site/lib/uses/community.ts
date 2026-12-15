import data from "./community.json";

// Community builds credited on the /uses pages. Every record in
// community.json is copied unchanged from the research file usecases.json
// (see its "source" note); test/uses-data.test.ts checks that. The short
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
};

export interface CommunityCredit extends CommunityRecord {
  what: Record<UsesLocale, string>;
  /** Code link worth showing: not a link back to Hackshop. */
  code: string | null;
}

export function communityCredit(id: number): CommunityCredit {
  const record = COMMUNITY_RECORDS.find((r) => r.id === id);
  const text = what[id];
  if (!record || !text) throw new Error(`Unknown community record ${id}`);
  const code = record.repo && record.repo !== record.url && !/hackshop\.dev/.test(record.repo) ? record.repo : null;
  return { ...record, what: text, code };
}
