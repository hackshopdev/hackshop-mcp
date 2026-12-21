import type { Metadata } from "next";

// Head tags for the Japanese 404: no canonical or og:url pointing at the home
// page (inherited from the root metadata), and noindex.
export const metadata: Metadata = {
  title: "ページが見つかりません · Hackshop",
  description: "お探しのページは見つかりませんでした。",
  robots: { index: false },
  alternates: {},
  openGraph: { title: "ページが見つかりません · Hackshop", siteName: "Hackshop", locale: "ja_JP" },
  twitter: { card: "summary", site: "@hackshopdev", title: "ページが見つかりません · Hackshop" },
};

export default function JapaneseUnknownLayout({ children }: { children: React.ReactNode }) {
  return children;
}
