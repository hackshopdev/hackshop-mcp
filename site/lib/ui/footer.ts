// Footer link groups, English and Japanese: the header's groups in the same
// order with the same labels (lib/ui/nav.ts), then the pages that only live
// down here. Personal tools (/inventory, /ideas, /studio, /projects) are not
// listed: My builds is in the header, and the others are noindex.
import { COMMUNITY_LINK, NAV_GROUPS, type Text } from "./nav";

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
  id: string;
  title: Text;
  links: FooterLink[];
}

export const FOOTER_GROUPS: FooterGroupData[] = [
  ...NAV_GROUPS.map((group): FooterGroupData => ({
    id: group.id,
    title: group.label,
    links: [
      ...group.links.map(({ href, label, englishOnly }) => ({ href, label, englishOnly })),
      ...(group.id === "projects" ? [{ href: COMMUNITY_LINK.href, label: { en: "Community builds", ja: "みんなの作例" } }] : []),
      ...(group.id === "hardware" ? [{ href: "/models", label: { en: "3D models", ja: "3Dモデル" } }] : []),
    ],
  })),
  {
    id: "hackshop",
    title: { en: "Hackshop", ja: "Hackshop" },
    links: [
      { href: "/about", label: { en: "About", ja: "Hackshopについて" } },
      { href: "/contact", label: { en: "Contact", ja: "お問い合わせ" } },
    ],
  },
  {
    id: "developers",
    title: { en: "For developers", ja: "開発者向け" },
    links: [
      { href: "/#use-with-your-agent", label: { en: "MCP connector", ja: "MCP 接続" } },
      { href: "https://www.npmjs.com/package/hackshop-mcp", label: { en: "npm", ja: "npm" }, external: true },
      { href: "/agents.md", label: { en: "agents.md", ja: "agents.md" }, external: true },
      { href: "/llms.txt", label: { en: "llms.txt", ja: "llms.txt" }, external: true },
    ],
  },
];
