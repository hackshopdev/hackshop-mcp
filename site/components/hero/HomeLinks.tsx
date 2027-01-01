import Link from "next/link";
import { navHref, navLabelFor } from "@/lib/ui/nav";
import { navLinkAttrs, type NavLocale } from "@/lib/ui/nav-analytics";
import styles from "./HomeLinks.module.css";

const destinations = [
  {
    href: "/use-cases", en: "Use cases", ja: "目的から探す",
    icon: "M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14",
  },
  {
    href: "/gadgets", en: "Hardware", ja: "機器図鑑",
    icon: "M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3m0 14v3m-6-3v3M2 9h3m-3 6h3m14 0h3m-3-6h3",
  },
  {
    href: "/gallery", en: "3D gallery", ja: "3Dギャラリー",
    icon: "M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10",
  },
] as const;

/** Stable shortcuts alongside the changing project example. */
export function HomeLinks({ locale }: { locale: NavLocale }) {
  return (
    <nav className={styles.links} data-home-links aria-label={locale === "ja" ? "目的や機器から探す" : "Explore Hackshop"}>
      {destinations.map(item => (
        <Link key={item.href} href={navHref(item, locale)} prefetch={false}
          {...navLinkAttrs("hero", navLabelFor(item.href) ?? item.en, locale)}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.icon} /></svg>
          {item[locale]}
        </Link>
      ))}
    </nav>
  );
}
