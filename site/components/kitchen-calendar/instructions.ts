export function instructions(ja: boolean) {
  const t = (en: string, jp: string) => ja ? jp : en;
  const steps = [
    {
      id: "identify",
      name: t("Check the number on the back", "背面の型番を確認する"),
      text: t("Look for an A followed by four digits. A1538 is the Wi-Fi iPad mini 4. A1550 is the Wi-Fi + Cellular version. Both measure 203.2 × 134.8 × 6.1 mm without a case. If your number differs, check Apple’s guide before printing.",
        "背面のAから始まる番号を確認します。iPad mini 4のWi-Fi版はA1538、Wi-Fi + Cellular版はA1550です。ケースを外した本体はどちらも203.2 × 134.8 × 6.1 mmです。別の番号なら、印刷前にAppleの資料で寸法を確認してください。"),
      more: t("On your own iPad, connect to Wi-Fi and install compatible updates. Go to Settings → your name → iCloud → iCloud Backup → Back Up Now. Wait for it to finish and check the last backup time.",
        "自分のiPadをWi-Fiにつないで、対応するアップデートを適用します。「設定」→ 自分の名前 →「iCloud」→「iCloudバックアップ」→「今すぐバックアップを作成」を選び、完了日時を確認します。"),
    },
    {
      id: "mac",
      name: t("Connect one calendar on the Mac", "Macでカレンダーを1つ接続する"),
      text: t("Make a separate Google calendar for events everyone in the kitchen can see. Add a test event this week. In a desktop browser, open Google Calendar → Settings → the calendar’s name → Integrate calendar. Find “Secret address in iCal format”. Keep it private.",
        "家族に見せてもよい予定だけを入れるGoogle カレンダーを1つ作成し、今週のテスト予定を登録します。MacでGoogle カレンダーの「設定」から対象を選び、「カレンダーの統合」で「iCal形式の非公開URL」を確認します。取り扱いに注意してください。"),
      more: t("Install Python 3.11 or newer. Unzip the kit. In Terminal, type cd followed by a space, drag the extracted Kitchen Calendar folder into the window and press Return. Run these commands in order. Replace 192.168.1.8 with the Mac’s private IPv4 address from Wi-Fi settings → Details → TCP/IP.",
        "Python 3.11以降をインストールして、キットを解凍します。ターミナルにcdと半角スペースを入力し、解凍したKitchen CalendarフォルダをドラッグしてReturnを押します。次のコマンドを順番に実行します。192.168.1.8はWi-Fi設定の「詳細」→「TCP/IP」にある自分のMacのプライベートIPv4アドレスに置き換えてください。"),
    },
    {
      id: "safari",
      name: t("Open the display in Safari", "Safariで予定表を開く"),
      text: t("Join the same trusted Wi-Fi network as the Mac. In Safari on the iPad, open the full display link printed by Terminal, including the last slash. Check the test event. Tap Share → Add to Home Screen → Add. Open the shortcut and turn the iPad sideways.",
        "iPadをMacと同じ信頼できるWi-Fiにつなぎ、ターミナルに表示された閲覧用URLを末尾のスラッシュまでSafariに入力します。テスト予定を確認し、「共有」→「ホーム画面に追加」→「追加」をタップします。アイコンから開いて横向きにします。"),
      more: t("Keep both devices awake. Adjust Settings → Display & Brightness → Auto-Lock for the time you need. Anyone who can reach an unlocked iPad can use it. Lock it when you leave and keep other accounts off a shared display.",
        "両方の端末を起動したままにします。「設定」→「画面表示と明るさ」→「自動ロック」で必要な時間を設定します。ロック解除中は誰でも端末を操作できるため、共用機には個人用アカウントを追加せず、離れるときにロックしてください。"),
    },
    {
      id: "print",
      name: t("Test the slot, then print two feet", "溝を試してから脚を2個作る"),
      text: t("Print the PDF on A4 paper in landscape at 100% or Actual Size. Disable Fit to Page. Measure the bar on sheet 2 with a ruler. It should be 50 mm. Only views marked 1∶1 are full size.",
        "PDFをA4横、倍率100%または実際のサイズで印刷します。「用紙に合わせる」はオフにします。2枚目の基準線が50 mmか定規で確認してください。原寸なのは1∶1と記載された図だけです。"),
      more: t("3D print Slot-test.stl first. With the case off, gently try the 7.4 mm slot on the 6.1 mm edge. The nominal gap is 1.3 mm in total. Stop if it binds. The tester only checks clearance. Never use it as a stand.",
        "まずSlot-test.stlを3Dプリントします。ケースを外し、厚さ6.1 mmの縁を7.4 mmの溝にそっと合わせます。設計上の隙間は合計1.3 mmです。きつければ中止してください。試験片は隙間の確認専用で、本体を支えることはできません。"),
    },
    {
      id: "fit",
      name: t("Seat the iPad and move a test event", "本体を載せて予定を変更する"),
      text: t("Stand both feet upright on a dry, level surface with the short lips facing you. Space their centers 112 mm apart. Hold the iPad with both hands and lower its long edge into the slots. The display leans back 16°. Keep supporting it until both feet sit flat, the screen clears the lips and the stand resists slipping or tipping.",
        "乾いた水平な台で、低い突起を手前にして脚を立て、中心間を112 mmに合わせます。両手で支えながらiPadの長辺を両方の溝に下ろします。後ろに16°傾きます。脚が浮かず、画面に突起がかからず、滑ったり倒れたりしないことを確認するまで手を離さないでください。"),
      more: t("Connect the Lightning cable with slack. Keep the display away from water, heat and the counter edge. On your phone, move the test event from 4:30 to 5:00. Check the time and the last sync on the iPad after the next refresh. If the stand rocks or slides, use a stable commercial stand instead.",
        "Lightningケーブルに余裕を持たせ、水や熱源、台の端から離します。スマホでテスト予定を午後4時半から5時に変更し、次の更新後にiPadの予定と同期時刻を確認します。ぐらついたり滑ったりする場合は、安定した市販のスタンドを使ってください。"),
    },
  ];
  const questions = [
    [t("Do I have to erase or flash the iPad?", "初期化や書き換えは必要ですか？"),
      t("No. This design uses Safari on iPadOS. The calendar opens from a Home Screen shortcut. You can also use the kit’s Calendar.html offline with sample events.", "不要です。iPadOSのSafariを使い、ホーム画面から開きます。キットのCalendar.htmlで架空の予定をオフラインで試すこともできます。")],
    [t("Does the Mac have to stay on?", "Macを起動したままにする必要がありますか？"),
      t("Yes for live events. The Mac reads one Google Calendar feed, uses its local time zone and serves the next three events from today through the next six days. It omits descriptions and displays titles marked private or confidential as “Busy”.", "実際の予定を表示する間は必要です。Macの現地時間を使い、1つのGoogle カレンダーから今日を含む7日間の直近3件を表示します。説明文は送らず、非公開や機密扱いの予定名は「Busy」と表示します。")],
    [t("How long does an update take?", "予定はいつ更新されますか？"),
      t("The open page checks the Mac once a minute. The helper checks Google at most once every five minutes while receiving requests. Google may cache changes longer. The film compresses this wait. An offline warning means the displayed times may be stale.", "開いているページは1分ごとにMacに問い合わせます。Macは要求がある間、最短5分間隔でGoogleに確認します。Google側の反映が遅れることもあります。動画では待ち時間を短縮しています。オフラインと表示されたら古い予定の可能性があります。")],
    [t("Why did my shortcut stop working?", "ホーム画面から開けないときは？"),
      t("Check that the Mac is awake, Terminal is running and both devices are on the same network. The helper generates a new display link each time. To reuse one, keep the Mac’s address and port fixed and launch with --stable each time. Use the same separate random passphrase of at least 16 characters. Save the new shortcut once.", "Macが起動中で、ターミナルが動作し、両端末が同じネットワークにあるか確認します。起動のたびに閲覧用URLは変わります。固定するにはMacのIPアドレスとポートを維持し、毎回 --stable を付け、専用のランダムな16文字以上の同じパスフレーズを入力します。新しいURLを登録し直してください。")],
    [t("What if the secret address is missing?", "非公開URLが見当たらないときは？"),
      t("Some managed Google accounts restrict this option. Use a calendar you control that offers the secret iCal address, or try the offline sample. Keep the calendar private. If you expose a feed URL, reset it in Google Calendar and restart the helper.", "組織の設定で非公開URLが使えないことがあります。自分が管理できる別の非公開カレンダーか、オフラインのサンプルを使ってください。URLが漏れたらGoogle カレンダーで再設定し、スクリプトを再起動します。")],
    [t("What has Hackshop tested?", "検証済みの範囲は？"),
      t("We tested the helper and Chromium display with simulated calendar events, including a reschedule and an offline feed. We checked the STL volumes and the scale of the drawings digitally. The stand has not been printed or fit-tested. A physical iPad, Safari and a live Google Calendar feed still need a trial together.", "模擬データで予定変更や通信停止を含むスクリプトとChromiumの表示を確認し、STLの閉じた形状と図面の縮尺をデータ上で検証しました。スタンドの印刷や装着、実機のSafariと実際のGoogle カレンダーを組み合わせた検証は未実施です。")],
  ];
  return { steps, questions };
}

export const sources = [
  ["Identify your iPad", "iPadの機種", "https://support.apple.com/en-us/108043"],
  ["iPad mini 4 dimensions", "iPad mini 4の寸法", "https://support.apple.com/en-us/112002"],
  ["iCloud backup", "iCloudバックアップ", "https://support.apple.com/en-us/108366"],
  ["Erase an iPad", "iPadの消去", "https://support.apple.com/guide/ipad/erase-ipad-ipad8f91b5e3/ipados"],
  ["Activation Lock", "アクティベーションロック", "https://support.apple.com/en-us/108794"],
  ["Safari Home Screen shortcut", "ホーム画面への追加", "https://support.apple.com/guide/ipad/ipad8f1f7a29/ipados"],
  ["Google Calendar private feeds", "Google カレンダーの非公開URL", "https://support.google.com/calendar/answer/37648?hl=en"],
  ["Python for macOS", "macOS版Python", "https://www.python.org/downloads/macos/"],
];
