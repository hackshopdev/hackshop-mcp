// Footer link groups, English and Japanese. The footer is where the pages
// that left the header live (Eyes & ears, Learn, Devices, Kits). Personal
// tools (/inventory, /ideas, /studio, /projects) are not listed: My builds is
// in the header, and the others are noindex.

type Text = { en: string; ja: string };

export interface FooterLink {
  /** Site path in its English form (the Japanese footer adds /ja), or an absolute URL. */
  href: string;
  label: Text;
  /** No Japanese edition: both footers link to the English page. */
  englishOnly?: boolean;
  /** Off-site, or a file served outside the app router. */
  external?: boolean;
}

export interface FooterGroupData {
  title: Text;
  links: FooterLink[];
}

export const FOOTER_GROUPS: FooterGroupData[] = [
  {
    title: { en: "Projects", ja: "プロジェクト" },
    links: [
      { href: "/uses", label: { en: "All projects", ja: "すべてのプロジェクト" } },
      { href: "/body", label: { en: "Eyes & ears", ja: "AIの目と耳" } },
      { href: "/kits", label: { en: "Starter kits", ja: "スターターキット（英語）" }, englishOnly: true },
      { href: "/community", label: { en: "Community builds", ja: "みんなの作例" } },
      { href: "/guides", label: { en: "Robot build guides", ja: "ロボット製作ガイド" } },
    ],
  },
  {
    title: { en: "Hardware", ja: "機器と部品" },
    links: [
      { href: "/muse", label: { en: "Muse boards", ja: "Muse ボード" } },
      { href: "/store", label: { en: "Parts & sellers", ja: "部品と販売店" } },
      { href: "/devices", label: { en: "Devices & reviews", ja: "機器とレビュー" } },
      { href: "/gallery", label: { en: "Hardware gallery", ja: "機器ギャラリー" } },
      { href: "/models", label: { en: "3D models", ja: "3Dモデル" } },
      { href: "/displays", label: { en: "Displays", ja: "ディスプレイ" } },
    ],
  },
  {
    title: { en: "Learn", ja: "学ぶ" },
    links: [
      { href: "/learn", label: { en: "Learn to build", ja: "工作を始める" } },
      { href: "/tools", label: { en: "Workbench tools", ja: "工作ツール" } },
      { href: "/resources", label: { en: "Field guides", ja: "技術ガイド" } },
      { href: "/reverse-engineering", label: { en: "Reverse engineering", ja: "解析事例" } },
      { href: "/firmware", label: { en: "Firmware playbooks", ja: "ファームウェア資料" } },
      { href: "/templates", label: { en: "Templates", ja: "工作テンプレート" } },
    ],
  },
  {
    title: { en: "Hackshop", ja: "Hackshop" },
    links: [
      { href: "/about", label: { en: "About Hackshop", ja: "Hackshopについて" } },
      { href: "/contact", label: { en: "Contact", ja: "お問い合わせ" } },
      { href: "/#use-with-your-agent", label: { en: "MCP connector", ja: "MCP 接続" } },
      { href: "https://www.npmjs.com/package/hackshop-mcp", label: { en: "npm", ja: "npm" }, external: true },
      { href: "/agents.md", label: { en: "agents.md", ja: "agents.md" }, external: true },
      { href: "/llms.txt", label: { en: "llms.txt", ja: "llms.txt" }, external: true },
    ],
  },
];
