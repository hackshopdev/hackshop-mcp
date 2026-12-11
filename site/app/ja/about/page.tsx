import Link from "next/link";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import styles from "@/components/japanese/japanese.module.css";

const title = "hackshop について";
const intro = "hackshop は、人と AI エージェントが小さな実物のガジェットを作るための無料のツールです。hackshop チームが開発・運営しています。";
export const metadata = japaneseMetadata("/about", title, intro);

export default function Page() {
  return <ContentPage category="運営情報" title={title} intro={intro}>
    <ContentSection id="what" title="アイデアから部品と製作計画へ">
      <p>プランナーに使い道を伝えると、対応するボードの候補、販売店へのリンク付き部品表、製作手順、コーディングエージェントに渡せる指示書をまとめます。最初の対応プラットフォームは Meta の Muse Gadgets SDK です。</p>
      <Link className={styles.primary} href="/ja/muse">Muse の製作計画を立てる</Link>
    </ContentSection>
    <ContentSection id="guides" title="ガイドの作り方">
      <p>ボードの仕様はメーカー資料と Muse Gadgets SDK に基づきます。製作手順やガイドには根拠となる資料を添え、前提や確認できていない点を明記します。</p>
      <Link href="/ja/resources">製作ガイドを読む</Link>
    </ContentSection>
    <ContentSection id="money" title="コードの公開と運営資金">
      <p>コードは MIT ライセンスで公開しています。hackshop はハードウェアの販売や注文を行いません。販売店へのリンクがアフィリエイトリンクの場合はストアのページに表示します。紹介料の有無はボードの選定に影響しません。</p>
      <a href="https://github.com/hackshopdev/hackshop-mcp">GitHub でソースコードを見る（原文）</a>
    </ContentSection>
    <ContentSection id="contact" title="ご意見・訂正"><p>誤りのご指摘やアイデアは<Link href="/ja/contact">お問い合わせ</Link>からお送りください。</p>
      <p><Link href="/ja/privacy">プライバシーポリシー</Link> ／ <Link href="/ja/terms">利用規約</Link> ／ <Link href="/about">英語の原文</Link></p>
      <p>原文更新日：2026年10月5日</p>
    </ContentSection>
  </ContentPage>;
}
