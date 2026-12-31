# キッチンカレンダー · iPad mini 4の製作プラン

> この古いiPadで家族の予定を表示できる？ 型番はA1538。卓上スタンドも作りたい。

**最初にiPadを確認します。** iPadOSはそのまま使います。背面の[型番](https://support.apple.com/ja-jp/108043)がA1538ならWi-Fi版、A1550ならWi-Fi + Cellular版です。型番が違う場合は、その機種に合うスタンドを使ってください。アップデートの前にバックアップの完了日時とアカウントの復旧方法を確認します。

**2つのURLはどちらも非公開にします。** MacがGoogle カレンダーを1つ読み込み、iPadには別の閲覧用URLで表示します。暗号化されていないHTTPを使うので、同じネットワークで閲覧用URLを知る人は予定を読めます。信頼できる自宅のWi-Fiだけで使い、ポート転送はしないでください。どちらのURLもチャット、コマンド、スクリーンショット、共有ファイルには残さないでください。

## 予定が変わるところまで試す

1. [キットのZIP](https://www.hackshop.dev/kitchen-calendar/Kitchen-Calendar.zip)を丸ごと解凍し、`Start-Here.ja.html` を開きます。`Calendar.html`、`display.py`、`requirements.txt` は同じフォルダに置きます。英語の `Start Here.html` ではオフラインで3Dモデルを確認できます。
2. `Calendar.html` をダブルクリックして架空の予定を表示します。日本語に切り替え、「練習を17時に変更」を押すと16:30から17:00に変わります。「長い予定名」「予定なし」も試せます。アカウントもプリンターも不要です。
3. 実際に接続するときは、Google カレンダーで別のカレンダーを作り、Macの現地時間で明日の16:30に、見られてもよい予定を1件だけ入れます。[Google カレンダーの設定](https://support.google.com/calendar/answer/37648?hl=ja)で「マイカレンダーの設定」→ 作ったカレンダー名 →「カレンダーの統合」→「iCal 形式の非公開 URL」と進みます。iCloudの予定は直接読み込めません。
4. キットの手順でPython 3.11以降の環境を準備します。`python3 display.py --lan 192.168.1.8 --lang ja` のIPアドレスを、使っているMacのWi-FiのプライベートIPv4アドレスに置き換えて実行します。英語は `--lang en` または指定なしです。非公開URLはターミナルで入力を求められたときにだけ貼り付けます。入力内容は表示されません。ターミナルを開いたままMacのスリープを防ぎます。
5. 同じWi-FiにつないだiPadのSafariに、ターミナルに出た**閲覧用URL**を末尾のスラッシュまで入力します。明日の予定を確認して「共有」→「ホーム画面に追加」→「追加」を選びます。同じGoogle カレンダーでその予定を16:30から17:00に変更し、iPadの表示が変わり、最終同期が新しく、古いデータの警告がないことを確認します。

表示はMacの時計を基準に、今日を含む7日間の直近3件です。画面を開いている間は1分ごとにMacに、Macは最短5分間隔でGoogleに問い合わせます。反映に時間がかかる場合や古いデータの警告が出た場合はGoogle カレンダーで確かめます。停止はControl-Cです。起動するたびに閲覧用URLが変わります。固定するには、IPアドレスとポートを変えず、毎回 `--stable` を付けて専用のランダムな16文字以上の同じパスフレーズを入力します。

## スタンドを作る場合だけ

安定したスタンドがあれば印刷は不要です。英語の `Print/Kitchen-Calendar-Plans.pdf` の表題はA1538ですが、A1550も[ケースなしの外形寸法](https://support.apple.com/ja-jp/112002)は同じです。A4横、実際のサイズで印刷し、2枚目の基準線が50 mmか確認します。`Print/Slot-test.stl` は隙間の確認専用です。きつければ中止します。`Print/Kitchen-foot-print-twice.stl` を2個出力し、低い突起を手前に、中心間を112 mmにして立てます。水や熱源、台の端から離れた乾いた水平な場所で、安定を確認するまで両手で本体を支えてください。

## AIへの依頼文（読み取り専用）

> [Hackshop MCP](https://www.hackshop.dev/mcp) で `hackshop://reverse-engineering/ipad-mini-4-browser-dashboard` を読むか、`find_reverse_engineering_examples({"query":"A1538"})` の型番を手元の機種に合わせて検索してください。まずバックアップ、復旧、安全に関する注意点をまとめ、対応機種かどうかと、次に私が確認することを教えてください。非公開URLや認証情報は求めず、端末の変更、初期化、書き換え、ファイルのアップロード、購入はしないでください。

[Philさん（@fhlcreative）](https://x.com/fhlcreative/status/2131134259947581730)の作例を参考に、Hackshopが[Safariの時計とショートカット](https://www.hackshop.dev/ja/reverse-engineering/ipad-mini-4-browser-dashboard)を作り、今回の予定表、Mac用スクリプト、スタンドを追加しました。[デジタル試作](https://www.hackshop.dev/ja/displays/kitchen-calendar)の動画はCGで、サンプルの予定は架空です。スタンドの装着と、実機のSafariで実際のGoogle カレンダーを表示する一連の動作は未検証です。MITライセンスの条件はキットの `LICENSE` をご覧ください。
