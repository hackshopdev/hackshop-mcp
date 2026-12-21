import Link from "next/link";
import { NotFoundTracking } from "@/components/NotFoundTracking";
import styles from "@/components/japanese/japanese.module.css";

// notFound() inside a /ja route. The Japanese layout adds the header and footer.
export default function NotFound() {
  return (
    <div className={styles.page}>
      <NotFoundTracking />
      <p className={styles.eyebrow}>404</p>
      <h1>ページが見つかりません</h1>
      <p>お探しのページは移動したか、リンクが間違っている可能性があります。</p>
      <ul className={styles.list}>
        <li><Link href="/ja/uses">プロジェクトを選ぶ →</Link></li>
        <li><Link href="/ja/muse">Muse ボード →</Link></li>
        <li><Link href="/ja">Hackshop トップページ →</Link></li>
      </ul>
    </div>
  );
}
