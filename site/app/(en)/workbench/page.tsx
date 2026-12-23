import Link from "next/link";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import s from "@/components/workbench/workbench.module.css";
import { pageMetadata } from "@/lib/page-metadata";
import { jsonForScript, SEO_SITE_URL } from "@/lib/seo-schema";
import { KITS, kitPath, posterUrl } from "@/lib/workbench";
import { buildCost, formatMinutes, PRINTERS, usd } from "@/lib/workbench/cost";

export const metadata = pageMetadata(
  "3D workbench: take printable kits apart before you build · Hackshop",
  "Five printable electronics kits in live 3D. Pull them apart, trace every wire from pin to pin, and see the cost of parts, plastic and print time.",
  "/workbench",
  { url: posterUrl(KITS[0]), width: 1200, height: 900, type: "image/webp", alt: "Kippo A03 desk robot on a cutting mat, rendered in 3D" },
);

export default function WorkbenchPage() {
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Hackshop 3D workbench",
    itemListElement: KITS.map((kit, i) => ({ "@type": "ListItem", position: i + 1, name: kit.name, url: SEO_SITE_URL + kitPath(kit) })),
  };
  return (
    <main className={ui.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(list) }} />
      <SiteHeader />
      <div className={s.index}>
        <header className={s.head}>
          <div>
            <h1>3D workbench</h1>
            <p>Explore five digital prototypes. Pull one apart, trace a wire from pin to pin, or price the parts you need.</p>
          </div>
        </header>
        <div className={s.grid}>
          {KITS.map((kit, i) => {
            const cost = buildCost(kit, { owned: new Set(["filament"]), infill: 20, perKg: 28, printer: PRINTERS[0] });
            return (
              <Link key={kit.slug} className={s.card} href={kitPath(kit)}>
                <img src={posterUrl(kit)} alt={`${kit.name}, rendered in 3D`} width="1200" height="900" loading={i < 2 ? "eager" : "lazy"} />
                <div className={s.cardText}>
                  <h2>{kit.name}</h2>
                  <p>{kit.tagline}</p>
                  <small>{usd(cost.checkout)}{cost.unpriced ? "+" : ""} in parts · {Math.round(cost.print.grams)} g PLA · {formatMinutes(cost.print.minutes)} print</small>
                </div>
              </Link>
            );
          })}
        </div>
        <div className={s.below}>
          <section><h2>Digital prototypes</h2><p>Nobody has built these kits yet. The CAD was checked for fit, but print a test piece and measure your parts before you commit.</p></section>
          <section><h2>Where the models come from</h2><p>Four previews preserve geometry originally made by the Conjure Anything Foundry. Their printable CAD and PDF files are no longer available; inspect the local 3D models here instead. The voice assistant uses Seeed&apos;s own board CAD and our printed plinth.</p></section>
          <section><h2>More to build</h2><p>See the <Link href="/guides">build guides</Link> for full instructions, or the <Link href="/kits">starter kits</Link> other makers have shared.</p></section>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
