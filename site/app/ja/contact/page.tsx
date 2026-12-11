import Link from "next/link";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { ContentContactForm } from "./ContentContactForm";

const title = "お問い合わせ";
const intro = "ご質問、ガイドの訂正、出典の更新、共同での製品設計に関するご相談をお送りください。訂正の場合は該当ページと根拠となる資料を添えていただけると確認しやすくなります。";
export const metadata = japaneseMetadata("/contact", title, intro);
export default function Page() {
  return <ContentPage category="運営窓口" title={title} intro={intro}>
    <ContentSection title="メッセージを書く">
      <p>アカウント、保存した製作計画、投稿したアイデアの削除や、ご自身のデータの写しもここから依頼できます。該当するデータを探せるよう、サインインに使ったメールアドレスをご記入ください。</p>
      <ContentContactForm/>
      <p><Link href="/ja/privacy">送信内容の取り扱いについて</Link></p>
    </ContentSection>
  </ContentPage>;
}
