import type { MakerProjectGuide } from "./types";

const release = "https://github.com/jahirfiquitiva/sticky-crossnext";
const tag = "v2.1.0-sticky.2";

const sticky: MakerProjectGuide = {
  deviceId: "seeed-reterminal-sticky",
  slug: "reterminal-sticky-light-switch",
  credit: "Jahir Fiquitiva · Sticky CrossNext",
  sourceLinks: [
    { label: "Jahir Fiquitiva · X", url: "https://x.com/jahirfiquitiva/status/2129101469068730849" },
    { label: "Seeed Studio · reTerminal Sticky", labelJa: "Seeed Studio公式仕様・画面コントローラーの変更通知", url: "https://www.seeedstudio.com/reTerminal-Sticky-p-6861.html" },
    { label: "Sticky CrossNext · v2.1.0-sticky.2", url: release + "/releases/tag/" + tag },
    { label: "Sticky · USB backup & restore", labelJa: "Stickyのバックアップ・復元手順（英語）", url: release + "/blob/" + tag + "/docs/flashing-sticky.md" },
    { label: "Sticky · Home Assistant", labelJa: "Home Assistantアプリの操作手順（英語）", url: release + "/blob/" + tag + "/docs/apps/homeassistant.md" },
  ],
  download: "/samples/reterminal-sticky/config.json",
  en: {
    title: "Control a lamp from a magnetic e-paper panel",
    summary: "Put one familiar light on a fridge door. Jahir Fiquitiva’s Sticky CrossNext firmware gives the Seeed reTerminal Sticky a touch tile that talks directly to your Home Assistant server over Wi-Fi.",
    parts: [
      "Seeed reTerminal Sticky, SKU 100056818, with the 3.97-inch touch display and built-in magnet.",
      "Compatible microSD card, card reader, computer and a USB-C data cable for the initial firmware installation.",
      "A working Home Assistant server and one lamp you can already switch from its dashboard. The Sticky needs 2.4 GHz Wi-Fi with access to that server.",
    ],
    steps: [
      { title: "Start with one working lamp", text: "Switch the lamp on and off in Home Assistant. Note its display name and your server’s local URL, including its port. If you use an IP address, you can find it under Settings → System → Network." },
      { title: "Match the firmware to the panel", text: "Seeed shipped Sticky units with SSD1677 and SSD2677 display controllers. Use Seeed’s controller change notice and the maker’s release notes to check your unit. If identification is uncertain, keep the factory firmware while you confirm the revision." },
      { title: "Back up and install the Sticky build", text: "For a first installation, follow the author’s Sticky USB guide to copy the entire microSD card, including hidden files, and back up the full flash. Check that the backup size matches the detected chip. Installing the Sticky factory image replaces the current firmware. Owners already running Sticky CrossNext can follow the release’s microSD update instructions. Both routes use files from the reTerminal Sticky row of the release table." },
      { title: "Prepare the card on your computer", text: "Download the config.json template. In Home Assistant, open your profile → Security → Long-lived access tokens and create one named Sticky. Replace the two placeholders locally with the server URL and token. Save the file as /homeassistant/config.json on the microSD card, eject it and insert it into the Sticky. This file grants the permissions of the account that created the token. Keep it private and revoke the token if you retire the panel." },
      { title: "Pin a light and try it", text: "Open Apps → Home Assistant on the Sticky and join your home Wi-Fi when prompted. Select the lamp by name, then tap the check mark at the upper right. Tap its tile once. Look at the actual lamp and the tile before tapping again. Mount the Sticky on a compatible magnetic surface after this test." },
    ],
    checks: [
      "A filled tile means on. An outlined tile means off. The physical lamp should match each state.",
      "Switch the lamp in Home Assistant, then tap REFRESH on the Sticky to read the changed state. The settings icon lets you change the selection of up to six tiles.",
      "If the panel cannot connect, verify the server address and network. An authorization error points to the token. A tile marked unavailable means Home Assistant cannot reach the lamp.",
    ],
    evidence: "Jahir reports running this firmware on his Sticky. Hackshop ran the release’s Home Assistant logic tests on a computer. All 38 checks passed. A physical lamp test by Hackshop is pending.",
    downloadLabel: "Download config.json template",
  },
  ja: {
    title: "マグネット式の電子ペーパーで照明を操作する",
    summary: "冷蔵庫の扉に付けた小さなパネルから、部屋の照明を点けたり消したりできます。Jahir FiquitivaさんのSticky CrossNextを使うと、reTerminal Stickyが自宅のWi-Fi経由でHome Assistantに接続します。",
    parts: [
      "Seeed reTerminal Sticky（SKU 100056818）。3.97インチのタッチ式電子ペーパーとマグネットを内蔵しています。",
      "対応するmicroSDカード、カードリーダー、パソコン。初回の書き込みにはデータ通信対応のUSB-Cケーブルも使います。",
      "動作中のHome Assistantと、そこから操作できる照明を1つ。Stickyにはサーバーに接続できる2.4 GHz帯のWi-Fiが必要です。",
    ],
    steps: [
      { title: "操作する照明を決める", text: "まずHome Assistantの画面から照明を点灯・消灯し、表示名を控えます。サーバーのローカルURLもポート番号まで確認します。IPアドレスは「設定」→「システム」→「ネットワーク」で確認できます。" },
      { title: "画面コントローラーを照合する", text: "同じStickyでも、画面コントローラーにはSSD1677とSSD2677があります。Seeedの製品ページにある変更通知と、作者のリリースノートで手元の機種との対応を確認します。判別できない場合は、型番を確認してから書き込みに進みます。" },
      { title: "バックアップしてSticky用の版を入れる", text: "初回は作者のSticky向けUSB手順に従い、隠しファイルを含むmicroSDカードの全内容とフラッシュ全体をバックアップします。保存した容量を検出されたチップ容量と照合します。初回用イメージの書き込みで現在のファームウェアが置き換わります。Sticky CrossNextを導入済みなら、リリースページのmicroSD更新手順を利用できます。どちらも配布表の「reTerminal Sticky」の行から選びます。" },
      { title: "接続設定をカードに保存する", text: "config.jsonのひな形をダウンロードします。Home Assistantでプロフィールの「セキュリティ」から長期アクセストークンを作り、Stickyと名付けます。パソコン上でひな形の2項目をサーバーのURLとトークンに置き換え、カードの /homeassistant/config.json に保存します。カードを取り出してStickyに挿します。トークンには作成したアカウントの権限があるため、設定ファイルは手元で管理し、使い終えたらトークンを失効させます。" },
      { title: "照明のタイルを選ぶ", text: "Stickyで「Apps」→「Home Assistant」を開き、案内が出たら自宅のWi-Fiに接続します。照明の名前を選び、右上のチェックマークで決定します。タイルを1回タップし、実際の照明とタイルの表示を確認してから、もう一度タップします。動作を確認したら、磁石の付く場所に取り付けます。" },
    ],
    checks: [
      "タイルが塗りつぶされていれば点灯、枠線だけなら消灯です。実際の明かりと見比べます。",
      "Home Assistant側で照明を切り替え、Stickyの「REFRESH」を押すと変更が反映されます。設定アイコンから最大6つのタイルを選べます。",
      "接続できない場合はサーバーのアドレスとWi-Fiを、認証エラーならトークンを確認します。タイルの「Unavailable」はHome Assistantから照明に接続できない状態です。",
    ],
    evidence: "Jahirさんはこのファームウェアを自分のStickyで使用しています。Hackshopではこの版のHome Assistant制御ロジックをパソコン上でテストし、38項目すべてが通りました。Hackshopによる実機での点灯・消灯は未検証です。",
    downloadLabel: "config.jsonのひな形をダウンロード",
  },
};

export default sticky;
