/**
 * Japanese text for the full setups in community-builds.json, by build id.
 * Each list lines up with the English one: hardware, software roles, pairing results,
 * steps, problems and what each example shows. test/community-setups.test.ts checks it.
 */
export type SetupJa = {
  title: string; summary: string; result: string; cost_note: string;
  hardware: string[]; software: string[]; pairings: string[]; steps: string[]; problems: string[]; examples: string[]; safety_notes: string[];
};

export const SETUPS_JA: Readonly<Record<string, SetupJa>> = {
  "esp-claw-chat-programmed-board": {
    "title": "ESP-Claw：チャットで動きを作れるESP32ボード",
    "summary": "Espressifのオープンソースのエージェント用ファームウェアです。ブラウザから書き込み、AIのAPIキーを入れると、Web画面やTelegramで頼むだけでLED、センサー、簡単なゲームを動かせます。",
    "result": "ブラウザやTelegramから話しかけられるボードができます。短いスクリプトをボード自身が書いて動かすので、「GPIO 48のライトを点滅させて」と頼むだけで済みます。",
    "hardware": [
      "フラッシュメモリとPSRAMをそれぞれ8 MB以上搭載したESP32-S3、P4、C5、S31のいずれかのボード",
      "データ通信対応のUSBケーブル"
    ],
    "software": [
      "ボードで動くエージェントのファームウェア",
      "ChromeかEdgeからファームウェアと初期設定を書き込みます",
      "OpenAI、Anthropic、DeepSeek、Alibaba Cloud Bailian、または自分のサーバー。APIキーが必要です"
    ],
    "pairings": [
      "プロジェクトが勧める低価格の構成です。2インチのST7789画面、USBカメラ、LEDリング、サーボは後から足せます。",
      "画面もケースも付いているので、すぐに書き込めます。",
      "ライトの操作、天気の表示、指示文から作ったFlappy Bird風ゲーム、動きを検知した撮影ができます。",
      "有料のクラウドではなく、自宅のパソコンで動くAIモデルを使います。"
    ],
    "steps": [
      "データ通信用のUSBケーブルでボードをパソコンにつなぎます。DevKitC-1のようにUSB端子が2つある場合は、UARTと書かれた方を使います。",
      "ChromeかEdgeで esp-claw.com/en/flash を開き、Connect を押してポートを選び、ボードのメーカーと機種を選びます。",
      "Wi-Fiの名前とパスワードを入れます。ESP32-C5以外は2.4 GHzのWi-Fiが必要です。",
      "AIの提供元を選び、APIキーを貼り付けます。TelegramとWeb検索（Tavily、Bocha、Brave）は任意で、後からでも追加できます。",
      "Flash を押して待ちます。ボードが再起動し、Wi-Fiにつながります。",
      "同じネットワークで http://esp-claw.local/ を開き、「GPIO 48のライトを点滅させて」のように頼みます。開けないときはボードのIPアドレスを使います。"
    ],
    "problems": [
      "返事がないときは、AIの提供元に接続できていないか、キー、アドレス、モデル名が間違っていることが多いです。",
      "同じことを繰り返すときは、/session new を送って会話を消すか、より高性能なモデルに変えます。",
      "DevKitC-1で、書き込み直後に再起動を繰り返したという報告があります。開発者は、ボード内の保存領域が壊れたためと説明しています。"
    ],
    "examples": [
      "ESP32-S3開発ボードでの設定を最初から最後まで見せています。書き込み、Wi-Fi、APIキー、Telegramのボット、最初の指示まで分かります。",
      "画面とカメラを内蔵したボードでの設定例です。ゲームと、動きを検知した撮影も試しています。",
      "小型のM5Stack StickS3での設定例です。",
      "ESP32-P4ボードに移植し、ClaudeからMCPで操作しています。"
    ],
    "cost_note": "Hackshopが12月24日に確認した価格：ESP32-S3-DevKitC-1 が20ドル、M5StickS3 が21.50ドル、CoreS3 が59.90ドル。AIの利用料は別にかかります。",
    "safety_notes": [
      "ボードのWeb画面にはパスワードがありません。家庭内のネットワークだけで使い、インターネットに公開しないでください。ボード自身のアクセスポイントにはパスワードを付けるか、設定後に無効にしてください。",
      "AIのAPIキーやチャットのトークンはボードに保存されます。書き出した設定ファイルを人に渡さないでください。"
    ]
  },
  "xiaozhi-esp32-voice-assistant": {
    "title": "XiaoZhi（シャオジー）：ESP32で作る話せるAIアシスタント",
    "summary": "マイクとスピーカーを付けたESP32を音声アシスタントに変えるファームウェアです。公式のサービスを使うことも、自分のパソコンにつないでClaude Codeと話すこともできます。",
    "result": "話しかけると声で答え、画面に顔や文字を出す小さな機器ができます。パソコンでハブサーバーを動かすと、呼ぶ名前によってClaude Code、Claude、OpenAI、Gemini、DeepSeekなどを使い分けられます。",
    "hardware": [
      "ESP32-S3-DevKitC-1 N16R8、またはCoreS3やStackChanなどの完成品",
      "INMP441 マイクモジュール",
      "MAX98357A アンプと8 Ω・3 Wのスピーカー",
      "SSD1306 有機ELディスプレイ（128×32または128×64）"
    ],
    "software": [
      "ボード側で動き、音声の入力、返事の再生、画面表示を受け持ちます",
      "公式サービス。ボードに合うファームウェアを作り、声やモデルを設定します",
      "自分のパソコンで動かす有志のサーバー（任意）。Claude Codeに対応しています"
    ],
    "pairings": [
      "公式の手順があるブレッドボード構成です。128x64の画面には bread-compact-wifi-128x64 版を使います。",
      "表情が動く卓上の相棒を、組み立てから動作まで見せています。",
      "公式サービスの代わりに、自分のエージェントと話すStackChanです。",
      "「嗨 Claude」と呼ぶと、パソコンのClaude Codeに作業を頼めます。途中経過と結果を読み上げます。"
    ],
    "steps": [
      "電源をつながずに、マイク、アンプ、スピーカー、OLEDを手順書のとおりに配線します。完成品のボードでは不要です。",
      "パソコンのChromeかEdgeでConsoleにログインし、オンラインビルダーでボードと画面の種類を正確に選び、USBケーブルで書き込みます。",
      "ボードを再起動します。スマホで「Xiaozhi」から始まるアクセスポイントにつなぎ、2.4 GHzのWi-Fiを選びます。画面が開かないときは http://192.168.4.1 を開きます。",
      "画面や音声で伝えられるコードを、Consoleのアカウントに入力します。",
      "BOOTボタンを押して最初の会話を試し、次にウェイクワードを試します。",
      "Claude Codeを使う場合（任意）：パソコンでハブサーバーのインストール用スクリプトを実行し、http://127.0.0.1:16688/admin を開いて、すぐにパスワードを設定します。",
      "続いて機器のWi-Fi設定をもう一度開き、詳細設定のOTAアドレスに http://<パソコンのアドレス>:16688/xiaozhi/ota/ を入れます。"
    ],
    "problems": [
      "OLEDが暗い、または半分しか出ないときは、画面サイズの違うファームウェアであることが多いです。SH1106の画面では代用できません。",
      "話している途中で再起動するときは、まずUSBの電源とケーブルを確認し、音量を下げます。",
      "中国以外の電話番号では、Googleでのログインに案内されます。書き込み直しても、以前のアカウントとの紐付けは消えません。"
    ],
    "examples": [
      "ESP32-S3、マイク、アンプ、OLEDで作る全工程です。画面の顔が動きます。",
      "従来型のESP32 DevKit V1で、コードを書かずに作る例です。",
      "自前の音声サーバーとエージェントにつないだStackChanです。動画はXで再生されます。",
      "ESP32-S3搭載の電子ペーパーで、子どもの漢字の書き取りを読み上げます。投稿は中国語です。"
    ],
    "cost_note": "ブレッドボード用部品の合計額は未確認です。12月24日に確認した完成品のStackChanは99ドルでした。",
    "safety_notes": [
      "公式サービスでは、話した内容がXiaoZhiのサーバーに送られます。避けたい場合は自分のサーバーを使ってください。",
      "ハブサーバーの音声用ポートには認証がありません。信頼できる家庭内ネットワークだけで使い、インターネットに公開しないでください。",
      "ハブでClaude Codeにファイルの書き込みやコマンドの実行を許可すると、機器に話しかけられる人なら誰でも同じことができます。"
    ]
  },
  "omi-open-source-ai-pendant": {
    "title": "Omi：会話を記録してまとめる、オープンソースのAIペンダント",
    "summary": "身につけるマイクとスマホアプリの組み合わせです。会話を文字にし、要約、タスク、記憶を作ります。Claudeなどのエージェントから読むこともできます。アプリ、ファームウェア、ハードウェアの設計が公開されています。",
    "result": "会話を後から検索でき、それぞれに要約とやることリストが付きます。Claude、Codex、Cursorから調べることもできます。",
    "hardware": [
      "Omiペンダント（一般向けモデル）。スマホやMacだけでも利用できます",
      "iPhoneまたはAndroidスマートフォン"
    ],
    "software": [
      "ペンダントと接続します。スマホだけでも録音できます",
      "Claude、Codex、Cursor、ChatGPTから記憶や会話を読めるようにします",
      "文字起こしを、スマホ本体、自分のサーバー、自分の契約サービスで行います"
    ],
    "pairings": [
      "手を使わずに録音し、アプリで文字起こしと要約を見られます。",
      "機器を買わずに同じ機能を試せます。最初のお試しに向いています。",
      "他社の録音機器も、対応機器として案内されています。",
      "「先週何を約束したか」をエージェントに聞けます。最初は読み取りだけが許可されています。"
    ],
    "steps": [
      "スマホにOmiアプリを入れ、アカウントを作って、求められた権限を確認します。",
      "録音する前に、音声の共有設定を確認します。「設定」→「Developer Settings」→「Transcription」で自分の文字起こしサービスを選ぶ場合は、「Send raw audio to Omi」をオフにします。文字起こしの結果と、スマホから離れている間にペンダントに保存された録音はOmiに送られます。",
      "ペンダントを充電し、振動するまでボタンを押します。赤いランプは接続待ちの合図です。アプリ内で検索すると、接続後に青に変わります。",
      "「設定」→「デバイス設定」→「Product Update」で更新します。電池が30%以上必要で、録音の同期を先に済ませます。",
      "30〜60秒ほど話して止め、要約付きの会話が表示されるか確かめます。",
      "エージェントとつなぐには、設定の「Connect an Agent」を開き、「MCP with sign-in」の文をClaude Code、Codex、Cursorに貼り付け、ブラウザで許可します。"
    ],
    "problems": [
      "出荷時のファームウェアが3.0.21の一部の製品は、アプリから更新できません。繰り返さず、サポートに連絡するよう案内されています。",
      "スマホから離れている間にペンダントに保存された録音は、自分の文字起こしを設定していても、Omi側で処理されます。",
      "サーバーのコードは公開されていますが、日常用に自分で運用する方法は案内もサポートもされていません。"
    ],
    "examples": [
      "開封から接続までと、ペンダント自体にどこまで価値があるかを厳しめに見たレビューです。",
      "数週間使った様子です。Omiが提供した動画であることが明記されています。"
    ],
    "cost_note": "アプリだけなら無料で始められます。ペンダントは2026年12月30日時点で109ドル（12月31日までのセール価格）でした。使用量が多いと有料プランが必要です。",
    "safety_notes": [
      "周囲の人の声も録音します。全員の同意が必要な地域も多いので、必ず先に確認してください。",
      "すべてを手元だけで動かすことはできません。自分のAPIキーや文字起こしを使っても、要約や記憶はOmiのサーバーで作られます。"
    ]
  },
  "agent-buddy-coding-agent-display": {
    "title": "Agent Buddy：コーディングエージェントの様子を教えてくれる卓上キャラクター",
    "summary": "Waveshareの小さな丸型タッチ画面に、Claude Code、Codex、GitHub Copilotなどの状態に合わせて、作業中、確認待ち、完了を表すキャラクターが出ます。設定はパソコンのアプリで行います。",
    "result": "どのエージェントが作業中か、許可を待っているか、終わったかがひと目で分かります。自分のパソコンだけで動き、アカウントは不要です。",
    "hardware": [
      "Waveshare ESP32-S3-Touch-AMOLED-1.75-B または 1.75-C（Touch-AMOLED-2.06とTouch-LCD-1.54にも対応）",
      "データ通信対応のUSBケーブル"
    ],
    "software": [
      "ファームウェアの書き込みとエージェントの接続を行い、裏で動き続けます",
      "Waveshareのボードにキャラクターを表示します"
    ],
    "pairings": [
      "標準の対応ボードです。1.75インチの丸型タッチ画面です。",
      "こちらも対応しています。1.54インチはタッチ対応モデルに限ります。",
      "同じキャラクターがパソコン画面の小さなウィンドウに出ます。",
      "公式には対応していないボードで、Wi-Fi経由で動かしています。"
    ],
    "steps": [
      "最新リリースから自分のOS用のアプリをダウンロードし、開いて Get Started を選びます。",
      "使っているエージェントを選び、それぞれに必要なフックの追加を許可します。",
      "キャラクターを選び、Desktop only、Device only、Both のどれかを選びます。",
      "新しいボードはUSBデータケーブルでつなぎ、Detect Device を選んで機種を確認します。アプリがファームウェアを書き込みます。",
      "Finish を選びます。すでに開いていたエージェントは再起動し、新しく動かしてキャラクターの反応を見ます。",
      "パソコンから離して使うには、Device タブで2.4 GHzのWi-Fiを登録し、USB充電器で給電します。"
    ],
    "problems": [
      "「No device is connected」と出るときは、充電専用ケーブルか、別のソフトがポートを使っていることが多いです。",
      "反応しないエージェントがあるときは、Agents タブでフックが入っていて有効か確認し、古ければ入れ直します。",
      "CodexとClaude Codeでは、フックを動かす前に一度「信頼する」操作が必要です。"
    ],
    "examples": [
      "ローカルのHermesとGitHub Copilotの状態を表示している短い動画が2本あります。Xで再生されます。",
      "セッション名を表示し、タップで該当のターミナルを開く改造版の写真です。",
      "1.8インチのボードをWi-Fiで動かしている短い動画です。"
    ],
    "cost_note": "デスクトップアプリは無料で、ボードがなくても使えます。1.75インチの画面を使う場合は、B版またはC版のうち、使う機種の価格を確認してください。",
    "safety_notes": [
      "書き込むと、ボードに最初から入っていたソフトは置き換わります。残したい場合は先にバックアップしてください。",
      "設定の途中で、コーディングエージェントの設定にフックが追加されます。内容を確認してから許可してください。"
    ]
  },
  "tiny-engineer-desk-robot": {
    "title": "Tiny Engineer：コーディングエージェントの動きを演じる3Dプリントの卓上ロボット",
    "summary": "小さな机に座ったロボットです。Claude Code、Codex、Cursorがコードを書くと一緒にタイプし、確認待ちになると顔を上げ、終わるとベルを鳴らします。",
    "result": "約13×15×12cmのロボットです。画面を見なくても、エージェントが何をしているか分かります。",
    "hardware": [
      "Elecrowで組み立て済みのTiny Engineerメイン基板",
      "Waveshare ESP32-C3-Zero（C3-Zero-Mはピンをはんだ付け済み）",
      "同じ型番のTower Pro SG90サーボモーター5個",
      "Waveshare 0.91インチ有機ELディスプレイ（128×32）",
      "Adafruit 小型楕円スピーカー（8 Ω・1 W）",
      "3Dプリントした本体、M2ねじ、5 V・2 Aの電源、データ通信対応のUSB-Cケーブル"
    ],
    "software": [
      "ロボットを動かし、設定ページを表示します",
      "Claude Code、Cursor、Codex、Antigravityとロボットをつなぎます"
    ],
    "pairings": [
      "標準の構成です。顔の画面とスピーカーが付きます。",
      "ひと回り小さくなります。サーボに合わせた印刷部品が必要です。",
      "エージェントの動きに反応します。他のツールからもWebアドレスを呼ぶだけでポーズを送れます。"
    ],
    "steps": [
      "購入ページから組み立て済みの基板と部品を買い、サーボに合うパーツを3Dプリントします。",
      "ESP32モジュールをUSBの印に合わせて基板に差し込みます。ケーブルはモジュールではなく、基板のUSB-Cにつなぎます。",
      "ChromeかEdgeで書き込みページを開き、Connect & install を押します。",
      "本体を閉じる前に、Wi-Fi「TinyEngineer-XXXX」につなぎ、http://192.168.4.1/config の Assembly support で、すべてのサーボを90度にします。",
      "ロボットを組み立てたら、スマホで同じページを開き、サーボ、画面、ライトの色、スピーカー、2.4 GHzのWi-Fiを順に設定します。",
      "電源を入れ直し、http://tiny-engineer.local/ を開いてポーズを試します。",
      "開発しているプロジェクトのフォルダーで npx -y tiny-engineer setup を実行します。Codexでは、追加されたフックの内容を確認してから、信頼するかどうかを決めます。"
    ],
    "problems": [
      "ESP32モジュール単体でも書き込めますが、基板に差し込むまでは赤く点滅して止まります。",
      "通常のESP32-C3-Zeroは、ピンを2列はんだ付けする必要があります。避けたい場合はC3-Zero-Mを買います。",
      "反応しないときは npx -y tiny-engineer doctor を実行します。初回は時間がかかるため、フックの待ち時間は30秒以上にします。"
    ],
    "examples": [
      "完成したロボットが、エージェントに合わせてタイプし、待ち、ベルを鳴らす様子です。",
      "Claude Code用に作った1台の写真です。投稿はチェコ語です。",
      "作者が仕組みと各ポーズを紹介しています。"
    ],
    "cost_note": "部品代は約100ドルというのがプロジェクト側の目安です。基板はElecrowが少量ずつ作っているため、在庫切れのことがあります。",
    "safety_notes": [
      "5Vで2A以上の電源を使ってください。弱い充電器では、モーターに負荷がかかったときに再起動します。",
      "スピーカーは専用の2つの端子にだけつなぎます。電源を入れる前に、サーボの向きとESP32の向きを確認してください。"
    ]
  },
  "openai-live-esp32-voice": {
    "title": "OpenAI Live on ESP32：小さなタッチ画面でリアルタイム音声会話",
    "summary": "OpenAIが公開した、ESP32ボードからLive音声モデルと会話するためのサンプルです。画面に字幕が出ます。実験的なもので、自分でビルドする必要があります。",
    "result": "Startを押して話すと、すぐに声で答えます。双方の発言が字幕で出て、Web検索もできます。カメラ付きのボードなら、写っているものについて聞けます。",
    "hardware": [
      "Waveshare ESP32-S3-Touch-AMOLED-1.8 V2、または上記の対応ボード",
      "データ通信対応のUSBケーブル"
    ],
    "software": [
      "サンプルアプリと、その土台のライブラリ",
      "ビルドと書き込みに使うEspressifの開発ツール",
      "音声モデルの利用に必要です"
    ],
    "pairings": [
      "字幕付きの音声会話が、ボードの他のアプリと並んで使えます。対応するのはV2だけです。",
      "丸型画面の版です。ケースなしのボードには小さなスピーカーをつなぐ必要があります。",
      "マイクとスピーカーを内蔵し、音声とカメラが使えます。",
      "話しかけると起き、カメラに写ったものの質問に答え、首を動かします。",
      "LILYGOが自社のキーボード型ボードで動かしています。"
    ],
    "steps": [
      "ボードがCO5300画面のWaveshare ESP32-S3-Touch-AMOLED-1.8 V2であることを確認します。MacかLinuxに、ESP32-S3対応のESP-IDF 5.5.6を入れます。",
      "APIキーとWi-Fi情報を、プロジェクトの外の ~/.config/openai-live-esp32 に api-key と wifi.json として保存します。",
      "プロジェクトのフォルダーで python tools/prepare_voice.py を実行し、--key-file と --wifi-file に2つのファイルを指定します。",
      "手順書のとおりに LIVE_VOICE_PRIVATE_DIR を設定し、idf.py でビルドします。",
      "python -m esptool --chip esp32s3 --port \"$ESPPORT\" read_flash 0 0x1000000 device-backup.bin でバックアップし、非公開で保管します。",
      "手順書の idf.py flash コマンドで書き込みます。起動するとLive Voiceが開くので、Startを押します。"
    ],
    "problems": [
      "初期型の1.8は画面が違います。この版を書き込まないでください。",
      "ビルドごとに自分のAPIキーが入るため、完成済みのファームウェアは配布されていません。",
      "OpenAIの正式なサポート対象ではなく、予告なく変わることがあります。"
    ],
    "examples": [
      "ボード側で動く部分と、無音の時間も含めた費用を解説しています。",
      "丸型画面のボードで動かしている短い動画です。機種名は書かれていません。",
      "ボードメーカーによる移植版です。"
    ],
    "cost_note": "12月24日の確認では、丸型のWaveshare 1.75が30〜40ドル、StackChanが99ドルでした。1.8 V2の価格は確認していません。あるレビューの試算では、音声は1分約5セントです。",
    "safety_notes": [
      "OpenAIのAPIキーとWi-Fiのパスワードがファームウェアに埋め込まれます。ビルドフォルダー、ファームウェア、ボードのバックアップを人に渡さないでください。",
      "書き込むと、出荷時のソフトは消えます。先に16MB全体をバックアップしてください。",
      "会話中はOpenAIの利用料がかかります。上限額を設定してください。"
    ]
  },
  "crowpanel-esphome-home-assistant-panel": {
    "title": "CrowPanelで作るHome Assistantの壁掛けパネル（音声対応）",
    "summary": "Elecrowの9〜10インチのタッチ画面をESPHomeで動かします。Home Assistantの照明、空調、音楽を操作でき、ウェイクワードにも応答します。タブレットもクラウドも不要です。",
    "result": "照明、天気、空調、音楽を操作できる壁のパネルになります。9インチ版は「Okay Nabu」に反応して声で答え、タイマーも使えます。",
    "hardware": [
      "Elecrow CrowPanel Advanced 9インチまたは10.1インチ（ESP32-P4）",
      "Home Assistantを実行するパソコンまたはサーバー",
      "データ通信対応のUSB-Cケーブル"
    ],
    "software": [
      "9インチ用の完成済みESPHome設定（音声対応）",
      "設定ファイルからファームウェアを作ります",
      "家の機器を管理します。これがないとパネルは動きません"
    ],
    "pairings": [
      "画面、タッチ、スピーカー、マイク、ウェイクワード、タイマーがすべて動きます。",
      "照明9個、ガレージのドア、動く猫の画面です。投稿で各設定が説明されています。",
      "人が近づくと点き、暗くなると減光し、手を振るとページが変わります。"
    ],
    "steps": [
      "CrowPanel Advanced 9インチの裏面でバージョンを確認します。この手順はV1.1とV1.2用です。V1.0は4つのピンの入れ替えが必要で、V2.0はチップが新しくなっています。",
      "パネルのネイティブUSB端子をつなぎ、esptool --chip esp32p4 chip-id を実行し、リビジョンがv3.0より前か確認します。",
      "crowpanel-ha をダウンロードし、Python 3.11以上で必要なものを入れ、secrets.example.yaml を secrets.yaml にコピーして自分の値を入れます。",
      "crowpanel-ha.yaml で、v3.0より前のチップなら engineering_sample を \"true\" にし、照明、空調、スピーカーの名前を自分のものに変えます。",
      "esphome compile crowpanel-ha.yaml を実行します。初回は10〜20分かかります。",
      "USBで書き込み、RESETを押し、Home AssistantのESPHome連携からパネルを追加します。"
    ],
    "problems": [
      "Elecrow公式のESPHomeサンプルはV1.0の配線のままで、V1.1のボードでは再起動を繰り返します。",
      "反応が遅いときは power_save_mode を none にします。116ミリ秒が5ミリ秒になったという測定があります。",
      "古いチップ用の設定は、書き込みに成功したように見えても、V2.0のボードでは起動しません。"
    ],
    "examples": [
      "10.1インチを自費で購入して使っている動画です。詳しい手順はフォーラムにあります。",
      "人感、明るさ、ジェスチャーのセンサーを付けた廊下のパネルです。画面はElecrowの提供です。",
      "共有カレンダー、リマインダー、在宅状況、音声メッセージを表示する家族用の画面です。",
      "10.1インチ版の設定、ピン配置、テスト、注意点をまとめた記事です。"
    ],
    "cost_note": "2026年12月30日時点で9インチは50.90ドルから、10.1インチは購入者によると86ドルでした。Home Assistant用のパソコンは別に必要です。",
    "safety_notes": [
      "パネルのESPHome Webサーバーは無効にしてください。家の状態が、同じネットワークの誰にでも見えていたという報告があります。",
      "マイクが付いています。設置場所を考え、できれば別のネットワークに分けてください。"
    ]
  },
  "t-deck-max-inkdeck-meck": {
    "title": "T-Deck Max：電子ペーパーの執筆端末、または圏外でも使えるメッセンジャー",
    "summary": "LILYGOのキーボード付き電子ペーパー端末で使える、2つの無料ファームウェアです。Inkdeckは執筆と読書に集中する端末に、Meckは無線メッシュのMeshCoreで連絡できる端末に変えます。",
    "result": "Inkdeckなら、執筆、電子書籍、予定表、Wi-Fiでのファイル共有ができます。Meckなら、携帯回線なしで無線メッシュのメッセージを送れ、SIMを入れれば通話とSMSも使えます。",
    "hardware": [
      "LILYGO T-Deck Max（ESP32-S3、3.1インチ電子ペーパー、キーボード、LoRa無線、4Gモデム）",
      "FAT32でフォーマットした32 GBのmicroSDカード",
      "SIMカード（通話、SMS、モバイル通信を使う場合のみ）"
    ],
    "software": [
      "Markdownの執筆、EPUBの読書、予定表、音声メモ、ファイル共有",
      "MeshCoreのメッセージ、通話とSMS、読書、オーディオブック、ゲーム"
    ],
    "pairings": [
      "文書はカードに保存され、同じWi-Fiのスマホやパソコンからも編集できます。",
      "スマホなしで、単体のメッセンジャーとして使えます。",
      "MeshCoreのスマホアプリともつながります。"
    ],
    "steps": [
      "Inkdeckを使う場合は、microSDカードのデータをバックアップしてから、FAT32（パーティションはMBR）で初期化し、本体に入れます。",
      "Inkdeckを書き込むには、本体をパソコンにつなぎ、ChromeかEdgeで max.mcore.one/inkdeck.html を開き、Inkdeckを選んで Install を押します。",
      "InkdeckでWi-Fiのタイルを開き、スマホやパソコンで http://inkdeck.local を開いて、本や予定のファイルを追加します。",
      "Meckを使う場合は、Inkdeckの手順を飛ばします。Releasesページから、meck_max で始まり -merged.bin で終わるファイルをダウンロードします。",
      "Meckを書き込むには、flasher.meshcore.io で Custom Firmware を選び、そのファイルを指定して Flash を押します。ファイル名は変えないでください。"
    ],
    "problems": [
      "ファイル名の末尾が -merged.bin でないと、書き込む位置がずれ、新しい端末は起動しません。",
      "microSDカードがないと、Meckはメッセージだけ使え、本やメモなどの機能はほとんど使えません。",
      "執筆の画面でエラーが出る原因は、カードがexFATになっていることが多いです。"
    ],
    "examples": [
      "販売元による本体の紹介です。この2つのファームウェアは出てきません。",
      "執筆、読書、ファイル画面の写真です。"
    ],
    "cost_note": "2026年12月30日時点で、LILYGOの価格は109.87ドルでした。microSDカードとSIMは別売りです。",
    "safety_notes": [
      "住んでいる地域に合う周波数の版を選び、送信前にアンテナを付け、電波のルールを守ってください。日本では技適の確認が必要です。",
      "Inkdeckは読めないカードを見つけると初期化を提案します。初期化するとカードの中身はすべて消えます。"
    ]
  },
  "kicad-happy-pcb-review": {
    "title": "kicad-happy：基板を発注する前に、AIエージェントに設計を見てもらう",
    "summary": "Claude CodeやCodexに追加するスキルです。KiCadのファイルを読み、電源、部品、配置を確認して問題点を挙げます。KiCad本体は不要です。",
    "result": "基板のレビュー文書ができます。部品から計算した電源電圧、シミュレーションで確認したフィルター、水晶や配置の問題、テスト項目が並びます。",
    "hardware": [
      "Python 3.10以降が動くパソコン",
      "KiCadのプロジェクト"
    ],
    "software": [
      "エージェントがKiCadファイルを読んで確認するためのスキル",
      "レビューを行うエージェント",
      "見つけたフィルターや増幅回路をシミュレーションします"
    ],
    "pairings": [
      "「発注する前に基板をレビューして」のように普通の言葉で頼めます。",
      "KiCadファイルを変更するたびに、レビューのコメントが付きます。"
    ],
    "steps": [
      "Claude Codeで /plugin marketplace add aklofas/kicad-happy を実行します。",
      "Claude Codeでは /plugin install kicad-happy@kicad-happy を実行します。Codexでは、GitHubの aklofas/kicad-happy を追加するようスキルのインストーラーに頼みます。",
      "KiCadプロジェクトのフォルダーを開き、「発注する前に基板をレビューして」と頼みます。",
      "回路シミュレーションも使う場合は ngspice を入れます。自動で検出されます。"
    ],
    "problems": [
      "Python 3.10以上が必要です。Appleの開発ツールに付属するPython 3.9では古すぎます。",
      "Claude Codeの /plugin update では新しい版を見逃すことがあります。更新方法はインストール手順書にあります。"
    ],
    "examples": [
      "CodexとClaude Codeでの確認の流れを紹介しています。",
      "回路図レビューとEMCの初期確認を紹介するイタリア語の動画です。",
      "部品184点のロボット制御基板を、最後までレビューした報告書です。"
    ],
    "cost_note": "無料です。費用は、使っているコーディングエージェントの利用料だけです。",
    "safety_notes": [
      "見落としや誤った指摘もあります。指摘はデータシートで確認し、発注前にKiCad自身のチェックも実行してください。",
      "商用電源、電池、医療用の基板では、これだけに頼らないでください。"
    ]
  },
  "kicad-mcp-server": {
    "title": "KiCAD MCP Server：AIエージェントに基板の設計と配線を任せる",
    "summary": "ClaudeやClineなどのエージェントをKiCadにつなぎます。回路図の作成、部品の配置、配線、製造用ファイルの書き出しまで行えます。",
    "result": "実際のKiCadプロジェクトの中で作業するエージェントです。基板の内容を伝えると、作図と配線を行い、結果をKiCadで開けます。",
    "hardware": [
      "KiCad 9以降とNode.js 18以降をインストールしたパソコン"
    ],
    "software": [
      "KiCadの操作を約260種類、エージェントに提供します",
      "基板設計ソフト本体",
      "作業を行うエージェント"
    ],
    "pairings": [
      "もっともよくテストされている環境です。",
      "スクリプト1つで、KiCadの検出、ビルド、設定まで行います。",
      "動きますが、Macへの対応は実験的とされています。",
      "短い説明文から、USB-C給電の2層の温度計基板が約38分でできました。"
    ],
    "steps": [
      "KiCad 9以上とNode.js 18以上を入れます。",
      "安定版をダウンロードします：git clone --branch stable https://github.com/mixelpixx/KiCAD-MCP-Server.git",
      "Windowsでは、そのフォルダーで .\\setup-windows.ps1 を実行し、次の2つの手順は省きます。",
      "MacとLinuxでは npm install を実行し、KiCad付属のPythonで requirements.txt を入れ、npm run build を実行します。",
      "setup-macos.sh か setup-linux.sh を --verify、続けて --apply で実行します。Claude Desktopとつながるので、再起動します。",
      "まずLEDと抵抗だけの基板など、小さなものを頼み、結果をKiCadで開いて確かめます。"
    ],
    "problems": [
      "Macで普通に pip3 install すると別のPythonに入ってしまい、サーバーが起動しません。",
      "機能の一覧が長く、エージェントの負担になります。KICAD_MCP_TOOLBOXES=core にすると37個から始められます。",
      "同じ作者が、非公開ソースの別製品Konnectも出しています。ここで紹介しているのはオープンソース版です。"
    ],
    "examples": [
      "1つの説明文から、2層の温度計基板の製造用ファイルまで作っています。",
      "3種類のKiCad用サーバーを4つの課題で比べた結果を話しています。",
      "指示を出してから3D表示までの画面録画です。",
      "数日かかる作業が数時間で済んだという日本の作者の投稿です。使ったサーバーの名前は書かれていません。"
    ],
    "cost_note": "無料です。エージェントの利用料は別にかかります。下の動画では、基板1枚で97回KiCadを操作しています。",
    "safety_notes": [
      "エージェントがKiCadのファイルを直接書き換えます。先にgitで管理するか、コピーを取ってください。",
      "見た目は完成していても、間違っていることがあります。発注前にKiCadのERCとDRCを実行し、人の目でも確認してください。"
    ]
  },
  "so-arm102-lerobot-arms": {
    "title": "SO-ARM102：手で動かして教える、2本組のロボットアーム",
    "summary": "小さい方のアームを動かすと、もう一方が同じ動きをします。Hugging FaceのLeRobotで記録し、ロボットに覚えさせられます。SO-101より丈夫にした、オープンソースの後継機です。",
    "result": "手で持つアームと、それをまねるアームの2本組です。グリッパーは85mmまで開きます。記録した動きは、LeRobotでの学習に使えます。",
    "hardware": [
      "大型アーム用のSTS3235、STS3250、STS3215サーボモーター各2個と12 Vの電源",
      "小型アーム用のSTS3215サーボモーター6個と5 Vの電源",
      "Waveshare Bus Servo Adapter 2台",
      "手首に取り付けるUSBカメラ",
      "PET-CF、PETG-CF、PLA+で3Dプリントした部品"
    ],
    "software": [
      "アームの操作、動きの記録、学習を行います",
      "このアームのモーター構成をLeRobotに追加します",
      "ブラウザからモーターの番号設定と調整を行います"
    ],
    "pairings": [
      "動きのコピー、記録、学習ができます。Python 3.12を使います。",
      "すでにSO-101を持っていれば、大きい方のアームだけ作れば使えます。",
      "物を受け渡すなど、両手を使う作業ができます。"
    ],
    "steps": [
      "まずテスト用の板を印刷してグリッパーの寸法を選び、付属の3MFファイルで残りを印刷します。キットを買うこともできます。",
      "モーターは組み込む前に、lab.robonine.com で1つずつ番号を設定します。",
      "説明書v0.11を見ながら2本を組み立てます。ネジを締める前に、2つ先の手順まで読んでおきます。",
      "Python 3.12の環境に lerobot[feetech,core_scripts] 0.7 と、lerobot_robot_so_arm102[feetech]==0.1.0a4 を入れます。",
      "電源を入れた2本をつなぎ、lerobot-find-port でそれぞれのポートを調べます。",
      "lerobot-calibrate を2本それぞれに実行します。種類の名前は so_arm102_follower と so101_leader です。",
      "lerobot-teleoperate を実行し、小さい方をゆっくり動かします。両方のグリッパーが一緒に開くか確認します。"
    ],
    "problems": [
      "古い説明書には以前のコントローラーが載っています。v0.11を使ってください。",
      "関節を閉じる前に、サーボのケーブルの長さが足りるか確認します。特に土台から肩までに注意します。",
      "標準のモーター設定では、伸ばしきったときに約50mm下がりました。調整後は約5mmになっています。"
    ],
    "examples": [
      "キットを組み立てた人の写真と動画です。丈夫だが組み立てには時間がかかったと話しています。販売元による紹介です。",
      "小さい方のアームの組み立てを順に見せる韓国語の動画です。",
      "2本のアームが動く21秒の映像です。"
    ],
    "cost_note": "部品だけで342ドル、印刷材料込みで388ドル、パック単位で買うと約430ドルという見積もりです。未組み立てキットは2026年12月30日時点で389ドルでした。",
    "safety_notes": [
      "小さい方のアームは5V、大きい方は12Vです。電源を取り違えるとモーターが壊れることがあります。",
      "2本とも机に固定し、小さな動きから始め、大きい方のアームに手や顔を近づけないでください。"
    ]
  }
};

// Keep model numbers and project names searchable. Only the descriptive
// labels need translation. Several projects use the same label more than once.
const LABELS_JA: Readonly<Record<string, string>> = {
  "ESP-Claw web flasher": "ESP-ClawのWeb書き込みツール",
  "An AI provider": "AIサービスの提供元",
  "ESP32-S3-DevKitC-1 (N8R8) on a breadboard": "ブレッドボードに載せたESP32-S3-DevKitC-1（N8R8）",
  "ESP-Claw web flasher build": "ESP-ClawのWeb書き込み用ファームウェア",
  "M5Stack CoreS3, StickS3 or Tab5": "M5Stack CoreS3、StickS3、Tab5のいずれか",
  "ESP-Claw web flasher build for that board": "各ボード用のESP-Clawファームウェア（Web書き込み用）",
  "ESP-Claw with OpenAI, Telegram and Tavily search": "ESP-ClawとOpenAI、Telegram、Tavily検索",
  "ESP-Claw with local models through Ollama or llama.cpp": "ESP-ClawとOllamaまたはllama.cppで動くローカルモデル",

  "XiaoZhi firmware": "XiaoZhiファームウェア",
  "ESP32-S3-DevKitC-1 N16R8, INMP441, MAX98357A and an SSD1306 OLED": "ESP32-S3-DevKitC-1 N16R8、INMP441、MAX98357A、SSD1306有機ELディスプレイ",
  "XiaoZhi firmware, board type bread-compact-wifi": "XiaoZhiファームウェア（ボードの種類はbread-compact-wifi）",
  "ESP32-S3 with an I2S microphone, amplifier and OLED": "ESP32-S3、I2Sマイク、アンプ、有機ELディスプレイ",
  "XiaoZhi firmware with a custom face": "顔の表示を変更したXiaoZhiファームウェア",
  "xiaozhi-esp32-server running in Docker on a Mac": "MacのDockerで動かすxiaozhi-esp32-server",
  "StackChan or another XiaoZhi board": "StackChanなどのXiaoZhi対応ボード",
  "xiaozhi-hub-server with Claude Code": "xiaozhi-hub-serverとClaude Code",

  "Omi phone app": "Omiのスマホアプリ",
  "Omi MCP server": "OmiのMCPサーバー",
  "Your own transcription (optional)": "自分で選んだ文字起こしサービス（任意）",
  "Omi pendant and a phone": "Omiペンダントとスマホ",
  "Omi app": "Omiアプリ",
  "A phone or Mac only": "スマホまたはMacのみ",
  "Limitless, Friend, Plaud or Bee pendants": "Limitless、Friend、Plaud、Beeのペンダント",
  "Any Omi setup": "Omiのどの構成でも利用可能",
  "Omi MCP server with Claude Code, Codex or Cursor": "OmiのMCPサーバーとClaude Code、Codex、Cursorのいずれか",

  "Agent Buddy desktop app": "Agent Buddyデスクトップアプリ",
  "Agent Buddy firmware": "Agent Buddyファームウェア",
  "Waveshare ESP32-S3-Touch-AMOLED-1.75-B or 1.75-C": "Waveshare ESP32-S3-Touch-AMOLED-1.75-B または 1.75-C",
  "Agent Buddy firmware and app": "Agent Buddyのファームウェアとアプリ",
  "Waveshare ESP32-S3-Touch-AMOLED-2.06 or ESP32-S3-Touch-LCD-1.54": "Waveshare ESP32-S3-Touch-AMOLED-2.06 または ESP32-S3-Touch-LCD-1.54",
  "Agent Buddy firmware for that board": "各ボード用のAgent Buddyファームウェア",
  "Mac, Windows or Linux computer, no board": "Mac、Windows、Linuxのパソコンのみ（ボード不要）",
  "Desktop Agent Buddy": "デスクトップ版Agent Buddy",
  "A fork of Agent Buddy": "Agent Buddyの派生版",

  "Tiny Engineer firmware": "Tiny Engineerファームウェア",
  "tiny-engineer command": "tiny-engineerコマンド",
  "Main board, ESP32-C3-Zero and 5 SG90 servos": "メイン基板、ESP32-C3-Zero、SG90サーボモーター5個",
  "The same parts with 5 FS0307 or ES9051 servos": "同じ部品でサーボモーターをFS0307またはES9051の5個に変更",
  "A finished robot on 2.4 GHz Wi-Fi or USB": "2.4 GHzのWi-FiまたはUSBに接続した完成品",
  "Claude Code, Cursor, Codex or Antigravity hooks": "Claude Code、Cursor、Codex、Antigravityのいずれかのフック",

  "OpenAI API key": "OpenAIのAPIキー",
  "Live Voice inside Waveshare’s launcher": "Waveshareのランチャー内で動くLive Voice",
  "Waveshare ESP32-S3-Touch-AMOLED-1.75 (round)": "Waveshare ESP32-S3-Touch-AMOLED-1.75（丸型）",
  "The waveshare_round example": "waveshare_roundのサンプル",
  "The m5stack example": "m5stackのサンプル",
  "The stackchan example": "stackchanのサンプル",
  "LILYGO T-Keyboard, voice version": "LILYGO T-Keyboardの音声対応版",
  "LILYGO’s adaptation": "LILYGOによる移植版",

  "CrowPanel Advanced 9-inch, board V1.1 or V1.2": "CrowPanel Advanced 9インチ（基板はV1.1またはV1.2）",
  "crowpanel-ha on ESPHome 2026.10": "ESPHome 2026.10で動くcrowpanel-ha",
  "CrowPanel Advanced 10.1-inch (DHE04310D), board V1.3": "CrowPanel Advanced 10.1インチ（DHE04310D、基板はV1.3）",
  "ESPHome 2026.11.2 with the owner’s own setup": "製作者独自の設定を使ったESPHome 2026.11.2",
  "CrowPanel 10.1-inch with sensors": "センサー付きCrowPanel 10.1インチ",
  "A Home Assistant dashboard, very little YAML": "わずかなYAMLで作れるHome Assistantのダッシュボード",

  "T-Deck Max and a FAT32 microSD card": "T-Deck MaxとFAT32のmicroSDカード",
  "Meck, standalone version": "Meckの単体動作版",
  "T-Deck Max and a phone": "T-Deck Maxとスマホ",
  "Meck, BLE or Wi-Fi version": "MeckのBLE版またはWi-Fi版",

  "Claude Code, Codex, Copilot CLI, Antigravity or opencode": "Claude Code、Codex、Copilot CLI、Antigravity、opencodeのいずれか",
  "ngspice (optional)": "ngspice（任意）",
  "Mac, Windows or Linux computer": "Mac、Windows、Linuxのパソコン",
  "Claude Code with the kicad-happy plugin": "kicad-happyプラグインを入れたClaude Code",
  "GitHub, no computer needed": "GitHub（パソコン不要）",
  "kicad-happy GitHub Action": "kicad-happyのGitHub Action",

  "KiCad 9 or 10": "KiCad 9または10",
  "Claude Desktop, Claude Code, Cline or opencode": "Claude Desktop、Claude Code、Cline、opencodeのいずれか",
  "Linux computer": "Linuxパソコン",
  "KiCad 9 or later, stable branch": "KiCad 9以降、安定版ブランチ",
  "Windows 10 or 11 computer": "Windows 10または11のパソコン",
  "KiCad’s bundled Python": "KiCadに付属のPython",
  "A computer with Claude Code": "Claude Codeを入れたパソコン",
  "KiCAD MCP Server and Freerouting": "KiCAD MCP ServerとFreerouting",

  "SO-ARM 102 plugin for LeRobot": "LeRobot用SO-ARM 102プラグイン",
  "SO-ARM102 small and large arm": "SO-ARM102の小型アームと大型アーム",
  "LeRobot 0.7 with the SO-ARM 102 plugin": "SO-ARM 102プラグインを入れたLeRobot 0.7",
  "An SO-101 small arm you already own, and an SO-ARM102 large arm": "手持ちのSO-101小型アームとSO-ARM102大型アーム",
  "The same plugin": "同じSO-ARM 102プラグイン",
  "Two pairs side by side": "2組を横に並べた構成",
  "The same plugin, two-arm mode": "同じプラグインの両腕モード",
};

export function setupLabel(name: string, locale: "ja" | "en"): string {
  return locale === "ja" ? LABELS_JA[name] ?? name : name;
}
