import Link from "next/link";
import { fieldGuides } from "@/lib/field-guides";
import styles from "./resource-starts.module.css";

const phone = fieldGuides.find(post => post.number === 5)!;
const pi = fieldGuides.find(post => post.number === 10)!;

const starts = [
  {
    key: "phone", href: "/resources/" + phone.slug + "#room-sign",
    en: ["A spare Android phone", "Try a desk sign in ten seconds, then explore 19 other uses."],
    ja: ["使っていないAndroid", "10秒で机の空き表示を試す。ほかにも19通りの使い道があります。"],
    path: "M9 3h14a2 2 0 0 1 2 2v22a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 6h4M15 26h2M12 16l3 3 5-6",
  },
  {
    key: "pi", href: "/resources/" + pi.slug + "#room-sign",
    en: ["A Raspberry Pi 5", "Put a focus timer on a monitor. One file runs it offline."],
    ja: ["ラズパイ5とモニター", "ファイル1つで、ネットにつながず使える集中タイマーを作れます。"],
    path: "M5 5h22a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM16 23v5M10 28h12M9 12h5M9 16h8M21 12h2v4h-2",
  },
  {
    key: "muse", href: "/muse",
    en: ["Choosing a Muse board", "Compare prices, features and first projects for ESP32 and Raspberry Pi."],
    ja: ["Muse用ボードを選ぶ", "ESP32とRaspberry Piの価格、できること、最初の作例を比べます。"],
    path: "M8 6h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM11 11h10v10H11zM11 3v3m5-3v3m5-3v3M11 26v3m5-3v3m5-3v3M3 11h3m-3 5h3m-3 5h3M26 11h3m-3 5h3m-3 5h3",
  },
] as const;

export function ResourceStarts({ locale }: { locale: "ja" | "en" }) {
  const ja = locale === "ja";
  return (
    <section className={styles.starts} aria-labelledby="start-with" data-resource-starts="">
      <h2 id="start-with">{ja ? "手元にあるものから始める" : "Start with what you have"}</h2>
      <div>
        {starts.map(row => (
          <Link key={row.key} href={(ja ? "/ja" : "") + row.href} prefetch={false}>
            <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={row.path} />
            </svg>
            <span><strong>{row[locale][0]} <span aria-hidden="true">→</span></strong>{row[locale][1]}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
