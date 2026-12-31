import { repo } from "@/lib/sticky-calendar";

/** Commands, shown on the page and repeated in the HowTo data. Keep in step with the firmware README. */
export const commands = {
  sd: "mkdir -p ~/sticky-backup/sd && rsync -a --progress /Volumes/STICKY/ ~/sticky-backup/sd/",
  sdLinux: "mkdir -p ~/sticky-backup/sd && rsync -a --progress /media/$USER/STICKY/ ~/sticky-backup/sd/",
  sdWindows: "robocopy E:\\ $HOME\\sticky-backup\\sd /E /XD \"System Volume Information\" '$RECYCLE.BIN'",
  port: [
    "ls /dev/cu.usbmodem*",
    "PORT=/dev/cu.usbmodem1101",
    "esptool --chip esp32s3 --port $PORT flash-id",
  ].join("\n"),
  flash: [
    "esptool --chip esp32s3 --port $PORT read-flash 0x0 0x2000000 ~/sticky-backup/flash-32mb.bin",
    "ls -l ~/sticky-backup/flash-32mb.bin",
  ].join("\n"),
  restore: "esptool --chip esp32s3 --port $PORT write-flash 0x0 ~/sticky-backup/flash-32mb.bin",
  previewRestore: "rsync -ani ~/sticky-backup/sd/ /Volumes/STICKY/",
  restoreCard: "rsync -a --progress ~/sticky-backup/sd/ /Volumes/STICKY/",
  build: [
    "git clone https://github.com/hackshopdev/hackshop-mcp.git",
    "cd hackshop-mcp/firmware/sticky-calendar",
    "pio run",
  ].join("\n"),
  upload: "pio run -t upload --upload-port $PORT",
  monitor: "pio device monitor --port $PORT -b 115200",
  config: [
    "wifi_ssid = Home Wi-Fi",
    "wifi_password = your Wi-Fi password",
    "ics_url = https://calendar.example.com/replace-with-your-secret-address/basic.ics",
    "timezone = America/Chicago",
  ].join("\n"),
  configJa: [
    "wifi_ssid = Home Wi-Fi",
    "wifi_password = replace with your Wi-Fi password",
    "ics_url = https://calendar.example.com/replace-with-your-secret-address/basic.ics",
    "language = ja",
    "timezone = Asia/Tokyo",
    "clock = 24h",
    "title = 家族の予定",
  ].join("\n"),
};

/** The request to paste into Claude Code. Secrets never go in the chat. */
export function brief(ja: boolean) {
  return ja ? `Seeed reTerminal Sticky（SKU 100056818）を家族カレンダーにしたいです。
${repo} にあるオープンなファームウェアとREADMEを使ってください。

1. リポジトリをcloneしてfirmware/sticky-calendarを開き、何か実行する前にREADME.mdを読んでください。
2. Pythonの仮想環境にPlatformIOとesptoolを入れ、\`pio run\` とホスト用テスト（\`sh test/host/run.sh\`）を実行してください。エラーが出たら止めて見せてください。
3. まずStickyのバックアップを案内してください：microSDのコピー、\`esptool flash-id\`、フラッシュ全体の \`read-flash\`。コマンドは1つずつ示し、私が実行してファイルサイズを確認するまで待ってください。バックアップを確認するまで何も書き込まないでください。
4. config.example.ja.txtからsticky-calendar/config.txtを作るのを手伝ってください。Wi-FiのパスワードとiCalの非公開URLは私がファイルに直接入力します。このチャットに貼るよう求めず、表示・記録・コミットもしないでください。
5. 書き込み（upload）のコマンドは私が自分で実行します。その後、シリアルログ（115200 baud）と画面の読み方を手伝ってください。画面コントローラーの判定などで失敗したら、コードを変える前にログの意味を説明してください。
6. コードの修正が必要なら最小限にとどめ、ホスト用テストとビルドをやり直して、何を変えたか教えてください。`
    : `I have a Seeed reTerminal Sticky (SKU 100056818) and want it to show our family calendar.
Use the open firmware and README at ${repo}.

1. Clone the repository, open firmware/sticky-calendar and read README.md before running anything.
2. Install PlatformIO and esptool in a Python virtual environment, then run \`pio run\` and the host tests (\`sh test/host/run.sh\`). Stop and show me any error.
3. Walk me through backing up the Sticky first: the microSD copy, \`esptool flash-id\` and the full \`read-flash\` backup. Show one command at a time and wait until I have run it and confirmed the file size. Do not write anything to the Sticky until the backup is verified.
4. Help me write sticky-calendar/config.txt from config.example.txt. I will type the Wi-Fi password and the secret iCal address into the file myself. Never ask me to paste them into this chat, and never print, log or commit them.
5. Give me the upload command and I will run it myself. Then help me read the serial log (115200 baud) and the screen. If the panel probe or anything else fails, explain what the log says before changing code.
6. If something needs a code change, make the smallest change, rerun the host tests and the build, and tell me what changed.`;
}

export function instructions(ja: boolean) {
  const t = (en: string, jp: string) => ja ? jp : en;
  const steps = [
    {
      id: "backup",
      name: t("Back up the Sticky first", "最初にStickyをバックアップする"),
      text: t("Flashing replaces Seeed's firmware and its saved settings. Before anything else, turn the Sticky off, take out the microSD card and copy all of it, hidden folders included. The first command is for a Mac, the second for Linux and the third for Windows PowerShell. Replace STICKY with the card's name, or E: with its drive letter.",
        "書き込むとSeeedのファームウェアと保存済みの設定が置き換わります。何よりも先に、Stickyの電源を切ってmicroSDカードを取り出し、隠しフォルダも含めて全体をコピーします。コマンドは上から順にMac用、Linux用、Windows PowerShell用です。STICKYはカード名に、E:はカードのドライブ文字に置き換えてください。"),
      more: t("Put the card back, connect USB-C and hold Power until the screen wakes. The commands use a Mac port name. On Linux it looks like /dev/ttyACM0. On Windows it is a COM port listed in Device Manager. In PowerShell, type the port (for example COM5) in place of $PORT, and write $HOME\\sticky-backup\\flash-32mb.bin in place of ~/sticky-backup/flash-32mb.bin. With ~, the read can fail at the very end because the file can't be saved. Check the size with (Get-Item $HOME\\sticky-backup\\flash-32mb.bin).Length. Find the port and check that esptool can reach the chip. Note the detected flash size: units seen so far report 32MB. Then read the whole flash. It takes about 50 minutes at the default speed; faster rates have been reported to stop partway. The file must be 33,554,432 bytes (use 0x1000000 and expect 16,777,216 bytes if flash-id says 16MB). If esptool can't connect after re-plugging, stop here: there is no documented button combination.",
        "カードを戻してUSB-Cでつなぎ、画面が点くまで電源ボタンを長押しします。コマンドのポート名はMacの例です。Linuxでは/dev/ttyACM0のような名前、WindowsではデバイスマネージャーにCOMポートとして出ます。PowerShellでは$PORTの代わりにポート名（例：COM5）を、~/sticky-backup/flash-32mb.binの代わりに$HOME\\sticky-backup\\flash-32mb.binを入力します。~のままだと、読み出しの最後に保存できず失敗することがあります。サイズは(Get-Item $HOME\\sticky-backup\\flash-32mb.bin).Lengthで確認します。ポートを確認し、esptoolがチップに接続できるか調べます。表示されたフラッシュ容量を控えてください（これまでの個体は32MB）。続けてフラッシュ全体を読み出します。標準の速度で約50分かかり、速度を上げると途中で止まる報告があります。ファイルは33,554,432バイトになるはずです（16MBなら0x1000000を指定し、16,777,216バイト）。差し直してもesptoolが接続できない場合はここで中止してください。ボタン操作による方法は公開されていません。"),
    },
    {
      id: "panel",
      name: t("Know which screen you have", "画面のコントローラーを確認する"),
      text: t("Seeed changed the Sticky's display controller from SSD1677 to SSD2677 in notice PCN20261111-001 (11 November 2026). Both drive the same 800 × 480 black-and-white panel. The firmware supports both: it asks the controller for its ID on two pins, falls back to the BUSY line, and tries the other driver if the first never gets ready.",
        "Seeedは変更通知PCN20261111-001（2026年11月11日）で、Stickyの表示コントローラーをSSD1677からSSD2677に変えました。どちらも同じ800 × 480の白黒パネルを動かします。このファームウェアは両方に対応し、2本の信号線でコントローラーのIDを読み、読めなければBUSY信号で判断し、最初のドライバーで準備完了にならなければもう一方を試します。"),
      more: t("The serial log prints the result, for example “[panel] 0x70 read: MISO 0x07”. 0x07 means SSD2677. If neither driver works, the screen stays as it was, the buzzer beeps three times and sticky-calendar/status.txt on the card says why. You can force one with panel = ssd1677 or panel = ssd2677.",
        "判定結果はシリアルログに「[panel] 0x70 read: MISO 0x07」のように出ます。0x07はSSD2677です。どちらでも動かない場合、画面はそのままでブザーが3回鳴り、カードのsticky-calendar/status.txtに理由が書かれます。設定でpanel = ssd1677またはpanel = ssd2677を指定して固定することもできます。"),
    },
    {
      id: "calendar",
      name: t("Copy your calendar's secret address", "カレンダーの非公開URLを用意する"),
      text: t("Make or pick a calendar with only the events the family should see. In Google Calendar on a computer, open Settings → the calendar's name → Integrate calendar → Secret address in iCal format. Other services that give an https or webcal iCal link also work. You can add up to three.",
        "家族に見せてよい予定だけのカレンダーを用意します。パソコンのGoogle カレンダーで「設定」→ カレンダー名 →「カレンダーの統合」→「iCal形式の非公開URL」を開きます。httpsまたはwebcalのiCalリンクを出せる他のサービスも使えます。最大3つまで追加できます。"),
      more: t("Treat this address as a password. Anyone who has it can read every event for as long as the link works, without signing in.",
        "このURLはパスワードと同じように扱ってください。知っている人は誰でも、ログインせずにリンクが有効な間すべての予定を読めます。"),
    },
    {
      id: "config",
      name: t("Write the settings file", "設定ファイルを書く"),
      text: t("Download the template and save it on the card as sticky-calendar/config.txt. Fill in your 2.4 GHz Wi-Fi network, the secret address and your time zone, such as America/Chicago, Europe/London or Asia/Tokyo.",
        "日本語テンプレートは東京時間・24時間表示です。2.4 GHzのWi-Fi名とパスワード、iCalの非公開URLを手元で書き換え、UTF-8のテキストでカードのsticky-calendar/config.txtに保存します。日本以外で使う場合はtimezoneも変更します。"),
      more: t("Optional lines set the title, the number of days (1 to 7), minutes between updates (10 to 1440), 24-hour times, rotate = 180 and the panel type.",
        "必要に応じて、見出し、表示日数（1〜7）、更新間隔（10〜1440分）、24時間表示、rotate = 180、画面の種類も指定できます。"),
    },
    {
      id: "flash",
      name: t("Build and flash with Claude Code", "Claude Codeと一緒にビルドして書き込む"),
      text: t("Paste the request above into Claude Code, or run the commands yourself. PlatformIO downloads the ESP32-S3 toolchain the first time.",
        "上の依頼文をClaude Codeに貼り付けるか、自分でコマンドを実行します。初回はPlatformIOがESP32-S3用のツールを取得します。"),
      more: t("Run the upload command yourself, after the backup is checked. The monitor shows each step: panel probe, card, Wi-Fi, time sync and download.",
        "書き込み（upload）はバックアップを確認してから自分で実行してください。モニターに、画面の判定、カード、Wi-Fi、時刻合わせ、ダウンロードの各段階が表示されます。"),
    },
    {
      id: "use",
      name: t("First start and everyday use", "初回の起動と普段の使い方"),
      text: t("The Sticky downloads your calendars, draws today and the next days, then sleeps. Any button refreshes now. It also wakes every 30 minutes and just after midnight. Hold Power for 3 seconds to turn the calendar off.",
        "Stickyはカレンダーを取得し、今日と数日先の予定を描いてからスリープします。どのボタンを押しても今すぐ更新します。30分ごとと深夜0時過ぎにも自動で起きます。電源ボタンを3秒押すと止まります。"),
      more: t("Use a test event first. Move it by 30 minutes, refresh and check the time. Offline or Partial means the screen may omit events or show a saved copy. Check Wi-Fi and the feed settings. A changed link needs a successful download before it works offline.",
        "最初は架空の「お迎え」を16時半から17時に変更し、更新して確認します。OfflineかPartialが出たら一部の予定が古いか表示されていません。Wi-Fiと設定を確認します。URLを変更した場合は、再取得が成功するまで以前のURLの予定を使いません。"),
    },
    {
      id: "restore",
      name: t("Go back to Seeed's firmware", "Seeedのファームウェアに戻す"),
      text: t("Only restore an image you verified for this exact unit. Save any newer data first. Confirm the serial port and backup size before overwriting flash. For the card, use a spare FAT32 card or back up the current one separately. The commands below use a Mac volume named STICKY.",
        "この個体から読み出し、容量を確認したバックアップだけを使います。新しいデータは先に別の場所に保存し、ポート名とファイルサイズを再確認します。カードは予備のFAT32カードを使うか、現在の内容を別に保存してください。下の例はカード名がSTICKYの場合のMac用です。"),
      more: t("Seeed also publishes its factory firmware on the Sticky site.",
        "SeeedもStickyのサイトで出荷時のファームウェアを公開しています。"),
    },
  ];
  const questions: Array<[string, string]> = [
    [t("Is this a Muse board?", "Museに対応していますか？"),
      t("Yes, but Meta marks its Sticky support as experimental, and it is a separate firmware. The calendar firmware on this page isn't Muse: it talks to your calendar directly and doesn't need an assistant. The Sticky runs one or the other. Claude Code helps you build and flash it.",
        "はい。ただしMetaはStickyへの対応を実験段階としており、別のファームウェアが必要です。このページのカレンダー用ファームウェアはMuseではなく、カレンダーと直接通信するためアシスタントは不要です。Stickyで動かせるのはどちらか一方です。ビルドと書き込みをClaude Codeが手伝います。")],
    [t("Which calendars work?", "どのカレンダーが使えますか？"),
      t("Any service that gives you an iCal (.ics) address over https or webcal, such as Google Calendar's secret address. The parser handles all-day and timed events, time zones, repeating events (daily, weekly, monthly, yearly, with exceptions and moved instances) and cancelled events. Rare rules such as “the last weekday of the month” show only their first date, and the footer says so.",
        "httpsまたはwebcalのiCal（.ics）アドレスを出せるサービスなら使えます。Google カレンダーの非公開URLなどです。終日・時刻指定の予定、タイムゾーン、繰り返し（毎日・毎週・毎月・毎年、例外や移動した回を含む）、キャンセルに対応します。「月の最終平日」のような珍しい規則は最初の日付だけを表示し、画面下部にその旨を表示します。")],
    [t("Can it show Japanese event names?", "日本語の予定名は表示できますか？"),
      t("Yes. The software preview supports kana and all 6,355 level 1 and 2 kanji in JIS X 0208. Some rare characters and emoji show as “?”. Set language = ja for Japanese dates and labels. Diagnostics and “Busy” stay in English. Try your event names with a test calendar first.",
        "はい。PC上の描画で、かなとJIS X 0208の第1・第2水準の漢字6,355字に対応しています。一部の珍しい漢字や絵文字は「?」になります。language = jaで曜日や日付も日本語になります。エラー表示と「Busy」は英語です。まずテスト用の予定で文字を確認してください。")],
    [t("What stays on the card?", "カードには何が残りますか？"),
      t("The settings and downloaded feeds are unencrypted. A card or its backup can contain Wi-Fi credentials, calendar links and event details, including older copies. Keep both private. The display replaces titles explicitly marked PRIVATE or CONFIDENTIAL with “Busy”. Use a separate calendar for events you want to share.",
        "設定と取得した予定は暗号化されずに残ります。カードとバックアップには、Wi-Fiのパスワード、非公開URL、古い予定の詳細も含まれます。他人に渡さないでください。PRIVATEまたはCONFIDENTIAL指定の予定名は画面上で「Busy」になります。家族に見せたい予定だけのカレンダーを用意しましょう。")],
    [t("I don't want to flash anything. What can I use instead?", "書き換えずに使う方法は？"),
      t("Keep Seeed's factory firmware. It has its own apps, including a clock, notes, a to-do list, weather and an image viewer, but no calendar feed. Hackshop's E1001 build is the main fridge calendar, with a larger 7.5-inch screen.",
        "Seeedの出荷時ファームウェアをそのまま使えます。時計、メモ、ToDo、天気、画像表示などのアプリがありますが、カレンダーの取り込みはありません。冷蔵庫用の家族カレンダーとしては、7.5インチ画面のE1001がHackshopのおすすめです。")],
    [t("How long does the battery last?", "電池はどのくらい持ちますか？"),
      t("Unknown. The firmware turns off the screen, card and Wi-Fi between updates and sleeps, but Hackshop hasn't measured the current. A longer refresh interval will help.",
        "未測定です。更新の合間は画面、カード、Wi-Fiの電源を切ってスリープしますが、消費電流はまだ測っていません。更新間隔を長くすると持ちが良くなります。")],
    [t("What has Hackshop tested?", "検証済みの範囲は？"),
      t("The firmware compiles for the ESP32-S3 with PlatformIO. Host tests cover calendar parsing, time zones, privacy, saved feeds, settings and layout. The firmware drew this example on a computer using invented events. Hackshop has not yet run it on a physical Sticky. The panel sequences and pin map come from Seeed's library and the Sticky CrossNext project, which ran on real units; orientation, sleep current and both panel revisions on real hardware are unconfirmed.",
        "PlatformIOでESP32-S3向けにビルドできることと、カレンダー解析、タイムゾーン、予定名の非表示、保存データ、設定、レイアウトのテストに合格することを確認しました。このページの画像は、ファームウェアのレイアウト処理をPC上で架空の予定を使って描いたものです。Hackshopは実機のStickyではまだ動かしていません。画面の制御手順とピン配置はSeeedのライブラリと、実機で動いたSticky CrossNextに基づいています。実機での向き、スリープ時の電流、両方の画面での動作は未確認です。")],
  ];
  return { steps, questions };
}

export const sources = [
  ["Seeed product page and price", "Seeedの製品ページと価格", "https://www.seeedstudio.com/reTerminal-Sticky-p-6861.html"],
  ["Display controller change notice (PCN)", "画面コントローラーの変更通知（PCN）", "https://files.seeedstudio.com/wiki/reterminal_sticky/res/PCN-100056818_reTerminal_Sticky_v1.0.pdf"],
  ["Seeed hardware overview", "Seeedのハードウェア概要", "https://www.seeedstudio.com/sticky/docs/en/device-guide/hardware-overview"],
  ["Seeed Arduino guide", "SeeedのArduinoガイド", "https://www.seeedstudio.com/sticky/docs/en/device-guide/arduino-basics/"],
  ["Seeed factory firmware", "Seeedの出荷時ファームウェア", "https://www.seeedstudio.com/sticky/playground/official-firmware/"],
  ["Seeed_GFX2 display library", "Seeed_GFX2（表示ライブラリ）", "https://github.com/Seeed-Studio/Seeed_GFX2"],
  ["Sticky CrossNext backup guide", "Sticky CrossNextのバックアップ手順", "https://github.com/jahirfiquitiva/sticky-crossnext/blob/v2.1.0-sticky.2/docs/flashing-sticky.md"],
  ["Google Calendar secret address", "Google カレンダーの非公開URL", "https://support.google.com/calendar/answer/37648?hl=en"],
  ["iCalendar standard (RFC 5545)", "iCalendarの規格（RFC 5545）", "https://www.rfc-editor.org/rfc/rfc5545"],
];
