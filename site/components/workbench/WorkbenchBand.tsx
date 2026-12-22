import Link from "next/link";

import ui from "@/components/ui.module.css";
import { KITS, kitPath, posterUrl } from "@/lib/workbench";
import s from "./workbench.module.css";

/** The way in from the home page, build guides and kits. */
export function WorkbenchBand({ slug = "kippo-a03" }: { slug?: string }) {
  const lead = KITS.find((kit) => kit.slug === slug) ?? KITS[0];
  return (
    <section className={s.band} aria-labelledby="workbench-band">
      <div>
        <h2 id="workbench-band">Take it apart before you build it</h2>
        <p>Pull five kits apart in 3D, trace every wire from pin to pin, and see what the parts and the print will cost.</p>
        <div className={ui.actions}><Link className={`${ui.btnPrimary} ${s.bandGo}`} href="/workbench">Open the 3D workbench</Link></div>
        <nav className={s.bandLinks} aria-label="Workbench kits">
          {KITS.map((kit) => <Link key={kit.slug} href={kitPath(kit)}>{kit.short}</Link>)}
        </nav>
      </div>
      <img src={posterUrl(lead)} alt={`${lead.name}, rendered in 3D`} width="1200" height="900" loading="lazy" />
    </section>
  );
}
