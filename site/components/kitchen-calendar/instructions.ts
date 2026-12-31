export function instructions(ja: boolean) {
  const t = (en: string, jp: string) => ja ? jp : en;
  const steps = [
    {
      id: "identify",
      name: t("Check the number on the back", "背面の型番を確認する"),
      text: t("Look for an A followed by four digits. A1538 is the Wi-Fi iPad mini 4. A1550 is the Wi-Fi + Cellular version. Both measure 203.2 × 134.8 × 6.1 mm without a case. If your number differs, check Apple’s guide and use a stand made for your model.",
        "背面のAから始まる番号を確認します。iPad mini 4のWi-Fi版はA1538、Wi-Fi + Cellular版はA1550です。ケースを外した本体はどちらも203.2 × 134.8 × 6.1 mmです。番号が違う場合はAppleの資料で機種を確認し、その機種に合うスタンドを使ってください。"),
      more: t("Keep iPadOS. Before any update, back up your own iPad over Wi-Fi. Go to Settings → your name → iCloud → iCloud Backup → Back Up Now. Check the last successful backup time, then install any compatible updates.",
        "iPadOSはそのまま使います。アップデートの前に、自分のiPadをWi-Fiにつないで「設定」→ 自分の名前 →「iCloud」→「iCloudバックアップ」→「今すぐバックアップを作成」を選びます。完了日時を確認してから、対応するアップデートがあれば適用します。"),
    },
    {
      id: "mac",
      name: t("Connect one Google calendar on the Mac", "MacでGoogle カレンダーを1つ接続する"),
      text: t("Use trusted home Wi-Fi only. The display uses unencrypted HTTP. Anyone on that network with the display link can read the agenda. Keep both links private and never forward the port. Create a separate Google calendar with just one harmless event for tomorrow at 16:30 in the Mac’s time zone. In Google Calendar on the Mac, open Settings → Settings for my calendars → that calendar’s name → Integrate calendar. Find “Secret address in iCal format”. Enter it only at the helper’s hidden prompt.",
        "信頼できる自宅のWi-Fiだけで使います。表示には暗号化されていないHTTPを使い、同じネットワークで閲覧用URLを知る人は予定を読めます。どちらのURLも人に教えず、ポート転送はしないでください。Google カレンダーで表示用のカレンダーを別に作り、Macの現地時間で明日の16:30に、見られてもよい予定を1件だけ入れます。Macで「設定」→「マイカレンダーの設定」→ 対象のカレンダー名 →「カレンダーの統合」と進みます。「iCal 形式の非公開 URL」は、後でスクリプトが入力を求めたときにだけ貼り付けます。"),
      more: t("Extract the full ZIP kit. Keep Calendar.html, display.py and requirements.txt together in the Kitchen Calendar folder. With Python 3.11 or newer installed, open Terminal. Type cd and a space, drag the extracted folder into the window and press Return. Run these commands in order. Replace 192.168.1.8 with the Mac’s private IPv4 address from Wi-Fi settings → Details → TCP/IP.",
        "キットのZIPを解凍し、Kitchen CalendarフォルダにCalendar.html、display.py、requirements.txtの3つをそろえます。Python 3.11以降を用意し、ターミナルにcdと半角スペースを入力します。解凍したフォルダをドラッグしてReturnを押し、次のコマンドを順番に実行します。192.168.1.8は、Wi-Fi設定の「詳細」→「TCP/IP」にあるMacのプライベートIPv4アドレスに置き換えます。"),
    },
    {
      id: "safari",
      name: t("Open the display in Safari", "Safariで予定表を開く"),
      text: t("Connect the iPad to the same home Wi-Fi as the Mac. In Safari, open the display link printed in Terminal, including the final slash. Look for tomorrow’s event at 16:30 (4:30 PM). Tap Share → Add to Home Screen → Add. Open the shortcut and turn the iPad sideways.",
        "iPadをMacと同じ自宅のWi-Fiにつなぎます。ターミナルに表示された閲覧用URLを末尾のスラッシュまでSafariに入力し、明日の16:30の予定を確認します。「共有」→「ホーム画面に追加」→「追加」をタップし、アイコンから開いて横向きにします。"),
      more: t("Keep both devices awake during use. Adjust Settings → Display & Brightness → Auto-Lock for the time you need. Anyone nearby can use an unlocked iPad. Lock it when you leave and keep other accounts off a shared display.",
        "表示中は両端末のスリープを防ぎます。「設定」→「画面表示と明るさ」→「自動ロック」で必要な時間を設定します。ロック解除中は誰でも操作できるため、共用機には個人用アカウントを追加せず、離れるときにロックしてください。"),
    },
    {
      id: "print",
      name: t("Optional · Test the slot and print two feet", "必要な場合だけ、溝を試して脚を2個作る"),
      text: t("Have a sturdy stand? Skip printing and go to the schedule check in step 5. The English PDF names A1538. A1550 has the same uncased dimensions. Neither fit has been physically tested. Print the PDF on A4 landscape at 100% or Actual Size with Fit to Page off. Check the bar on sheet 2 measures 50 mm. Only views marked 1∶1 are full size.",
        "安定したスタンドがあれば印刷は不要です。手順5の予定変更に進んでください。英語のPDFの表題はA1538ですが、A1550もケースなしの外形寸法は同じです。どちらも実機での装着は未検証です。A4横、倍率100%または実際のサイズで「用紙に合わせる」をオフにして印刷し、2枚目の基準線が50 mmか確認します。原寸は1∶1の図だけです。"),
      more: t("3D print Slot-test.stl first. With the case off, gently try the 7.4 mm slot on the 6.1 mm edge. The nominal gap is 1.3 mm in total. Stop if it binds. The tester only checks clearance. Never use it as a stand.",
        "まずSlot-test.stlを3Dプリントします。ケースを外し、厚さ6.1 mmの縁を7.4 mmの溝にそっと合わせます。設計上の隙間は合計1.3 mmです。きつければ中止してください。試験片は隙間の確認専用で、本体を支えることはできません。"),
    },
    {
      id: "fit",
      name: t("Set up the iPad and move the event", "本体を載せて予定を変更する"),
      text: t("Set your stand on a dry, level surface away from water, heat and the counter edge. Leave slack in the Lightning cable. For printed feet, face the short lips toward you, centers 112 mm apart. Hold the uncased iPad with both hands and lower its long edge into the slots. The design leans back 16°. Keep supporting it until both feet sit flat, the screen clears the lips and the stand resists slipping or tipping. If unstable, use a sturdy stand instead.",
        "水や熱源、台の端を避け、乾いた水平な場所に置き、Lightningケーブルに余裕を持たせます。印刷した脚は低い突起を手前にして中心間を112 mmに合わせます。ケースを外したiPadを両手で支え、長辺を両方の溝に下ろします。後ろに16°傾く設計です。脚が浮かず、画面に突起がかからず、滑ったり倒れたりしないことを確認するまで手を離さないでください。ぐらつく場合は安定した別のスタンドを使います。"),
      more: t("In the same Google calendar, edit tomorrow’s event from 16:30 to 17:00 (5 PM). After a refresh, check that the iPad shows the new time, a recent sync and no stale-data warning. Then add only events everyone in the kitchen can see.",
        "同じGoogle カレンダーで明日の予定を16:30から17:00に変更します。更新後にiPadで開始時刻が変わり、最終同期が新しく、古いデータの警告がないことを確認します。その後はキッチンで誰に見られてもよい予定だけを追加します。"),
    },
  ];
  const questions = [
    [t("Can I try it without a calendar or a printer?", "カレンダーやプリンターがなくても試せますか？"),
      t("Yes. Unzip the kit and double-click Calendar.html. Switch languages, move the fictional practice from 16:30 to 17:00, then try the long title and empty schedule. This offline sample never changes real events. Both modes keep iPadOS and need no reset or flashing.", "はい。ZIPを解凍してCalendar.htmlをダブルクリックします。言語を切り替え、架空の練習を16:30から17:00に変更し、長い予定名や予定なしの表示も試せます。オフラインのサンプルで実際の予定が変わることはありません。どちらの使い方でもiPadOSの初期化や書き換えは不要です。")],
    [t("Can I use Apple’s Calendar app or iCloud?", "Appleの「カレンダー」やiCloudでも使えますか？"),
      t("The helper reads one Google calendar. It cannot read an iCloud calendar or events stored only on the Mac. If you edit in Apple’s Calendar app, check that the event belongs to the same Google calendar and that the change appears in Google Calendar on the web.", "読み込めるのはGoogle カレンダー1つです。iCloudやMac本体だけに保存した予定は表示されません。Appleの「カレンダー」で変更する場合は、保存先が同じGoogle カレンダーで、ブラウザ版にも反映されていることを確認してください。")],
    [t("Does the Mac have to stay on?", "Macを起動したままにする必要がありますか？"),
      t("Yes for live events. The Mac’s clock and time zone set the dates and times for the next three events over seven days, including today. The display omits descriptions and hides titles marked private or confidential. Event times remain visible. The helper defaults to English. Use --lang ja for Japanese or --lang en for English.", "実際の予定を表示する間は必要です。日付と時刻はMacの時計とタイムゾーンを基準にし、今日を含む7日間の直近3件を表示します。説明文は送らず、非公開や機密扱いの予定名は隠しますが、時刻は見えます。起動時に --lang ja を付けると日本語、--lang en または指定なしで英語になります。")],
    [t("How long does an update take?", "予定はいつ更新されますか？"),
      t("The open page checks the Mac once a minute. The helper checks Google at most once every five minutes while receiving requests. Google may cache changes longer. The film compresses this wait. If the display flags old data or goes offline, confirm times in Google Calendar until the next successful sync.", "開いているページは1分ごとにMacに問い合わせます。Macは要求がある間、最短5分間隔でGoogleに確認します。Google側の反映が遅れることもあります。動画では待ち時間を短縮しています。古いデータやオフラインの警告が出たら、同期が成功するまでGoogle カレンダーで時刻を確かめてください。")],
    [t("Why did my shortcut stop working?", "ホーム画面から開けないときは？"),
      t("Check that the Mac is awake, Terminal is running and both devices are on the same network. The helper generates a new display link each time. To reuse one, keep the Mac’s address and port fixed and launch with --stable each time. Enter the same separate random passphrase of at least 16 characters at the hidden prompt. Save the new shortcut once.", "Macが起動中で、ターミナルが動作し、両端末が同じネットワークにあるか確認します。起動のたびに閲覧用URLは変わります。固定するにはMacのIPアドレスとポートを維持し、毎回 --stable を付けます。非表示の入力欄で専用のランダムな16文字以上の同じパスフレーズを入力し、新しいURLを登録し直してください。")],
    [t("What if the secret address is missing or shared?", "非公開URLがない場合や、漏れた場合は？"),
      t("Some managed Google accounts restrict this option. Keep the calendar private. Use a calendar you control with a secret iCal address or the offline sample. If the feed address leaks, reset that address in Google Calendar and restart the helper. If the display link leaks, stop the helper and restart without --stable to get a new link.", "組織の設定で非公開URLが使えないことがあります。カレンダーは公開せず、自分が管理できる別の非公開カレンダーかサンプルを使います。非公開URLが漏れたらGoogle カレンダーで再発行し、スクリプトを再起動してください。閲覧用URLが漏れたら停止し、--stable を外して起動すると新しいURLになります。")],
    [t("Who made this, and what has been tested?", "誰の作例ですか？ どこまで検証済みですか？"),
      t("Phil (@fhlcreative) inspired Hackshop’s Safari dashboard. Hackshop added the calendar, Mac helper and stand as a digital prototype. We tested simulated events, including a reschedule and an offline feed, with the helper and Chromium. We checked STL volumes and drawing scales digitally. The stand has not been printed or fit-tested. A physical iPad running Safari with a live Google Calendar feed still needs a trial.", "Philさん（@fhlcreative）の作例を参考に、HackshopがSafari用の画面を作り、予定表、Mac用スクリプト、スタンドを追加したデジタル試作です。模擬データで予定変更や通信停止を含むスクリプトとChromiumの表示を確認し、STLの形状と図面の縮尺をデータ上で検証しました。スタンドの印刷や装着、実機のSafariと実際のGoogle カレンダーを組み合わせた検証は未実施です。")],
  ];
  return { steps, questions };
}

const references = [
  ["Identify your iPad", "iPadの機種", "https://support.apple.com/en-us/108043", "https://support.apple.com/ja-jp/108043"],
  ["iPad mini 4 dimensions", "iPad mini 4の寸法", "https://support.apple.com/en-us/112002", "https://support.apple.com/ja-jp/112002"],
  ["iCloud backup", "iCloudバックアップ", "https://support.apple.com/en-us/108366", "https://support.apple.com/ja-jp/108366"],
  ["Erase an iPad", "消去で失われるデータ", "https://support.apple.com/guide/ipad/erase-ipad-ipad8f91b5e3/ipados", "https://support.apple.com/ja-jp/guide/ipad/ipad8f91b5e3/ipados"],
  ["Activation Lock", "アクティベーションロック", "https://support.apple.com/en-us/108794", "https://support.apple.com/ja-jp/108794"],
  ["Safari Home Screen shortcut", "ホーム画面への追加", "https://support.apple.com/guide/ipad/ipad8f1f7a29/ipados", "https://support.apple.com/ja-jp/guide/ipad/ipad8f1f7a29/ipados"],
  ["Google Calendar private feeds", "Google カレンダーの非公開URL", "https://support.google.com/calendar/answer/37648?hl=en", "https://support.google.com/calendar/answer/37648?hl=ja"],
  ["Python for macOS", "macOS版Python（英語）", "https://www.python.org/downloads/macos/"],
];

export function sourcesFor(ja: boolean) {
  return references.map(([en, jp, href, localized]) => [en, jp, (ja && localized) || href]);
}

export const sources = sourcesFor(false);
