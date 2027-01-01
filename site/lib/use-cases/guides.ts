import { replyScope } from "../ui/first-examples";
import { pageMetadata } from "../page-metadata";
import { SEO_SITE_URL } from "../seo-schema";
import type { Locale } from "../ui/nav";
import { useCaseFor, type UseCase, type UseSlug } from "../uses/data";
import { AGENDA_PREVIEW } from "./agenda";
import { REPLIES, REPLIES_ADDED } from "./replies";
import { USE_CASE_SLUGS, type UseCaseSlug } from "./slugs";

const t = (en: string, ja: string) => ({ en, ja });
type Copy = ReturnType<typeof t>;
type Destination = { label: Copy; href: string; jaHref?: string };
type Choice = {
  id: string;
  fit: Copy;
  name: Copy;
  why: Copy;
  first: Copy;
  check: Copy;
  action: Destination;
  more?: Destination;
};
type Guide = {
  title: Copy;
  label: Copy;
  keywords: string;
  summary: Copy;
  lead: Copy;
  scene: UseSlug | "echo-dot";
  choices: Choice[];
  takeaway: Copy;
  next: Destination[];
};
const link = (href: string, en: string, ja: string, jaHref?: string): Destination => ({ href, label: t(en, ja), jaHref });
const sample = link("/use-cases/print-your-calendar#sample", "Compare paper layouts", "予定表の紙幅を比べる");
const calendar = link("/use-cases/calendar-displays", "Compare calendar displays", "予定を表示する方法を比べる");
const muse = link("/use-cases/muse-assistant", "Choose a device for Muse", "Museで使う機器を選ぶ");
const speakerTest = link("/use-cases/reuse-an-echo#speaker-test", "Test this speaker", "テスト音で確かめる");
export const displayBuild = link("/displays/kitchen-calendar#build", "Build it with an iPad mini 4 and a Mac", "iPad mini 4とMacで作る");
/** Exact public anchors for both the article buttons and the text version. */
export const GUIDE_SAMPLES = {
  "calendar-displays": { anchor: "#sample", label: t("Try a sample day", "架空の予定で試す") },
  "print-your-calendar": { anchor: "#sample", label: t("Try the sample", "見本で試す") },
  "muse-assistant": { anchor: "#reply-desk", label: t("Try a sample reply", "返事の見本を試す") },
  "reuse-an-echo": { anchor: "#speaker-test", label: t("Test your speaker", "スピーカーを試す") },
} as const satisfies Record<UseCaseSlug, { anchor: `#${string}`; label: Copy }>;

export const DAY_TEST = t(
  "Move practice to 5 PM. Did the piano lesson stay at 6:15? Try a long title and a day with no events. This sample uses fictional events and never connects to your calendar.",
  "「練習を17時に変更」を押して、ピアノが18時15分のままか確かめましょう。「長い予定名」と「予定なし」も試せます。すべて架空の予定です。お使いのカレンダーには接続しません。",
);

const amazonHelp = (id: string, en: string, ja: string) =>
  link("https://digprjsurvey.amazon.com/csad/help/node/" + id, en, ja, "https://digprjsurvey.amazon.co.jp/csad/help/node/" + id);
const compatible = link("/tools/does-my-board-run-muse", "Check my exact board", "手持ちの型番を調べる");

export const PUBLISHED = "2026-12-31";
export function guideUpdated(slug: UseCaseSlug) {
  if (slug === "muse-assistant") return REPLIES_ADDED;
  if (slug === "print-your-calendar" || slug === "calendar-displays" || slug === "reuse-an-echo") return "2027-01-01";
  return PUBLISHED;
}
export const LIBRARY = {
  title: t("One idea, several ways to build it", "作り方を比べる"),
  description: t("Try a calendar, printer, assistant or speaker with equipment you already own. Each route starts with something you can try before you buy parts.",
    "予定を表示する、紙に印刷する、AIに話しかける、古いEchoを使う。目的に合った方法を比べて、部品を買う前に小さく試せます。"),
};

export const GUIDES: Record<UseCaseSlug, Guide> = {
  "calendar-displays": {
    title: t("Where should your family calendar live?", "家族のカレンダーをどこに表示する？"),
    label: t("Calendar displays", "カレンダーを表示"),
    keywords: "calendar display family calendar kitchen wall digital photo frame e-paper e ink iPad Raspberry Pi Google 共有 カレンダー 表示 家族 電子ペーパー 冷蔵庫 壁掛け タブレット",
    summary: t("Compare a spare tablet, a kitchen iPad, two e-paper projects and a paper agenda. Try changing an event before committing to a screen.",
      "余ったタブレット、キッチンのiPad、2種類の電子ペーパー、紙の予定表を比較。架空の予定の時刻を変えて、使い勝手を試せます。"),
    lead: t("Soccer practice just moved from 4:30 to 5 PM. If someone at home needs to see that change while you’re out, start with a synced screen. If everyone leaves with the plan at breakfast, a small printout may do the whole job.",
      "サッカーの練習が16時半から17時に変わったら？ 外出先で変更した時刻を家族に伝えたいなら、まずは同期できる画面を。朝食のときに一日の予定を確認できれば十分なら、紙一枚で済みます。"),
    scene: "fridge-calendar",
    choices: [
      {
        id: "tablet", fit: t("Changes during the day", "日中も変更が多い"), name: t("A phone or tablet you already own", "手持ちのスマホやタブレット"),
        why: t("A calendar app handles changes and lets you test type size, viewing angle and glare before building an enclosure. A shared screen can also reveal private appointments or notifications.",
          "カレンダーアプリなら予定の変更が反映されます。置き場所や文字の大きさを先に試せるのも利点です。個人の予定や通知が家族に見えないようにしましょう。"),
        first: t("Create a separate household calendar. Add a made-up pickup, show only that calendar in day view and put the screen where you drop your keys.",
          "家族用のカレンダーを一つ作り、試しに「15時 お迎え」を登録します。そのカレンダーだけを日表示にして、帰宅したら目に入る場所に置きます。"),
        check: t("Move pickup to 16:00 from a second device. From the doorway, can you read the new time and tell the old one is gone?",
          "別の端末で16時に変更します。入口から見て、新しい時刻が読めて、古い時刻が消えたと分かりますか。"),
        action: link("/displays/kitchen-calendar#sample", "See the sample before mounting anything", "設置する前に見本を見る"),
        more: link("/resources/twenty-useful-second-lives-for-an-old-android-phone#screen", "20 projects for a spare Android phone", "古いAndroidスマホの再利用20選"),
      },
      {
        id: "kitchen", fit: t("The next three events at a glance", "直近3件をひと目で見たい"), name: t("An iPad mini 4 with a Mac", "iPad mini 4とMacで作る専用画面"),
        why: t("The kitchen prototype shows the next three events from one Google calendar over seven days. Your Mac serves the page to Safari and needs to stay awake. Use an existing stand if you have one.",
          "試作画面はGoogle カレンダーを一つ読み込み、今日を含む7日間から直近3件をSafariに表示します。配信中はMacをスリープさせずに使います。スタンドは手持ちのものでもかまいません。"),
        first: t("Open the sample and move practice from 4:30 to 5 PM. Check your iPad model and try the layout in Safari before connecting a calendar or printing a stand.",
          "見本を開いて練習を16時半から17時に変更します。カレンダーの接続やスタンドの造形の前に、iPadの型番を確かめ、Safariで表示を試します。"),
        check: t("Check a long event title, a day with no events and a late change. Verify that your host can stay available through dinner.",
          "長い予定名、予定のない日、直前の変更が見分けられるか試します。夕方までMacから表示を更新できるかも確認します。"),
        action: displayBuild,
        more: link("/displays/kitchen-calendar#assembly", "Inspect the mount", "取り付け方を見る"),
      },
      {
        id: "sticky", fit: t("An e-paper calendar feed", "電子ペーパーに予定を定期表示"), name: t("Seeed reTerminal Sticky", "Seeed reTerminal Sticky"),
        why: t("Show up to three iCal feeds with common Japanese characters or Latin text. Some rare names and emoji may show a question mark. The firmware has been tested in software only.",
          "最大3件のiCalを読み込み、かなや漢字で家族の予定を表示します。一部の人名用の漢字や絵文字は「?」になることがあります。PC上で検証した試作版です。"),
        first: t("Read the recovery notes before flashing. Back up the card and full flash, verify their sizes and identify the panel. Stop if you cannot restore the original software.",
          "書き込みの前に復旧方法を読み、カードとフラッシュ全体をバックアップします。容量とパネルの種類を確認し、復元の見通しが立たなければそこで止めます。"),
        check: t("Start with a test event like “Pick up at school”. Move it by half an hour and check the next refresh.",
          "テスト用の「お迎え」を16時半から17時に変更します。次の更新で、予定名と時刻が正しく表示されるか確認します。"),
        action: link("/displays/sticky-calendar#backup", "Start with the backup instructions", "バックアップの手順から始める"),
      },
      {
        id: "fridge", fit: t("One useful message", "必要な情報を一つだけ表示"), name: t("Muse on a reTerminal E1001", "MuseとreTerminal E1001"),
        why: t("The fridge concept is for a brief you ask Muse to show. Pairing a display alone does not connect it to your live calendar. A message can stay visible after it becomes stale.",
          "冷蔵庫の画面に、Museに頼んで要点を表示する構想です。ペアリングだけでカレンダーと自動同期はされません。古い予定が表示されたままになることもあります。"),
        first: t("With sample text only, ask Muse to show the date and a pickup time. Ask again with the new time and an updated-at line.",
          "日付とお迎えの時刻を仮の内容で表示します。次は時刻を変更し、更新時刻を添えてMuseにもう一度表示を頼みます。"),
        check: t("Can you tell today’s update from yesterday’s at a glance? Test all the characters your household relies on.",
          "今日の予定と昨日の予定をひと目で区別できますか。普段使う漢字や記号も一通り試します。"),
        action: link("/uses/fridge-calendar", "Start the fridge calendar plan", "冷蔵庫カレンダーの製作プランを開く"),
        more: link("/templates#epaper-family-calendar", "See the project template", "テンプレートを見る"),
      },
      {
        id: "paper", fit: t("Take it with you", "外出先に持っていく"), name: t("A printed morning agenda", "朝に印刷する予定表"),
        why: t("Paper needs no charging. It is a snapshot, so make an explicit plan for last-minute changes.",
          "紙なら充電は不要ですが、載っているのは印刷した時点の予定です。急に時刻が変わったら、家族にどう伝えるか決めておきましょう。"),
        first: t("Preview the same day on a full sheet and a receipt roll. Try saving a PDF before using paper.",
          "同じ日の予定を普通紙とレシート幅で見比べ、紙を使う前にPDFで保存してみます。"),
        check: t("Fold the page once. The first departure time and last pickup should both still be easy to find.",
          "一度折りたたんで、朝の出発と最後のお迎えの時刻がすぐ見つかるか確認します。"), action: sample,
      },
    ],
    takeaway: t("Keep the shared calendar small. A time and a label are often enough. Leave meeting links, addresses and private iCal URLs off the display and out of agent prompts.",
      "家族用の画面は時刻と短い予定名だけでも役立ちます。会議リンク、住所、非公開のiCalのURLは、画面にもAIへの依頼文にも載せないでください。"),
    next: [sample, link("/displays", "Browse the display guides", "ディスプレイの製作ガイドを見る"), muse],
  },
  "print-your-calendar": {
    title: t("How to print your morning calendar", "朝の予定を印刷するには？"),
    label: t("Print your day", "朝の予定を印刷"),
    keywords: "print calendar print your calendar daily agenda receipt printer 58mm 80mm thermal Raspberry Pi Google Apple PDF 紙 手帳 カレンダー 印刷 予定 印刷 スケジュール レシートプリンター 感熱紙",
    summary: t("Preview your day on A4, Letter or a 58 mm or 80 mm receipt roll. Compare printing from Google Calendar, a Mac and an experimental Raspberry Pi setup.",
      "一日の予定をA4・レター用紙と58 mm・80 mmのレシート幅でプレビュー。Google カレンダーやMacからの印刷、ラズパイでの自動化を比べます。"),
    lead: t("A full sheet works on the fridge. A narrow list fits in a wallet. Compare both on screen, then save a PDF if you want a copy. The preview below starts with made-up events.",
      "冷蔵庫に貼るなら普通紙、財布に入れるなら細長いメモ。まずは架空の予定で見え方を比べましょう。画面だけで確認でき、必要ならPDFにも保存できます。"),
    scene: "morning-printer",
    choices: [
      {
        id: "home-printer", fit: t("One copy today", "今日の一枚がほしい"), name: t("Google Calendar and a regular printer", "Google カレンダーと家庭用プリンター"),
        why: t("Use Day for a timetable or Schedule for a list. Printing from a desktop browser works without an extra service or a new board.",
          "時間割なら「日」、一覧なら「スケジュール」を使います。パソコンのブラウザから印刷できるので、新しいボードや別のサービスは不要です。"),
        first: t("On a computer, hide calendars you don’t want on paper. Select the day, open Settings → Print and adjust the date range, font size and orientation in the preview.",
          "パソコンで紙に載せたくないカレンダーを非表示にします。日付を選び、設定アイコンから「印刷」を開いて、プレビューで期間、文字サイズ、用紙の向きを調整します。"),
        check: t("Scan the first and last event for the right date and remove meeting links or locations you don’t want to share. Print one copy or save a PDF.",
          "最初と最後の予定の日付を見て、共有したくない会議リンクや場所がないか確認します。1部印刷するか、PDFに保存します。"),
        action: link("https://support.google.com/calendar/answer/41067?hl=en", "Google’s print instructions", "Googleの印刷手順", "https://support.google.com/calendar/answer/41067?hl=ja"),
      },
      {
        id: "mac", fit: t("Several calendars on a Mac", "Macで複数の予定をまとめたい"), name: t("Calendar on Mac", "Macの「カレンダー」"),
        why: t("Use the list view in the print dialog to make a short running order. Pick just the calendars that belong on the shared copy.",
          "印刷画面でリスト形式を選ぶと、時刻順のメモを作れます。家族に見せるカレンダーだけを選びましょう。"),
        first: t("Choose File → Print in Calendar. Set the view and date range, then choose the calendars and details to include.",
          "「カレンダー」で「ファイル」→「プリント」を開きます。表示形式と期間を設定して、印刷するカレンダーと詳細項目を選びます。"),
        check: t("Compare the preview with your calendar. Check all-day events, private notes and the page count before printing.",
          "元のカレンダーと見比べて、終日予定の扱い、個人的なメモの有無、ページ数を確認します。"),
        action: link("https://support.apple.com/guide/calendar/print-calendars-or-events-icalwr32-printing/16.0/mac/26", "Apple’s Calendar print guide", "Appleのプリントガイド", "https://support.apple.com/ja-jp/guide/calendar/icalwr32-printing/16.0/mac/26"),
      },
      {
        id: "receipt", fit: t("A list for your pocket", "持ち歩けるメモにしたい"), name: t("A 58 mm or 80 mm receipt printer", "58 mm・80 mmのレシートプリンター"),
        why: t("Roll width and printable width differ. This browser preview needs a printer your system can already print to. A raw command printer may need separate software.",
          "紙幅と印字できる幅は異なります。この見本はOSの印刷画面から使えるプリンター向けです。専用コマンドで動く機種には別のソフトが必要な場合があります。"),
        first: t("Compare widths on screen first. To test on paper, look for your printer and roll width in the print dialog. If either is missing, check the driver. Otherwise turn off browser headers and footers, check margins and try one copy.",
          "画面で紙幅を見比べてから、紙で試す場合は印刷画面で機種と紙幅を選びます。どちらかが表示されなければドライバーを確認します。選べたらヘッダーとフッターをオフにし、余白を見て1枚だけ試します。"),
        check: t("Look at both edges and the longest line. Test Japanese text on the real printer. If you see boxes, try the driver’s graphics mode or a regular printer.",
          "左右の欠けや長い行の折り返しを確認します。実機で漢字やかなが「□」になる場合は、ドライバーの画像印刷機能か普通紙のプリンターを試します。"),
        action: sample,
        more: link("https://www.epson.jp/products/receiptprinter/tmm302sl/spec.htm", "See one model’s paper specifications · Epson Japan", "紙幅の仕様例を見る（エプソンの1機種）"),
      },
      {
        id: "pi", fit: t("A fresh list every morning", "毎朝自動で出したい"), name: t("A Raspberry Pi and a print queue", "ラズパイと印刷キュー"),
        why: t("Sharing a USB printer and scheduling an agenda are separate jobs. Hackshop’s Zero 2 W concept still needs a device-specific print script and a physical test.",
          "USBプリンターを共有することと、毎朝決まった時間に予定表を出すことは別の作業です。Zero 2 Wの構想は、機種に合うスクリプトと実機での検証が必要です。"),
        first: t("Print a test page from the Pi first. Send one fixed sample through the same queue. Next, have a script save a dated PDF locally with printing disabled.",
          "まずPiからテストページを出し、同じ印刷キューで見本を1部印刷します。次にスクリプトから印刷せず、日付入りPDFを端末内に保存します。"),
        check: t("Test an empty day, an offline printer and a repeated run. Only add a private calendar and a timer after you can prevent stale or duplicate pages.",
          "予定のない日、プリンターがオフラインのとき、同じ処理を再実行したときを試します。古い予定や重複の印刷を防げたら、カレンダー連携と定時実行に進みます。"),
        action: link("/templates#pi-print-server", "Open the print server template", "プリントサーバーのテンプレートを開く"),
        more: link("/uses/morning-printer", "Explore the morning printer project", "朝のプリンターの構想と作例を見る"),
      },
    ],
    takeaway: t("Start with one good test page. If the plan changes often during the day, keep the printout for departures and use a synced screen for updates.",
      "まず1枚、読みやすい予定表を作りましょう。変更が多い日は、紙には出発時刻だけを載せ、最新の予定は同期した画面で確認する方法もあります。"),
    next: [calendar, link("/uses/morning-printer#community", "Community printer projects", "コミュニティのプリンター作例")],
  },
  "muse-assistant": {
    title: t("Which devices can run a Muse assistant?", "Muse対応機器の選び方"),
    label: t("Muse devices", "Muse対応機器"),
    keywords: "Muse assistant Muse devices Meta supported hardware Muse 対応 対応機種 対応ボード 音声アシスタント スタックチャン Raspberry Pi ラズパイ AIチャーム M5Stack StopWatch CoreS3 StickS3",
    summary: t("Compare a push-to-talk remote, a desk companion, a wearable, a fridge display and a Linux host. Check your model before flashing.",
      "ボタンで話せるリモコン、卓上の相棒、持ち歩ける端末、冷蔵庫の画面、Linux版を比較。書き込みの前に型番を確認できます。"),
    lead: t("Choose the interaction first. A microphone lets you ask a question, a display lets you read the answer, and a speaker alone does not guarantee a spoken reply. Start with a button and a short text reply. If you own a board, check the full model number first.",
      "話しかけるにはマイク、返事を読むには画面が必要です。スピーカーがあっても必ず音声で返事が来るとは限りません。まずはボタンを押して質問し、短い返事を画面で読むところから。手持ちの機器があれば型番を末尾まで確認しましょう。"),
    scene: "desk-buddy",
    choices: [
      {
        id: "remote", fit: t("Press to talk", "ボタンで話しかける"), name: t("M5StickS3", "M5StickS3"),
        why: t("For a quick question from across the room, a button makes the start and end clear. A similarly named StickC Plus2 needs its own instructions.",
          "ボタンを押している間だけ話すので、質問の区切りが明確です。よく似た名前のStickC Plus2とは手順が違います。"),
        first: t("Confirm the label says StickS3. Read the backup and pairing steps, then use push-to-talk for a short question.",
          "本体の表示がStickS3か確認します。バックアップとペアリングの手順を読み、ボタンを押しながら短い質問をします。"),
        check: t("Ask two different questions in succession. Does the second answer replace the first?", "違う質問を2回続け、2回目の返事に表示が切り替わるか確認します。"),
        action: link("/uses/push-to-talk-remote", "Make a push-to-talk remote", "ボタン式リモコンを作る"),
        more: link("/muse/sticks3", "Check the StickS3", "StickS3のバックアップ手順", "/ja/resources/sticks3-muse#backup"),
      },
      {
        id: "desk", fit: t("Read a reply at your desk", "机で返事を読む"), name: t("CoreS3 or StackChan", "CoreS3とスタックチャン"),
        why: t("Start with the standalone CoreS3 for a face and captions. The K151 StackChan kit adds motors and has its own firmware target. A bare CoreS3 cannot turn its head.",
          "表情や字幕ならCoreS3単体から始められます。首を動かしたい場合はモーターを備えたK151のスタックチャンと、専用のファームウェアが必要です。"),
        first: t("Put the screen where it will sit on your desk. Ask one short question from your normal seat before making a stand.",
          "画面を実際に使う位置に置きます。スタンドを作る前に、いつもの椅子に座って短く質問します。"),
        check: t("Read the reply from your seat without picking up the board. Add movement only after this works.", "本体を手に取らなくても返事が読めることを確かめてから、動きを加えます。"),
        action: link("/uses/desk-buddy", "Build a desk companion", "机の相棒を作る"),
        more: link("/muse/stackchan", "Check K151 hardware and setup", "スタックチャンの設定と復旧手順", "/ja/resources/stackchan-muse"),
      },
      {
        id: "pocket", fit: t("Carry it", "ポケットに入れる"), name: t("M5Stack StopWatch or Waveshare 1.75C", "M5Stack StopWatchとWaveshare 1.75C"),
        why: t("The C152 StopWatch has a case and physical buttons. The round Waveshare charm needs a holder and a power plan. Its project uses the 1.75C, a different board from the 1.75.",
          "C152のStopWatchにはケースと物理ボタンがあります。丸いチャームは電源と固定具の検討が必要です。使うのは末尾にCが付く1.75Cで、1.75は別機種です。"),
        first: t("Check the exact suffix on the board. Ask for a one-line reply with the device on your desk.", "基板の末尾の文字まで確認し、机の上で一行の返事を表示してみます。"),
        check: t("Make sure the round screen leaves both ends of the reply visible before you choose a case.",
          "丸い画面の左右で文字が切れていないことを確かめてからケースを選びましょう。"),
        action: link("/uses/muse-stopwatch", "Start with StopWatch", "StopWatchで試す"),
        more: link("/uses/ai-charm", "Explore the round charm", "丸いチャームで日本語を表示する", "/ja/resources/muse-charm-jisaku#japanese"),
      },
      {
        id: "screen", fit: t("One line on the fridge", "冷蔵庫で読めるか試す"), name: t("reTerminal E1001", "reTerminal E1001"),
        why: t("In this concept, you ask Muse to show one message. Test the text from where you usually stand. Automatic updates need a separate calendar connection.",
          "Museに一行の予定を表示してもらう構想です。普段立つ場所から実際に読めるか試してみましょう。自動更新にはカレンダーとの連携が別途必要です。"),
        first: t("Ask from your phone for one line on the display. Change the time, then send it again.", "スマホから一行だけ表示を頼み、時刻を変えてもう一度送ります。"),
        check: t("The new time should be legible, with no old time left behind.", "新しい時刻が読み取れて、古い時刻が残っていないか確認します。"),
        action: link("/uses/fridge-calendar", "Try the fridge project", "冷蔵庫の画面を試す"), more: calendar,
      },
      {
        id: "linux", fit: t("Write your own integration", "自分で連携を作る"), name: t("Raspberry Pi and the Linux SDK", "Raspberry PiとLinux SDK"),
        why: t("Use a Pi to control a printer or another peripheral. Hackshop lists the Pi 5, 4B and Zero 2 W as supported Linux hosts. A morning printer still needs a compatible driver, a script and a test on the device.",
          "プリンターなどをプログラムで動かすならPiが候補です。HackshopでLinux版の対応機種として掲載しているのはPi 5、4B、Zero 2 Wです。毎朝の自動印刷には、別途ドライバーとスクリプトを用意し、実機で試す必要があります。"),
        first: t("Check the host and OS in the Linux guide. Test the peripheral locally before adding Muse or a scheduled task.", "Linux版の資料で機種とOSを確認し、Museや定時実行を加える前に周辺機器を単体で試します。"),
        check: t("Send one sample command and verify the result locally. Keep credentials out of prompts and logs.",
          "テスト用の指示を一度だけ送り、手元で結果を確認します。認証情報は依頼文やログに残しません。"),
        action: link("/muse#linux", "See Linux hosts", "Linux版の対応機種を見る"),
        more: link("/resources/muse-on-a-raspberry-pi#setup", "Set up Muse on a Raspberry Pi", "ラズパイにMuseを設定する"),
      },
    ],
    takeaway: t("Check your model, firmware target, recovery instructions and pairing requirements before flashing. Read-back, speech and live calls are separate tests. Use a disposable example before giving a device access to real information.",
      "書き込みの前に型番、ファームウェアの対象、復旧とペアリングの手順を確認します。画面表示、読み上げ、通話は別々に試し、実際の情報を渡す前に架空の例で動作を確かめましょう。"),
    next: [compatible, link("/muse#compare", "Compare ESP32 boards", "ESP32の機能を比較する"),
      link("/muse#sdk-boards", "All SDK board targets and their status", "SDKの全機種と対応状況"),
      link("/use-cases/print-your-calendar#pi", "Plan a morning printer", "朝の予定表の自動印刷を考える"),
      link("https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md", "Meta’s ESP32 device notes", "MetaのESP32機器資料（英語）")],
  },
  "reuse-an-echo": {
    title: t("What can you do with an old Echo?", "古いEchoを再利用するには？"),
    label: t("Reuse an Echo", "Echoを再利用"),
    keywords: "Amazon Echo Dot Echo Show Alexa Bluetooth speaker phone audio test Home Assistant Assist アレクサ エコードット スピーカー スマホ ペアリング テスト音 再利用",
    summary: t("Keep Alexa for kitchen timers, play phone audio through an Echo, or try Home Assistant on your phone. Check the speaker before buying parts.",
      "Alexaのタイマーを使う、スマホの音をEchoから流す、Home Assistantをスマホで試す。部品を買う前に音の出る場所を確認できます。"),
    lead: t("You have an Echo Dot on a shelf. You want to hear a reminder in the kitchen. Start with a 30-second timer or send a test sound from your phone. Both use the standard Echo setup in the Alexa app.",
      "棚で眠っているEcho Dotを、台所で使うなら。まず30秒のタイマーをかけるか、スマホからテスト音を流してみましょう。どちらもAlexaアプリで設定したEchoで、本体のソフトを書き換えずに試せます。"),
    scene: "echo-dot",
    choices: [
      {
        id: "bluetooth", fit: t("Play sound from your phone", "スマホの音を流す"),
        name: t("Use the Echo as a Bluetooth speaker", "EchoをBluetoothスピーカーにする"),
        why: t("The phone runs the app. A paired Echo can play its media audio. Your phone may still route alarms, calls or an assistant’s replies differently.",
          "アプリはスマホで動かし、音声の出力先にEchoを選びます。アラーム、通話、アシスタントの返事は、アプリによって出力先が違うことがあります。"),
        first: t("On a set-up Echo, use the Alexa app’s Devices tab. Select that Echo, open its settings and look under Bluetooth Devices to pair a new device. Keep your phone’s Bluetooth settings open. If you cannot find pairing, check the instructions for your model.",
          "設定済みのEchoをAlexaアプリの「デバイス」で選びます。スマホのBluetooth設定を開き、Echoの設定の「Bluetooth」から「新しいデバイスをペアリング」を選びます。項目が見つからない場合は機種別の案内を確認してください。"),
        check: t("Listen for the tone at the Echo. In Bluetooth settings on the phone or computer playing the tone, temporarily disconnect the Echo. Keep the pairing. Play again at low volume. Did the sound move to your phone or computer? The browser can’t tell which speaker played it. Reconnect and try your app.",
          "Echoからテスト音が聞こえるか確かめます。次に再生元のスマホやPCのBluetooth設定で、Echoだけを一時的に切断します。ペアリングは解除せず、小さな音量でもう一度再生します。音がスマホやPCに移りましたか？ ブラウザーは出力先を判定できないので、耳で聞き比べてください。再接続して、使いたいアプリでも試しましょう。"),
        action: speakerTest,
        more: amazonHelp("GG8S76D3BYTGC424", "Amazon’s pairing steps", "Amazonのペアリング手順"),
      },
      {
        id: "timers", fit: t("Hear an alert while cooking", "料理中に時間を知りたい"),
        name: t("Keep an Alexa kitchen timer", "キッチンタイマーとして使う"),
        why: t("If you already use Alexa, a named timer can tell you which pan needs attention. Your phone can stay in another room.",
          "すでにAlexaを使っているなら、タイマーに料理名を付けると、どの鍋の合図か分かります。スマホを別の部屋に置いたまま使えます。"),
        first: t("On your configured Echo, ask Alexa for a 30-second pasta timer. Ask how much time remains. Start with an empty counter so nothing depends on the alert.",
          "設定済みのEchoに「アレクサ、パスタのタイマーを30秒」と話しかけ、残り時間を聞きます。まず調理を始める前に試してください。"),
        check: t("Listen from where you normally stand. Can you hear the alert and stop the right timer? If yes, the Echo already does the job.",
          "普段立つ場所から合図が聞こえ、目的のタイマーを止められるか確認します。これで足りれば、追加の機器は不要です。"),
        action: amazonHelp("GVM2K9GDQKVHBLR4", "Amazon’s timer instructions", "Amazonのタイマーの使い方"),
      },
      {
        id: "assist", fit: t("Ask about your home", "家の状態を確認したい"),
        name: t("Try Home Assistant Assist from your phone", "スマホでHome AssistantのAssistを試す"),
        why: t("If you already run Home Assistant, you can try Assist before adding a room microphone. Bluetooth pairing alone does not give Assist access to the Echo’s microphone or turn it into an Assist satellite.",
          "すでにHome Assistantを使っているなら、部屋にマイクを追加する前にAssistを試せます。Bluetoothで接続しただけではEchoのマイクはAssistで使えず、Echoが専用の音声端末になるわけでもありません。"),
        first: t("Open your Home Assistant dashboard and choose Assist. Type a question about a light you’ve already made available to it, such as “Is the kitchen light on?”",
          "Home AssistantのダッシュボードでAssistを開きます。すでにAssistに公開している照明について「台所の照明はついている？」などと入力します。"),
        check: t("Compare the answer with the actual light. If you want voice, test the phone microphone and spoken replies separately. A successful browser sound test verifies neither.",
          "実際の照明と答えが合うか確認します。声で使う場合はスマホのマイクと返事の読み上げも別々に確認します。テスト音だけで分かるのは、このブラウザの音の出力先です。"),
        action: link("https://www.home-assistant.io/voice_control/", "Read the Assist setup guide", "Assistの公式ガイド（英語）"),
        more: link("https://www.home-assistant.io/voice_control/android/", "Use Assist on Android", "Androidで試す（英語）"),
      },
      {
        id: "build", fit: t("Make your own desktop device", "自分で音声端末を作りたい"),
        name: t("Build a separate voice assistant", "卓上の音声アシスタントを組み立てる"),
        why: t("If you need a dedicated microphone, button and speaker, try the desktop assembly first. The Echo can keep doing its original job.",
          "専用のマイクやボタン、スピーカーが必要なら、卓上端末の組み立てを画面上で試してみましょう。今あるEchoはそのまま使えます。"),
        first: t("Open the first assembly step in Studio. Find the microphone and speaker in the parts list and trace where each goes before ordering anything.",
          "Studioで最初の工程を開きます。注文する前に部品表でマイクとスピーカーを探し、それぞれどこに付けるか確かめます。"),
        check: t("The 3D assembly shows where the parts fit. To verify sound, you still need to test recording and playback on real hardware.",
          "3Dで確認できるのは部品の配置です。集音と再生の確認には実機が必要です。"),
        action: link("/studio#voice-assistant/1", "Try the 3D assembly", "3Dで組み立てを試す"),
        more: link("/guides/voice-assistant", "Inspect the parts and wiring", "部品と配線を確認"),
      },
    ],
    takeaway: t("Keep the simplest setup that works. If you’re choosing a Muse board, check the reply format too. Some models accept speech and show the reply as text.",
      "必要なことができる一番手軽な方法を選びましょう。Muse用のボードを選ぶときは返事の形式にも注目してください。音声で質問しても、返事は文字で表示する機種があります。"),
    next: [muse, link("https://www.home-assistant.io/voice_control/apple/", "Assist on Apple devices", "Apple製品でAssistを使う（英語）"),
      link("https://github.com/meta/muse-gadget-sdk/blob/main/esp32/README.md", "Muse input and reply modes", "Museの入出力を確認（英語）")],
  },
};

export const libraryPath = (locale: Locale) => (locale === "ja" ? "/ja" : "") + "/use-cases";
export const guidePath = (slug: UseCaseSlug, locale: Locale) => libraryPath(locale) + "/" + slug;
export function guideImage(slug: UseCaseSlug): UseCase["image"] {
  const scene = GUIDES[slug].scene;
  if (scene !== "echo-dot") return useCaseFor(scene)!.image;
  // The Echo Show concept depicts modified software. This article starts with
  // stock hardware, so use the existing computer-rendered 2nd-gen Echo Dot.
  const base = "/renders/amazon-echo-dot-2nd-gen-echocli/";
  return {
    poster: base + "poster.webp", src: base + "hero.webp", large: base + "hero.webp",
    posterWidth: 720, width: 1280, height: 960,
    alt: t("Render of a second-generation Echo Dot with four top buttons",
      "上面に4つのボタンがあるEcho Dot第2世代の3Dイメージ"),
  };
}
export const guideList = (locale: Locale) => USE_CASE_SLUGS.map(slug => ({
  slug, title: GUIDES[slug].title[locale], text: GUIDES[slug].summary[locale],
  href: guidePath(slug, locale), keywords: GUIDES[slug].keywords, label: GUIDES[slug].label[locale],
}));

export function destination(link: Destination, locale: Locale) {
  if (locale === "en") return link.href;
  return link.jaHref ?? (link.href.startsWith("/") ? "/ja" + link.href : link.href);
}

export function discoveryMetadata(locale: Locale, slug?: UseCaseSlug) {
  const { title, description, path } = slug
    ? { title: GUIDES[slug].title, description: GUIDES[slug].summary, path: guidePath(slug, locale) }
    : { title: t("Use cases for AI devices, displays and printers", "AI機器・ディスプレイ・プリンターの活用例"),
      description: LIBRARY.description, path: libraryPath(locale) };
  const image = guideImage(slug ?? "calendar-displays");
  return pageMetadata(title[locale] + " · Hackshop", description[locale], path, {
    url: image.src, width: image.width, height: image.height, alt: image.alt[locale], type: "image/webp",
  });
}

/** Plain text for agents, generated from the same choices and checks the reader sees. */
export function guideMarkdown(slug: UseCaseSlug, locale: Locale) {
  const guide = GUIDES[slug];
  const ja = locale === "ja";
  const url = SEO_SITE_URL + guidePath(slug, locale);
  const start = GUIDE_SAMPLES[slug];
  const md = (link: Destination) => "- [" + link.label[locale] + "](" + new URL(destination(link, locale), SEO_SITE_URL).href + ")";
  const check = ja ? "確認" : "Check";
  return [
    "# " + guide.title[locale],
    "[" + start.label[locale] + "](" + url + start.anchor + ") · [" +
      (ja ? "方法を比較する" : "Compare options") + "](" + url + "#compare) · [" +
      (ja ? "記事を読む" : "Read the full article") + "](" + url + ")",
    ja ? "本文は説明用です。見本を試すときは、ブラウザーで操作できるページのリンクを、# 以降も含めて渡してください。"
      : "This guide is text-only. To try something, share the browser link for the chosen example, including the part after #.",
    guide.lead[locale],
    ja ? "以下の日本語のリンクは、# 以降も含めて渡してください。[English](" + SEO_SITE_URL + guidePath(slug, "en") + "/guide.md)"
      : "Keep the fragment on the English links below. [日本語版](" + SEO_SITE_URL + guidePath(slug, "ja") + "/guide.md)",
    ja ? "希望する使い方と手持ちの機種を聞いてから、方法を一つ選びます。架空のデータを使い、購入、実機への書き込み、個人データへの接続、印刷は、内容を示して本人の許可を得てから進めます。"
      : "Ask what the person needs and what they already own. Pick one route. Use mock data. Before buying, flashing hardware, connecting private data or printing, show the action and wait for explicit permission.",
    ...(slug === "muse-assistant" ? [
      ja ? "## 画面で返事を試す" : "## Try a sample reply",
      replyScope[locale],
      ja ? "機種を選び、2つの返事を見比べます。表示や接続は実機で確認してください。手順の保存は本人が希望したときだけ行います。"
        : "Compare both scripted replies and check again on a real device. Save the checklist only if the person asks.",
      ...REPLIES.map(({ id, model, pair }) => {
        const [a, b] = pair[locale];
        return "- [" + model + "](" + url + "#reply-" + id + ") · " + a.join(" → ") + " / " + b.join(" → ");
      }),
    ] : []),
    ...(slug === "calendar-displays" ? [
      DAY_TEST[locale],
      md(displayBuild),
    ] : []),
    ...(slug === "print-your-calendar" ? [
      md(sample), AGENDA_PREVIEW[locale],
      ja ? "見本は実寸ではありません。印刷画面を開く必要はありません。PDF保存や印刷は、内容と出力先を本人が確認してから行います。"
        : "The sample isn’t actual size. You can compare layouts without opening the print dialog. Ask before saving a PDF or printing and confirm what will be included and where it will go.",
    ] : []),
    ...(slug === "reuse-an-echo" ? [ja
      ? "ブラウザーで本人が音量を下げ、「テスト音を再生」を押すと、短い音が1回だけ流れます。どこから聞こえたかは本人に確認します。マイクは使いません。ブラウザーは出力先を判定できません。"
      : "On the browser page, let the person choose a low volume and press Play test tone. It plays once. Ask where they heard it. The test uses no microphone and cannot identify the speaker."] : []),
    ...guide.choices.flatMap(c => [
      "## " + c.name[locale] + " · " + c.fit[locale], c.why[locale], c.first[locale],
      "**" + check + "** " + c.check[locale], md(c.action), ...(c.more ? [md(c.more)] : []),
    ]),
    guide.takeaway[locale], ...guide.next.map(md), "\n",
  ].join("\n\n");
}
