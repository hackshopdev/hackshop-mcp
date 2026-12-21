import Link from "next/link";
import { NotFoundTracking } from "@/components/NotFoundTracking";
import styles from "@/components/japanese/japanese.module.css";

// notFound() inside a /ja route, including unknown /ja URLs (app/ja/[...rest]).
// The Japanese layout adds the header and footer.
export default function NotFound() {
  return (
    <div className={styles.page}>
      <NotFoundTracking />
      <p className={styles.eyebrow}>404</p>
      <h1>ページが見つかりません</h1>
      <p>お探しのページは見つかりませんでした。ページが移動したか、URL が間違っている可能性があります。</p>
      <ul className={styles.list}>
        <li><Link href="/ja">Hackshop のトップページへ →</Link></li>
        <li><Link href="/ja/uses">作りたいものからプロジェクトを選ぶ →</Link></li>
        <li><Link href="/ja/muse">Muse 対応ボードを見る →</Link></li>
      </ul>
    </div>
  );
}
