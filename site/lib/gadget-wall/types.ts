export type WallLocale = "en" | "ja";
export type WallTag =
  | "calendar" | "voice" | "buddy" | "art" | "games" | "home" | "ai"
  | "screen" | "epaper" | "speaker" | "mic" | "camera" | "old" | "cheap";

export interface WallFilter { key: WallTag; label: string }

export interface WallItem {
  id: string;
  name: string;
  /** The device's page on Hackshop. */
  href: string;
  /** Position in wall.webp, or null when the picture sheet is older than the catalog. */
  cell: number | null;
  /** Has a strip of turntable frames in public/gadgets/spin. */
  spins: boolean;
  tags: WallTag[];
  links: Array<{ label: string; href: string }>;
  /** Builds by other people, listed on the device's page. */
  builds: number;
  price?: string;
  note?: string;
  /** `paid`: the link carries our affiliate details, so the card says so. */
  buy: { href: string; seller: string; label: string; paid: boolean };
  alternateBuy?: { href: string; seller: string; label: string; paid: boolean };
}
