// The site menu, in English and Japanese. This is the one list behind the
// header panels, the phone menu and the footer groups (lib/ui/footer.ts), so
// their labels, order and links can't drift apart.

export type Locale = "en" | "ja";
export type Text = Record<Locale, string>;

export interface NavPage {
  /** Site path in its English form; navHref adds /ja. */
  href: string;
  label: Text;
  /** One line under the label in the header panel. */
  description: Text;
  /** No Japanese edition: the Japanese menu links to the English page. */
  englishOnly?: true;
}

export interface NavGroup {
  id: "projects" | "hardware" | "tools";
  label: Text;
  links: NavPage[];
  /** Paths that aren't in the menu but belong to this group, for the "you are here" mark. */
  also?: string[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "projects",
    label: { en: "Projects", ja: "プロジェクト" },
    also: ["/builds"],
    links: [
      {
        href: "/use-cases",
        label: { en: "Use cases", ja: "目的から探す" },
        description: { en: "Compare ways to display, print or talk to AI", ja: "予定の表示・印刷やAIとの会話を機器別に比較" },
      },
      {
        href: "/uses",
        label: { en: "All projects", ja: "プロジェクト一覧" },
        description: { en: "Things to put your AI on", ja: "AIを載せて使える身近なもの" },
      },
      {
        href: "/guides",
        label: { en: "Build guides", ja: "製作ガイド" },
        description: { en: "Step-by-step robot and gadget guides", ja: "ロボットや機器の作り方を手順で紹介" },
      },
      {
        href: "/workbench",
        label: { en: "3D workbench", ja: "3D作業台（英語）" },
        description: { en: "Take a kit apart and trace its wiring", ja: "キットを3Dで分解して配線をたどる" },
        englishOnly: true,
      },
      {
        href: "/templates",
        label: { en: "Templates", ja: "工作テンプレート" },
        description: { en: "Ideas with hardware and a budget", ja: "機器と予算の目安がついたアイデア" },
      },
      {
        href: "/kits",
        label: { en: "Starter kits", ja: "入門キット" },
        description: { en: "Follow a parts list and wiring diagram", ja: "部品表と配線図を見て組み立てる" },
      },
      {
        href: "/body",
        label: { en: "Eyes & ears", ja: "AIの目と耳" },
        description: { en: "Cameras, mics, speakers, robots", ja: "カメラ、マイク、スピーカー、ロボット" },
      },
    ],
  },
  {
    id: "hardware",
    label: { en: "Hardware", ja: "機器と部品" },
    also: ["/build", "/models"],
    links: [
      {
        href: "/muse",
        label: { en: "Muse boards", ja: "Muse ボード" },
        description: { en: "Compare every supported board", ja: "対応ボードをまとめて比較" },
      },
      {
        href: "/gadgets",
        label: { en: "AI hardware directory", ja: "AIハードウェア図鑑" },
        description: { en: "Compare robots, glasses and boards", ja: "ロボット、グラス、ボードを比較" },
      },
      {
        href: "/store",
        label: { en: "Parts & sellers", ja: "部品と販売店" },
        description: { en: "Where to buy, with prices", ja: "買える店と価格の目安" },
      },
      {
        href: "/devices",
        label: { en: "All devices", ja: "すべての機器" },
        description: { en: "Every device we track", ja: "掲載中の機種を型番から探す" },
      },
      {
        href: "/gallery",
        label: { en: "3D gallery", ja: "3Dギャラリー" },
        description: { en: "Rotate models and export line art", ja: "3Dモデルを回して線画を保存" },
      },
      {
        href: "/displays",
        label: { en: "Displays", ja: "ディスプレイ" },
        description: { en: "E-paper, tablets and screens", ja: "電子ペーパー、タブレット、小型画面" },
      },
      {
        href: "/new",
        label: { en: "New this week", ja: "今週の新着" },
        description: { en: "Devices and tools just added", ja: "新しく加わった機器とツール" },
      },
    ],
  },
  {
    id: "tools",
    label: { en: "Tools & guides", ja: "ツールとガイド" },
    links: [
      {
        href: "/tools",
        label: { en: "Free tools", ja: "無料ツール" },
        description: { en: "Pick a board, find a port, fix an upload", ja: "ボード選び、ポート確認、書き込みエラーの解決" },
      },
      {
        href: "/lessons",
        label: { en: "Interactive lessons", ja: "操作を体験" },
        description: { en: "Practice on a Pi, robot or handheld", ja: "ラズパイやロボットを実機なしで試す" },
      },
      {
        href: "/learn",
        label: { en: "Learn to build", ja: "工作を始める" },
        description: { en: "Start from zero", ja: "初めての人のための5つのステップ" },
      },
      {
        href: "/resources",
        label: { en: "Field guides", ja: "技術ガイド" },
        description: { en: "How-tos and explainers", ja: "使い方と選び方の解説" },
      },
      {
        href: "/reverse-engineering",
        label: { en: "Teardowns & hacks", ja: "分解・解析事例" },
        description: { en: "What people have opened up", ja: "みんなが中身を調べた機器" },
      },
      {
        href: "/firmware",
        label: { en: "Firmware playbooks", ja: "ファームウェア資料" },
        description: { en: "Flash it safely", ja: "安全に書き込むための確認と手順" },
      },
    ],
  },
];

/** The fourth menu item: a plain link, no panel. */
export const COMMUNITY_LINK = {
  href: "/community",
  label: { en: "Community", ja: "みんなの作例" },
} satisfies Omit<NavPage, "description">;

/** The one header button. Both go to the planner on the home page. */
export const HEADER_CTA = {
  href: "/#start",
  label: { en: "Start a build", ja: "作り始める" },
} as const;

/** Only the public list belongs in a page header. A visitor's private
 * project link and title stay inside the list, even when there is just one. */
export function compactSavedHref(
  locale: Locale,
  path: string | null,
  builds: { count: number; atEntry: boolean },
  compact: boolean,
) {
  if (!compact || !builds.atEntry || builds.count < 1 || !path || /^(?:\/ja)?\/(?:projects|admin)(?:\/|$)/.test(path)) return null;
  return locale === "ja" ? "/ja/projects" : "/projects";
}

export const MY_BUILDS_LABEL = "My builds";
export const SIGN_IN_LABEL = "Sign in";

/** A link's address in one language: "/uses" is "/ja/uses" in Japanese, "/#start" is "/ja#start". */
export function navHref(link: { href: string; englishOnly?: boolean }, locale: Locale): string {
  if (locale === "en" || link.englishOnly) return link.href;
  return link.href.startsWith("/#") ? "/ja" + link.href.slice(1) : "/ja" + link.href;
}

const englishPath = (path: string) => path.replace(/^\/ja(?=\/|#|$)/, "") || "/";
const isUnder = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/**
 * The English label of a header link, for analytics: Japanese clicks are
 * reported under the same label, with locale "ja".
 */
export function navLabelFor(href: string): string | null {
  const en = englishPath(href);
  return [...NAV_GROUPS.flatMap((group) => group.links), COMMUNITY_LINK].find((link) => link.href === en)?.label.en ?? null;
}

/** aria-current for a menu link: "page" on the page itself, "true" on pages under it. */
export function navCurrent(pathname: string | null, href: string): "page" | "true" | undefined {
  if (!pathname) return undefined;
  const path = englishPath(pathname);
  if (path === href) return "page";
  return isUnder(path, href) ? "true" : undefined;
}

/** The group a page belongs to, or null (home, Community, About and so on). */
export function navGroupFor(pathname: string | null): NavGroup["id"] | null {
  if (!pathname) return null;
  const path = englishPath(pathname);
  const found = NAV_GROUPS.find((group) => [...group.links.map((link) => link.href), ...(group.also ?? [])].some((href) => isUnder(path, href)));
  return found?.id ?? null;
}
