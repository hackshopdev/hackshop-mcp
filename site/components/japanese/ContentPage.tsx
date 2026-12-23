import { CollectionCover } from "@/components/editorial/CollectionCover";
import { ProductTile } from "@/components/ProductTile";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./japanese.module.css";

export function ContentPage({ category, title, intro, children, cover, picture, action }: {
  category: string; title: string; intro: string; cover?: "resources"; picture?: ReactNode;
  /** The page's next step: under the picture on a wide screen, above it on a phone. */
  action?: ReactNode; children: ReactNode;
}) {
  const hero = <header className={styles.hero}>
      <p className={styles.eyebrow}>{category}</p><h1>{title}</h1><p>{intro}</p>
    </header>;
  if (picture) return <article className={styles.page}><div className={styles.heroSplit}>{hero}{action && <div className={styles.heroAction}>{action}</div>}{picture}</div>{children}</article>;
  return <article className={styles.page}>
    {cover ? <CollectionCover kind={cover} locale="ja">{hero}</CollectionCover> : hero}
    {action}
    {children}
  </article>;
}

export function ContentSection({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return <section id={id} className={styles.section}><h2>{title}</h2><div className={styles.prose}>{children}</div></section>;
}

export function ContentCard({ href, title, picture, children }: {
  href: string; title: string; picture?: string; children: ReactNode;
}) {
  return <div className={styles.card}>
    {picture && <ProductTile deviceId={picture} name="" className={styles.cardPicture} sizes="(max-width: 640px) 92vw, 360px" />}
    <h3><Link href={href}>{title}</Link></h3><p>{children}</p>
  </div>;
}
