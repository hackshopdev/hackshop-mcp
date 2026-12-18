// Primary navigation, shared by the desktop header and the mobile menu.
// My builds and Sign in follow these links (see ProjectNav).

export interface NavLink {
  href: string;
  label: string;
  /** Don't prefetch: pages that may not exist yet on every deploy. */
  prefetch?: false;
}

export const NAV_LINKS: NavLink[] = [
  { href: "/muse", label: "Build" },
  { href: "/uses", label: "Uses" },
  { href: "/body", label: "Eyes & ears" },
  { href: "/tools", label: "Tools" },
  { href: "/reverse-engineering", label: "Library" },
  { href: "/community", label: "Community" },
  { href: "/kits", label: "Kits" },
  { href: "/learn", label: "Learn" },
  { href: "/store", label: "Hardware" },
  { href: "/devices", label: "Devices" },
];

// Japanese header and compact menu (components/japanese/JapaneseNavigation.tsx).
export const JA_NAV_LINKS: string[][] = [
  ["/ja/muse", "ボードを選ぶ"], ["/ja/uses", "活用例"], ["/ja/body", "目と耳"],
  ["/ja/tools", "工作ツール"],
  ["/ja/reverse-engineering", "解析事例"], ["/ja/community", "作例"],
  ["/ja/store", "部品を探す"], ["/ja/devices", "機器とレビュー"],
];

export const MY_BUILDS_LABEL = "My builds";
export const SIGN_IN_LABEL = "Sign in";
