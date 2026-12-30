import Link from "next/link";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import { japaneseMetadata } from "@/lib/japanese/metadata";

const title = "プライバシーポリシー";
const intro = "hackshop.dev の運営者は hackshop です。ここでは収集する情報、その目的、処理を委託するサービス、およびご自身のデータについて選べることを説明します。";
export const metadata = japaneseMetadata("/privacy", title, intro);
export default function Page() {
  return <ContentPage category="サイトの方針" title={title} intro={intro}>
    <p>原文更新日：2026年12月30日 ／ <Link href="/privacy">英語の原文</Link> ／ <Link href="/ja/terms">利用規約</Link></p>
    <ContentSection id="summary" title="利用にあたって">
      <p>アカウントなしでも利用できます。アクセス解析では訪問やクリックを数えますが、アイデアの本文は含めません。保存した製作計画は本人だけが閲覧でき、アイデア投稿ページへの投稿と、承認されたキットは公開されます。ホスト型 MCP は公開フィードのために各プランの結果を匿名で記録しますが、アイデアの本文は含めません。hackshop は利用者のデータを販売せず、広告も掲載しません。</p>
    </ContentSection>
    <ContentSection id="what-we-collect" title="収集する情報と目的">
      <h3>アクセス解析</h3><p>Google Analytics と PostHog で訪問、プランナーの利用、製作の開始、エージェントへの指示文のコピーなどを数えます。含まれるのは件数、所要時間、使ったボタン、ページなどのメタデータです。アイデア、制約条件、手持ち機材の内容は含みません。PostHog はページビューと不具合修正用の基本的なエラー報告も記録します。</p>
      <p>Google Analytics は IP 匿名化を使用し、広告のパーソナライズと Google シグナルを無効にしています。ブラウザーが Do Not Track を送信すると Google Analytics は動作しません。</p>
      <h3>エージェントと API の通信</h3><p>ホスト型 MCP では既知のツール名、実行時間、成否、引数が空だったかを記録します。ツールの呼び出し回数は、ツール別と、認識できたクライアント別（「Claude」「Cursor」「ボット」など）に 1 日単位で集計します。入力の検証に失敗した場合はエラーの分類、スキーマで定義したフィールド名と既知の別名を集計します。検索結果の区分や、拒否されたリクエストの HTTP ステータス、認識済みのプロトコルメソッド、クライアント種別、定義済みの理由も集計します。入力値は分析データに含めません。</p><p>ホスト型 MCP（/mcp）は、公開フィード（<Link href="/kits">/kits</Link>）に表示するため、各プランの結果（選ばれたボードと、サイズ・操作方法・センサー・予算の選択）を匿名で記録します。アイデアの本文や入力した文章は記録しません。</p><p><code>/llms.txt</code>、<code>/agents.md</code>、<code>/.well-known/</code> 以下のファイルへのアクセス、API と MCP エンドポイントへの呼び出しは、日ごとに変わる匿名のハッシュ ID と「ブラウザー」「スクリプト」などの大まかな種別で集計します。解析データには生の IP アドレスを保存しません。</p>
      <h3>任意のアカウントと保存済みの製作計画</h3><p>サインインは Clerk が処理し、メールアドレスと認証情報を保持します。アカウントは製作計画の同期、依頼された買い物リストの送信、投稿と投票の関連付けに使います。</p>
      <p>サインアウト中の計画はブラウザーのローカルストレージだけに保存され、hackshop には届きません。サインイン中はタイトル、アイデア、ボード、進捗、チェックリスト、部品の状態、メモをアカウントに関連付けて Supabase に保存します。閲覧できるのは本人だけです。</p>
      <h3>機器の評価と提案</h3><p>ご自身の評価を更新できるように、点数と任意のレビューをアカウント ID に関連付けて Supabase に保存します。点数、本文、日付は公開され、アカウント ID は非公開です。機器の提案は型番、理由、資料のリンクを編集部が確認します。削除は<Link href="/ja/contact">お問い合わせ</Link>から依頼できます。</p>
      <h3>公開アイデアと投票</h3><p>サインインするとアイデアを投稿し、各案に1人1票を投じられます。アイデア、任意の表示名、アカウント ID、投票を保存します。アイデアと表示名は誰でも閲覧できます。アカウント ID とメールアドレスは表示しません。</p>
      <h3>キット</h3><p>サインインすると、プロジェクトを説明する kit.md を<Link href="/kits">キット</Link>ページで共有できます。キット、キット内の作者名（任意）、アカウント ID を保存します。公開前に鍵や個人情報がないか確認し、審査します。公開後はキットと作者名を誰でも閲覧できます。アカウント ID とメールアドレスは表示しません。</p>
      <h3>メール</h3><p>お問い合わせの本文と任意で入力した名前・メールアドレスを Resend 経由で運営の受信箱へ送り、その受信箱だけに保管します。買い物リストを依頼された場合も Resend を使い、アカウントの確認済みアドレスに限り送信します。</p>
      <h3>製作リマインダー（任意）</h3><p>保存した工作でリマインダーを登録すると、メールアドレス、言語、ボード、チェック済みの工程、工作のランダムな ID を Supabase に保存します。最初に確認メールを1通送り、確認後に最大3回のリマインダーを Resend 経由で送信します。工作名、アイデア、メモは一緒に保存せず、アドレスをほかの目的に使いません。どのメールからも配信を停止できます。</p>
      <h3>ハードウェア検索と Muse プランナー</h3><p>ハードウェア検索に入力した内容は、提案作成のため Anthropic の Claude API に送ります。図を依頼した場合は OpenAI の画像 API にリクエストを送ります。hackshop はそこで入力した内容を保存しません。Muse プランナーは自社サーバーで動作し、アイデアを AI サービスへ送りません。</p>
      <h3>npm パッケージ</h3><p>ローカルで動く hackshop-mcp は匿名の利用統計を送信します。項目はツール名、所要時間、成否、エラーの分類、バージョン、MCP クライアント名、OS、Node バージョン、ランダムなインストール ID です。ツール入力、アイデア、結果、キーは送りません。<code>HACKSHOP_TELEMETRY=0</code> または <code>DO_NOT_TRACK=1</code> で停止できます。</p>
      <h3>サーバーログ</h3><p>ホスティング事業者はセキュリティとデバッグのため、IP アドレス、ページ、時刻などの通常のリクエストログを短期間保管します。</p>
    </ContentSection>
    <ContentSection id="processors" title="データ処理の委託先"><ul>
      <li>Vercel：サイト、API、MCP エンドポイントのホスティング。</li>
      <li>Clerk：サインインとアカウント。Supabase：サインイン利用者の製作計画、製作リマインダー、アイデアと投票、キット、匿名のプラン記録。</li>
      <li>Resend：お問い合わせ、買い物リスト、製作リマインダーのメール。</li>
      <li>Google Analytics、PostHog：アクセス解析。</li>
      <li>Anthropic、OpenAI：ハードウェア検索の提案または図の生成に限って使用。</li>
    </ul></ContentSection>
    <ContentSection id="cookies" title="Cookie とローカルストレージ"><p>ローカルストレージに製作計画と手持ち機材を保存します。Google Analytics と PostHog は Cookie などのストレージで再訪問を識別し、Clerk は Cookie でサインイン状態を保ちます。広告用 Cookie は使いません。</p></ContentSection>
    <ContentSection id="retention" title="保存期間"><ul>
      <li>保存済みの製作計画は、ご自身で削除するかアカウント削除を依頼するまで保管します。</li>
      <li>リマインダーの登録アドレスは、未確認の場合は7日後、確認済みの場合は最後のお知らせ、完成、配信停止のいずれかから30日後に削除します。</li>
      <li>アイデアと投票は、ご本人が削除を依頼するか運営が削除するまで残ります。</li>
      <li>キットは、ご本人が削除を依頼するか運営が非公開にするまで残ります。匿名のプラン記録は最長90日間表示します。</li>
      <li>お問い合わせは必要な期間だけ受信箱に保管します。解析データの保存期間は各解析事業者の保持設定に従います。</li>
      <li>ブラウザー内のデータは、ご自身で削除するかブラウザーのストレージを消去するまで残ります。</li>
    </ul></ContentSection>
    <ContentSection id="choices" title="ご自身で選べること"><p><Link href="/ja/projects">保存した製作計画</Link>から個別に削除できます。このブラウザーだけの保存内容はサイトデータの消去でも削除できます。解析を避けるには Do Not Track またはブロッカーを利用できます。npm の統計は <code>HACKSHOP_TELEMETRY=0</code> で停止できます。</p>
      <p>アカウント、製作計画、投稿したアイデアやキットの削除や、データの写しは<Link href="/ja/contact">お問い合わせ</Link>から依頼できます。</p></ContentSection>
    <ContentSection id="children" title="お子さまの情報"><p>13歳未満のお子さまを対象としておらず、その情報を意図して収集しません。お子さまが個人情報を送ったと思われる場合はご連絡ください。削除します。</p></ContentSection>
    <ContentSection id="changes" title="方針の変更"><p>この方針を更新する場合は、ページ冒頭の日付を変更します。</p></ContentSection>
    <ContentSection id="contact" title="お問い合わせ"><Link href="/ja/contact">データに関するご質問・ご依頼</Link></ContentSection>
  </ContentPage>;
}
