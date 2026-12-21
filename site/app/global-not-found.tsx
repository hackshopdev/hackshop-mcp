import type { Metadata } from "next";
import Link from "next/link";
import { SiteDocument } from "@/components/SiteDocument";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { NotFoundTracking } from "@/components/NotFoundTracking";
import ui from "@/components/ui.module.css";

export const metadata: Metadata = { title: "Page not found | Hackshop", robots: { index: false } };

// Unmatched URLs have no language layout, so this page brings its own
// document (SiteDocument: globals.css + auth provider for the header) and the
// site header and footer. Next still answers it with a 404 status.
export default function GlobalNotFound() {
  return (
    <SiteDocument lang="en">
      <main className={ui.page}>
        <NotFoundTracking />
        <SiteHeader />
        <div className={ui.shell}>
          <section className={ui.section} aria-labelledby="not-found">
            <p className={ui.eyebrow}>404</p>
            <h1 id="not-found">Page not found</h1>
            <p className={ui.muted}>The page you asked for isn&apos;t here. It may have moved, or the link may be wrong.</p>
            <ul>
              <li><Link className={ui.linkArrow} href="/">Hackshop home →</Link></li>
              <li><Link className={ui.linkArrow} href="/uses">Put your AI on something: use cases →</Link></li>
              <li><Link className={ui.linkArrow} href="/muse">Muse boards →</Link></li>
            </ul>
            <p lang="ja" className={ui.muted}>
              ページが見つかりません。<Link className={ui.linkArrow} href="/ja">日本語のトップページへ →</Link>
            </p>
          </section>
        </div>
        <SiteFooter />
      </main>
    </SiteDocument>
  );
}
