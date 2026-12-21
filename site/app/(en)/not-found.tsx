import Link from "next/link";
import { NotFoundTracking } from "@/components/NotFoundTracking";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";

// notFound() inside an English route (an unknown board, device or guide).
// Unmatched URLs use app/global-not-found.tsx. Both send page_not_found.
export default function NotFound() {
  return (
    <main className={ui.page}>
      <NotFoundTracking />
      <SiteHeader />
      <div className={ui.shell}>
        <section className={ui.section} aria-labelledby="not-found">
          <p className={ui.eyebrow}>404</p>
          <h1 id="not-found">Page not found</h1>
          <p className={ui.muted}>The page you asked for isn&apos;t here. It may have moved, or the link may be wrong.</p>
          <ul>
            <li><Link className={ui.linkArrow} href="/uses">Pick a project →</Link></li>
            <li><Link className={ui.linkArrow} href="/muse">Muse boards →</Link></li>
            <li><Link className={ui.linkArrow} href="/">Hackshop home →</Link></li>
          </ul>
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}
