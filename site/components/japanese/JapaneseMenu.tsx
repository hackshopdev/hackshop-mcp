"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { dismissDetailsOnEscapeOrOutside } from "@/lib/ui/dismiss-details";
import { navLabelFor } from "@/lib/ui/nav";
import { navLinkAttrs } from "@/lib/ui/nav-analytics";
import { ProjectNav } from "../ProjectNav";
import styles from "./japanese.module.css";

export function JapaneseMenu({ links }: { links: string[][] }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement | null>(null);
  // The <details> remounts on navigation (key), so rebind for each path.
  useEffect(() => (ref.current ? dismissDetailsOnEscapeOrOutside(ref.current) : undefined), [pathname]);
  return <details key={pathname} ref={ref} className={styles.compactMenu}><summary>メニュー</summary>
    <nav aria-label="メインナビゲーション">
      {links.map(([href, label]) => <Link key={href} href={href} {...navLinkAttrs("menu", navLabelFor(href) ?? label, "ja")}>{label}</Link>)}
      <ProjectNav locale="ja" variant="panel" />
    </nav>
  </details>;
}
