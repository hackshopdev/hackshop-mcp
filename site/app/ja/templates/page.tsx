import { TemplateLibrary } from "@/components/templates/TemplateLibrary";
import { hardwareRecipeCopy } from "@/lib/japanese/HardwareRecipes";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import type { IntakeAnswers } from "@/lib/ui/intake";

export const metadata = japaneseMetadata("/templates", "工作テンプレート", "手持ちの機器を活かせる工作を、部品の予算と難易度から選べます。");
const titles: Record<string, string> = {
  "bricked-frame-revival": "使えなくなった電子フォトフレームを再利用",
  "wyze-cam-no-cloud": "Wyze Cam v2 を家庭内ネットワークで使う",
  "3ds-emulator": "ニンテンドー3DS でレトロゲームを動かす",
  "gba-ezflash": "ゲームボーイアドバンスで自作ゲームを試す",
  "fire-tablet-kid-kiosk": "Fire HD 8 を子ども用のプログラミング学習端末に",
  "muse-pocket-remote": "ポケットに入る Muse の音声リモコン", "muse-epaper-status-board": "Muse の情報を電子ペーパーに表示",
  "muse-air-quality-reporter": "Muse で空気の状態を確認", "muse-printer-watcher": "3D プリンターを見守るカメラ",
  "muse-linux-mini-pc": "ミニ PC を Muse のホームサーバーに", "old-phone-as-clock": "使わなくなったスマートフォンを置き時計に",
  "epaper-family-calendar": "電子ペーパーで家族の予定表", "ipad-smart-home-panel": "iPad を家電の操作パネルに",
  "tidbyt-now-playing": "Tidbyt に Spotify の曲名を表示", "pebble-time-dashboard": "Pebble Time に通知を表示",
  "boox-recipe-display": "BOOX Poke 3 を台所のレシピ画面に", "old-phone-baby-monitor": "手持ちのスマートフォンでベビーモニター",
  "old-phone-doorbell": "スマートフォンで玄関の呼び出しカメラ", "dslr-as-webcam": "デジタル一眼をウェブカメラに",
  "pi-zero-wildlife-cam": "Pi Zero W で野生動物の観察カメラ", "phone-spotify-speaker": "スマートフォンを Spotify Connect の再生機に",
  "laptop-music-server": "ノート PC を家庭用の音楽サーバーに", "roomba-as-robot": "Roomba の公開インターフェースで移動ロボット",
  "wyse-proxmox-node": "Wyse 5070 に Proxmox 環境を構築", "pi-print-server": "Pi Zero W でプリンターをネットワーク共有",
  "echo-dot-aux-speaker": "Echo Dot の音声を手持ちのスピーカーで再生",
  "router-as-pihole": "OpenWrt 対応ルーターで家庭用 DNS フィルター",
  "esp32-conference-badge": "ESP32 と電子ペーパーでイベント名札",
};
const notes: Record<string, string> = {
  "bricked-frame-revival": "Electric Objects EO1 でお気に入りの絵を順番に表示します。まず本体が起動するか、手元の機種が対応しているかを確認します。",
  "wyze-cam-no-cloud": "自宅のカメラ映像を Home Assistant などで確認します。ファームウェアによって対応が異なるため、まず本体の型番を確かめます。",
  "3ds-emulator": "自作ソフトを実機で試す工作です。本体の更新状況や機種によって手順は異なり、書き換えに失敗すると起動しなくなるおそれがあります。",
  "gba-ezflash": "自作ゲームを SD カードに入れて EZ-Flash IV で動かします。カートリッジと本体の型番、対応するカードを確認します。",
  "fire-tablet-kid-kiosk": "使う教材を決め、保護者用の設定でアプリや購入を制限します。機種と Fire OS のバージョンに合った教材を選びます。",
  "muse-pocket-remote": "本体のボタンを押して話しかけ、小さな画面で返事を読みます。",
  "muse-epaper-status-board": "壁掛け表示に向いた構成です。購入前にパネルの色数と型番を確認してください。",
  "muse-air-quality-reporter": "計測したい項目が搭載センサーに含まれるか、Indicator の型番を確認してください。",
  "muse-printer-watcher": "カメラでプリンターの様子を確認する案です。設置位置と対応する SDK の設定を確認してください。",
  "muse-linux-mini-pc": "使わなくなったミニ PC を再利用します。OS と Bluetooth LE の対応状況が選定条件です。",
  "old-phone-as-clock": "余っている端末を台に置き、大きな文字で時刻を表示します。",
  "epaper-family-calendar": "Waveshare の 7.5 インチ電子ペーパーと Pi Zero W で、Google カレンダーの予定をキッチンの壁に表示します。",
  "ipad-smart-home-panel": "使いたい家電アプリが手持ちの iPadOS で動くか、最初に確かめます。",
  "tidbyt-now-playing": "再生中の曲名を小さなピクセルディスプレイで確認できます。",
  "pebble-time-dashboard": "時計とスマートフォンの組み合わせで使える通知機能を確認します。",
  "boox-recipe-display": "調理中に読みやすい文字サイズでレシピを表示します。",
  "old-phone-baby-monitor": "手持ちの端末を家庭内モニターとして利用する案です。",
  "old-phone-doorbell": "来訪者の呼び出しを確認する端末として再利用します。",
  "dslr-as-webcam": "対応する映像出力とキャプチャー機器を確認してから接続します。",
  "pi-zero-wildlife-cam": "カメラモジュールを使い、庭に来る動物を観察します。",
  "phone-spotify-speaker": "再生用の端末と普段操作する端末を分けて使います。",
  "laptop-music-server": "自分の音楽ライブラリーを家庭内の端末で再生する構成です。",
  "roomba-as-robot": "対象機種がメーカーの Open Interface に対応しているか確認します。",
  "wyse-proxmox-node": "余った小型端末に仮想環境を用意します。メモリーとストレージの容量を確認してください。",
  "pi-print-server": "USB プリンターを家庭内で共有します。先にプリンターのドライバー対応を確認してください。",
  "esp32-conference-badge": "イベントで使う名前やプロフィールを電子ペーパーに表示します。",
  "echo-dot-aux-speaker": "3.5 mm 音声出力のある第 2・第 3 世代モデルからアンプに接続する構成です。",
  "router-as-pihole": "OpenWrt の対応表で本体のリビジョンと容量を確認します。この構成には OpenWrt の adblock パッケージを使います。",
};

// Short headlines omit the hardware constraints a planner needs. Keep the
// actual request visible in the Japanese idea box and prefill relevant chips.
const plans: Record<string, { idea: string; answers?: IntakeAnswers }> = {
  "muse-desk-orb": {
    idea: "卓上でボタンを押して Muse と音声で話す端末。丸い画面に返事と画像を表示する。",
    answers: { size: "desk" },
  },
  "muse-respeaker-voice-node": {
    idea: "マイクとボタンで Muse に話しかける音声端末を自分で組み立てたい。",
    answers: { interaction: "voice" },
  },
  "muse-pocket-remote": {
    idea: "ポケットに入る電池式リモコン。ボタンを押して Muse に話しかけ、小さな画面を使って返事を読む。",
    answers: { size: "pocket", interaction: "voice" },
  },
  "muse-epaper-status-board": {
    idea: "電池で動く壁掛けの電子ペーパーに Muse の状態や白黒画像を表示したい。",
    answers: { size: "wall" },
  },
  "muse-air-quality-reporter": {
    idea: "室内の空気質を測り、タッチ画面で確認したい。Muse からも測定値を読み取れるようにする。",
    answers: { interaction: "touch", sensing: "air-quality" },
  },
  "muse-printer-watcher": {
    idea: "3D プリンターをカメラで見守りたい。ボタンを押して Muse に話しかけ、小さな画面を使って確認する。",
    answers: { interaction: "voice", sensing: "camera" },
  },
  "muse-linux-mini-pc": {
    idea: "ミニ PC を Linux と Muse SDK で動かし、Home Assistant を実行する家庭用サーバーにしたい。",
  },
};

function japaneseCopy(slug: string) {
  const recipe = hardwareRecipeCopy[slug];
  if (recipe) return { title: recipe.title, blurb: recipe.intro, note: recipe.limit, plan: plans[slug] };
  if (titles[slug] && notes[slug]) return { title: titles[slug], blurb: notes[slug], plan: plans[slug] };
}

export default function Page() {
  return <TemplateLibrary japaneseCopy={japaneseCopy} />;
}
