import Link from "next/link";
import styles from "./NextStepBar.module.css";

export interface NextStepItem {
  eyebrow?: string;
  title: string;
  description: string;
  href: string;
  cta?: string;
  external?: boolean;
}

export interface NextStepBarProps {
  eyebrow?: string;
  heading?: string;
  items: NextStepItem[];
  id?: string;
}

export function NextStepBar({
  eyebrow = "Next steps",
  heading = "Keep building",
  items,
  id = "next-steps",
}: NextStepBarProps) {
  if (items.length === 0) return null;
  const visible = items.slice(0, 3);

  return (
    <section className={styles.section} aria-labelledby={id} data-next-step-bar>
      <div className={styles.head}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h2 id={id} className={styles.heading}>
          {heading}
        </h2>
      </div>
      <div className={visible.length === 2 ? styles.grid2 : styles.grid3}>
        {visible.map((item) => {
          const content = (
            <>
              {item.eyebrow ? <span className={styles.cardEyebrow}>{item.eyebrow}</span> : null}
              <strong className={styles.cardTitle}>{item.title}</strong>
              <p className={styles.cardDesc}>{item.description}</p>
              <span className={styles.cardCta}>
                {item.cta ?? "Open"} <span aria-hidden="true">{item.external ? "↗" : "→"}</span>
              </span>
            </>
          );

          if (item.external) {
            return (
              <a
                key={`${item.href}-${item.title}`}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className={styles.card}
              >
                {content}
              </a>
            );
          }

          return (
            <Link key={`${item.href}-${item.title}`} href={item.href} className={styles.card}>
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
