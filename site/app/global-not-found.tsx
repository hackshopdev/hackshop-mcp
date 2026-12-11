import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Page not found | Hackshop" };

// Unmatched URLs have no language layout. Label both routes back to the site.
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main>
          <h1>404 · Page not found</h1>
          <p><a href="/">Return to Hackshop</a></p>
          <p lang="ja">ページが見つかりません。<a href="/ja">日本語のトップページへ</a></p>
        </main>
      </body>
    </html>
  );
}
