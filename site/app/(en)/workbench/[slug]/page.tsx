import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import { Workbench } from "@/components/workbench/Workbench";
import s from "@/components/workbench/workbench.module.css";
import { pageMetadata } from "@/lib/page-metadata";
import { jsonForScript, SEO_SITE_URL } from "@/lib/seo-schema";
import { KITS, kitBySlug, kitPath, posterUrl } from "@/lib/workbench";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => KITS.map((kit) => ({ slug: kit.slug }));

export async function generateMetadata({ params }: Params) {
  const kit = kitBySlug((await params).slug);
  if (!kit) return {};
  return pageMetadata(
    `${kit.name} in 3D: assembly, wiring and cost · Hackshop`,
    `${kit.tagline} Take the ${kit.short} apart in 3D, trace all ${kit.wires.length} connections and work out what it costs to print and build.`,
    kitPath(kit),
    { url: posterUrl(kit), width: 1200, height: 900, type: "image/webp", alt: `${kit.name}, rendered in 3D` },
  );
}

export default async function KitWorkbenchPage({ params }: Params) {
  const kit = kitBySlug((await params).slug);
  if (!kit) notFound();
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["3D workbench", "/workbench"], [kit.name, kitPath(kit)]].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SEO_SITE_URL + path })),
  };
  return (
    <main className={ui.page} style={{ overflowX: "clip" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(crumbs) }} />
      <SiteHeader />
      <div className={s.wide}>
        <header className={s.head}>
          <div>
            <h1>{kit.name}</h1>
            <p>{kit.tagline}</p>
          </div>
          <nav aria-label="Workbench kits">
            <ul className={s.kits}>
              {KITS.map((item) => (
                <li key={item.slug}>
                  <Link href={kitPath(item)} aria-current={item.slug === kit.slug ? "page" : undefined}>
                    <img src={posterUrl(item)} alt="" width="44" height="33" />{item.short}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <Workbench key={kit.slug} kit={kit} />
        <div className={s.below}>
          <section>
            <h2>Before you build</h2>
            <p>{kit.proof}</p>
            <p><a href={kit.guide.href}>{kit.guide.label}</a></p>
          </section>
          <section>
            <h2>Good to know</h2>
            <ul>{kit.limits.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
          <section>
            <h2>Print settings and specs</h2>
            <dl>{Object.entries(kit.facts).map(([name, value]) => [<dt key={name}>{name}</dt>, <dd key={name + "-v"}>{value}</dd>])}</dl>
            <ul style={{ marginTop: 14 }}>{kit.printNotes.map((line) => <li key={line}>{line}</li>)}</ul>
            <p>{kit.source}{kit.modules.some((item) => item.id === "oled") ? " Screens show example content." : ""}</p>
          </section>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
