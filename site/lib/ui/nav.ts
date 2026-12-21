// Primary navigation, shared by the desktop header and the mobile menu, in
// English and Japanese. Project-first: six links, then the utility items
// (language, My builds, Sign in; see ProjectNav) and the Start a project
// button. Eyes & ears, Learn, Devices and Kits live in the footer
// (components/SiteFooter.tsx).

export interface NavLink {
  href: string;
  label: string;
  /** Don't prefetch: pages that may not exist yet on every deploy. */
  prefetch?: false;
}

export const NAV_LINKS: NavLink[] = [
  { href: "/uses", label: "Projects" },
  { href: "/muse", label: "Boards" },
  { href: "/store", label: "Parts" },
  { href: "/tools", label: "Tools" },
  { href: "/reverse-engineering", label: "Library" },
  { href: "/community", label: "Community" },
];

const JA_LABELS: Record<string, string> = {
  "/uses": "プロジェクト",
  "/muse": "ボード",
  "/store": "部品",
  "/tools": "工作ツール",
  "/reverse-engineering": "解析事例",
  "/community": "みんなの作例",
};

// Japanese header and compact menu (components/japanese/JapaneseNavigation.tsx):
// the same links in the same order, as [href, label].
export const JA_NAV_LINKS: string[][] = NAV_LINKS.map((link) => ["/ja" + link.href, JA_LABELS[link.href]]);

/** The header button. Both go to the planner on the home page. */
export const HEADER_CTA = {
  en: { label: "Start a project", href: "/#start" },
  ja: { label: "プロジェクトを始める", href: "/ja#start" },
} as const;

/**
 * The English label of a header link, for analytics: Japanese clicks are
 * reported under the same label, with locale "ja".
 */
export function navLabelFor(href: string): string | null {
  const en = href.replace(/^\/ja(?=\/|$)/, "") || "/";
  return NAV_LINKS.find((link) => link.href === en)?.label ?? null;
}

export const MY_BUILDS_LABEL = "My builds";
export const SIGN_IN_LABEL = "Sign in";
