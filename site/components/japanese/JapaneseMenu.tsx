"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProjectNav } from "../ProjectNav";
import styles from "./japanese.module.css";

export function JapaneseMenu({ links }: { links: string[][] }) {
  const pathname = usePathname();
  return <details key={pathname} className={styles.compactMenu}><summary>メニュー</summary>
    <nav aria-label="メインナビゲーション">
      {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
      <ProjectNav locale="ja" variant="panel" />
    </nav>
  </details>;
}
