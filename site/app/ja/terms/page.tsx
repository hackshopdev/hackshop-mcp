import Link from "next/link";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import { japaneseMetadata } from "@/lib/japanese/metadata";

const title = "利用規約";
const intro = "hackshop.dev、公開 API、ホスト型 MCP サーバーの利用条件です。hackshop は無料のオープンソースプロジェクトです。機器の組み立てやファームウェアの書き込みは利用者自身の責任で行ってください。";
export const metadata = japaneseMetadata("/terms", title, intro);
export default function Page() {
  return <ContentPage category="サイトの方針" title={title} intro={intro}>
    <p>原文更新日：2026年12月30日 ／ <Link href="/terms">英語の原文</Link> ／ <Link href="/ja/privacy">プライバシーポリシー</Link></p>
    <ContentSection id="what-hackshop-is" title="サービスと本規約の対象"><p>hackshop は AI エージェント用の小型機器を作るための無料サイトとツール群です。ボードを選ぶプランナー、製作・調査ガイド、販売店へのリンク集、公開 API、MCP サーバーを提供します。</p>
      <p><a href="https://github.com/hackshopdev/hackshop-mcp">ソースコード（GitHub）</a>には MIT ライセンスが適用されます。本規約はサイト、API、ホスト型 MCP サーバーの利用を対象とします。「hackshop」「当方」は運営者を、「利用者」は代理で動くエージェントを含むすべての利用者を指します。利用により本規約に同意したものとします。同意しない場合は利用をお控えください。</p></ContentSection>
    <ContentSection id="no-warranty" title="無保証"><p>サービスは現状有姿かつ提供可能な範囲で提供します。選定結果、部品表、手順には誤り、古い情報、抜けがあり得ます。製作の成功、ボードの適合性、サービスの常時稼働を保証しません。</p><p>ガイドは一般情報であり、工学、電気、安全、法律、金融の専門的助言ではありません。重要な判断ではメーカーの資料を確認してください。</p></ContentSection>
    <ContentSection id="hardware-risk" title="ハードウェアと書き込みのリスク"><ul>
      <li>書き込みによりデータが消去されたり、ボードが起動不能になったりすることがあります。工場データには失うと復元できないものがあります。手順でバックアップを求められたら書き込み前に行ってください。</li>
      <li>電池、充電器、電源は過熱することがあります。メーカー推奨部品を使い、新しい製作物を無人で稼働させず、発熱、異臭、発煙を感じたら電源を外してください。</li>
      <li>家庭内のカメラとマイクにはプライバシーへの配慮が必要です。設置場所を選び、周囲の人に知らせてください。</li></ul>
      <p>機器、電源、配線、ご自身と周囲の人の安全は利用者の責任です。</p></ContentSection>
    <ContentSection id="third-parties" title="第三者の製品・販売店・サービス"><p>ボードや部品の製造・販売は他社が行います。販売店、Amazon、eBay などのマーケットプレイス、Meta の Muse サービスと Gadgets SDK には独自の利用条件、保証、方針があり、購入やサービス利用にはそれらが適用されます。例えば Meta の SDK トークンの条件は個人的な非商用利用に限られます。</p><p>明示しない限り、hackshop とこれらの会社に提携関係はありません。各社の製品、サイト、サポートについて当方は責任を負いません。</p></ContentSection>
    <ContentSection id="prices" title="価格と在庫"><p>価格、在庫、送料は過去のある時点で人が確認した目安で、随時変わります。購入時には販売店の決済画面の価格が適用されます。</p></ContentSection>
    <ContentSection id="buying" title="購入と注文の確認"><p>hackshop は機器の販売、代金の受領、注文を行いません。ストアのリンクから販売店自身のサイトへ移動し、そこで決済します。</p><p>AI エージェントは利用者の代理として動きます。当方の指示文は、正確な商品、販売店、総額を示し、“Place this order for $&lt;total&gt; at &lt;seller&gt;?”（この販売店でこの総額の注文をしますか）と尋ね、明確な同意を待つよう求めています。Amazon、eBay など自動決済を認めないサイトではリンクを利用者に渡します。エージェントの動作を確認してください。ご自身または代理のエージェントによる購入は利用者の責任です。</p></ContentSection>
    <ContentSection id="your-content" title="利用者のコンテンツ"><p>保存した製作計画は本人だけが閲覧できます。サインアウト中はブラウザーに残り、サインイン中はアカウントに関連付けて保存します。</p><p>アイデア投稿ページの投稿と任意の表示名は公開されます。投稿の所有権は利用者に残ります。投稿により、hackshop とその運営チャネルで投稿を表示、複製、翻案、共有するための無償・全世界的・非独占的なライセンスを hackshop に許諾します。ガイドやテンプレートへの採用も含まれます。</p><p>投稿した完成作品は、編集部の確認後に公開されます。写真と文章の所有権は利用者に残り、hackshop には上記と同じライセンスを許諾します。自分で撮影した写真、または共有の許可を得た写真だけを投稿してください。</p><p>個人情報、機密情報、他人の私的な情報、共有する権利のないものを投稿しないでください。規約違反の投稿、または当方が有害と考える内容は編集・削除する場合があります。</p></ContentSection>
    <ContentSection id="acceptable-use" title="禁止事項と利用制限"><p>スパムの送信、広告や無意味なアイデアの投稿、サイトに負荷や損害を与えるスクレイピング、大量リクエストやレート制限回避などによる API・MCP エンドポイントの濫用、他人のアカウント・システム・データへの不正アクセスの試み、違法行為や他者への加害を禁じます。</p><p>API、MCP エンドポイント、フォームには利用頻度の制限があります。過負荷を生じさせる通信を遅延または遮断する場合があります。</p></ContentSection>
    <ContentSection id="accounts" title="アカウント"><p>アカウントの作成は任意です。Clerk によるサインインで、端末間の計画同期、買い物リストの自分宛てメール、アイデア投稿ができます。認証情報を安全に保管してください。アカウント内の活動は利用者の責任です。計画は<Link href="/ja/projects">保存した製作計画</Link>で削除でき、アカウントの削除は<Link href="/ja/contact">お問い合わせ</Link>から依頼できます。</p></ContentSection>
    <ContentSection id="termination" title="利用の終了"><p>いつでも利用を終了できます。規約違反がある場合、または他者やサービスを危険にさらす場合、当方はアクセスを停止・終了し、コンテンツを削除することがあります。サービスの一部を変更または終了する場合もあります。</p></ContentSection>
    <ContentSection id="changes" title="規約の変更"><p>規約を更新した際は冒頭の日付を変更します。変更後の継続利用により、新しい規約に同意したものとします。</p></ContentSection>
    <ContentSection id="liability" title="責任の制限"><p>hackshop は無料で提供しています。法律が許す最大限の範囲で、機器の損傷・起動不能、データの消失、ご自身または代理のエージェントによる購入、間接損害や結果的損害について当方は責任を負いません。hackshop に関する請求について当方の責任総額は50米ドルを上限とします。</p><p>地域によってはこれらの制限の一部が適用されません。法令上放棄できない権利を本規約が制限することはありません。</p></ContentSection>
    <ContentSection id="contact" title="お問い合わせ"><Link href="/ja/contact">規約について質問する</Link></ContentSection>
  </ContentPage>;
}
