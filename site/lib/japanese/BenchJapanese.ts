import type { BenchProject } from "../bench-projects";

// Keep identifiers, seller URLs, prices, downloads, and model geometry shared
// with the primary guide. Each translated instruction preserves its source.
const copy = {
  counter: {
    title: "M5Stack StopWatch で作る卓上カウンター",
    summary: "C152 のボタン A で数を 1 増やし、B で押し過ぎた分を戻すスケッチです。4 桁のカウントを表示し、再起動するとゼロに戻ります。",
    geometry: "筐体とボタンには M5Stack 公式の C152 CAD を使用しています。ケーブルと画面表示は説明用です。書き込み後はケーブルを外して使えます。",
    downloadLabel: "Arduino スケッチをダウンロード",
    acceptance: "表示が 0 → 1 → 2 → 1 と変わることを確認します。充電した本体から USB ケーブルを抜いても数え続けられること、再起動するとゼロに戻ることを確かめます。",
    parts: [
      ["M5Stack StopWatch C152", "ボタン、ディスプレイ、充電式バッテリーは本体に内蔵されています。"],
      ["USB-C データケーブルとパソコン", "Arduino IDE を用意します。充電専用ケーブルではスケッチを書き込めません。"],
    ],
    steps: [
      ["型番とボタンを確認する", "本体のラベルが C152 であることを確認し、公式の図で入力用ボタン A・B の位置を見ます。現在のアプリの操作も試してください。赤い電源ボタンは別の用途です。", "C152 のハードウェア図"],
      ["Arduino IDE と復旧方法を確認する", "現在のスケッチまたはイメージを保存し、M5Stack の純正状態への復旧手順を読みます。Arduino IDE に M5Stack ボードパッケージ 3.3.7 以降を入れ、M5StopWatch を選択します。M5Unified 0.2.15 以降と M5GFX 0.2.21 以降を用意してください。", "メーカーの復旧手順"],
      ["スケッチを検証する", "BenchCounter.ino をダウンロードして Arduino IDE で開きます。同名のスケッチフォルダーの作成を求められたら許可し、ボードを接続する前に「検証」でコンパイルできることを確認します。", "BenchCounter.ino"],
      ["確認した端末に書き込む", "書き込みによって現在のアプリが置き換わります。準備ができたら C152 公式のダウンロードモード手順に従い、データケーブルを接続し、この端末のポートを選んで書き込みます。再起動後に TALLY が表示されるか確認してください。", "メーカーの書き込み手順"],
      ["A・B の入力を確かめる", "ゼロから A を 2 回、B を 1 回押します。A を長押ししても加算は 1 回で、ゼロのときに B を押すとゼロのままです。別の作業を数えるときは再起動でリセットします。", "スケッチで使うボタン入力"],
    ],
  },
  signal: {
    title: "GeekMagic SmallTV Ultra で作る集中サイン",
    summary: "純正の画像表示機能に FOCUS のループ GIF を読み込み、作業中の卓上サインにします。同じ設定画面から時計表示に戻せます。",
    geometry: "販売元が示す 45 × 35 × 40 mm の筐体と画面、背面の USB-C ケーブルを近似した外観モデルです。机に置いたときの周囲の余裕を確認できます。",
    downloadLabel: "240 × 240 の GIF をダウンロード",
    acceptance: "FOCUS の文字全体が収まり、2 秒周期でアニメーションを繰り返し、元の時計表示に戻せることを確認します。",
    parts: [
      ["GeekMagic SmallTV Ultra", "販売元のセットには 1.54 インチ画面、筐体、USB–USB-C ケーブルが含まれます。"],
      ["5 V USB 電源と設定用ブラウザー", "定格 5 V・1 A 以上の電源を使用します。自分の 2.4 GHz ネットワークに接続したスマートフォンまたはパソコンから設定します。"],
    ],
    steps: [
      ["Ultra の型番と電源を確認する", "製品ラベルが SmallTV Ultra であることを確認し、付属の USB-C ケーブルを定格 5 V・1 A 以上の電源に接続します。設定を変える前に通常の起動画面を確認します。", "メーカー仕様"],
      ["自分の端末の設定画面を開く", "設定済みの端末は、起動時に表示されるローカルアドレスを同じネットワーク上のブラウザーで開きます。新品は取扱説明書にある初回 Wi-Fi 設定に従ってください。ネットワークの認証情報は自分の端末のローカル設定画面に入力します。", "Ultra 取扱説明書（英語）"],
      ["FOCUS の GIF を読み込む", "focus.gif をダウンロードし、画像設定からアップロードして全画面表示を選びます。配布ファイルは 240 × 240 ピクセル、20 フレームです。天気表示の小さな画像枠は別用途で、80 × 80 ピクセルを使います。", "focus.gif"],
      ["表示する画像を選んで確認する", "画像の自動切り替えをオフにして focus.gif を選びます。FOCUS の文字の上でオレンジの輪が繰り返し明滅します。端が切れたら全画面の表示モードと元画像の寸法を確認してください。", ""],
      ["元の時計に戻す", "以前の時計または天気の表示を選びます。空き容量が必要な場合は画像設定から focus.gif だけを削除できます。ファームウェアの書き換えは不要です。", ""],
    ],
  },
} as const;

export function japaneseBench(project: BenchProject): BenchProject {
  const ja = copy[project.key];
  return {
    ...project, title: ja.title, summary: ja.summary, geometry: ja.geometry,
    downloadLabel: ja.downloadLabel, acceptance: ja.acceptance,
    parts: project.parts.map((part, i) => ({ ...part, name: ja.parts[i][0], note: ja.parts[i][1] })),
    steps: project.steps.map((step, i) => ({
      ...step, title: ja.steps[i][0], text: ja.steps[i][1],
      ...(step.link && { link: { ...step.link, label: ja.steps[i][2] } }),
    })),
  };
}

export function japaneseBenchBrief(project: BenchProject): string {
  const p = japaneseBench(project);
  const absolute = (href: string) => new URL(href, "https://www.hackshop.dev").href;
  return [
    "# " + p.title, p.summary, "本作はデジタル試作です。実機での製作・検証はこれからです。",
    "## 必要な部品", ...p.parts.map(part => `- ${part.name} × 1 — ${part.note} ${part.source}`),
    "## 手順", ...p.steps.map((step, i) => `${i + 1}. ${step.title}。${step.text}${step.link ? " " + absolute(step.link.url) : ""}`),
    "## 動作確認", p.acceptance, p.downloadLabel + " " + absolute(p.download),
    "購入前には品名、販売店、合計金額を提示し、注文ごとに明確な同意を得てください。",
  ].join("\n\n");
}
