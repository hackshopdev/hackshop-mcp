import { communitySourceUrlSchema, normalizeVideoUrl } from "../community/contracts";

export type BuildLink = { href: string; provider: "YouTube" | "Vimeo" | null; host: string };

// Only publish a recognizable clip URL or a public maker page. This parser
// never fetches a destination. A reviewer still has to inspect it signed out.
export function buildLink(value: unknown): BuildLink | null {
  if (typeof value !== "string" || value.length > 600 || !/^https:\/\//i.test(value) ||
    /[\s\\]/.test(value) || !communitySourceUrlSchema.safeParse(value).success) return null;
  const url = new URL(value);
  const host = url.hostname.replace(/^www\./, "");
  if (!/^(?:[a-z0-9-]+\.)+[a-z-]{2,}$/i.test(host) ||
    /(?:^|\.)(?:localhost|lan|home|intranet|onion|localdomain|ts\.net|nip\.io|sslip\.io|localtest\.me)$/.test(host)) return null;

  const youtube = normalizeVideoUrl(value);
  if (youtube) return { href: youtube.href, host: "youtube.com", provider: "YouTube" };
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    // Preserve only ordinary numeric video IDs. An unlisted Vimeo link
    // contains an additional path segment or a private hash parameter.
    const pattern = host === "vimeo.com" ? /^\/([1-9]\d{0,11})\/?$/ : /^\/video\/([1-9]\d{0,11})\/?$/;
    const id = pattern.exec(url.pathname)?.[1];
    if (!id || url.hash || (url.search && url.search !== "?share=copy")) return null;
    return { href: "https://vimeo.com/" + id, host: "vimeo.com", provider: "Vimeo" };
  }

  // Reject unsupported video URLs, private file shares and tokenized links
  // rather than treating them as ordinary posts. Keep public blogs and code.
  if (/(?:^|\.)(?:youtu\.be|youtube(?:-nocookie)?\.com|vimeo\.com)(?:\.|$)/.test(host) ||
    /(?:^|\.)(?:drive\.google\.com|docs\.google\.com|dropbox\.com|icloud\.com|1drv\.ms|onedrive\.live\.com|supabase\.co|storage\.googleapis\.com|bit\.ly|t\.co|tinyurl\.com)$/.test(host)) return null;
  let path: string;
  try { path = decodeURIComponent(url.pathname); } catch { return null; }
  if (/\.(?:mp4|m4v|mov|webm|avi|m3u8|mkv|zip|exe|apk|dmg)$/i.test(path) ||
    /(?:^|\/)(?:private|auth|login|invite|reset-password|token|signed)(?:\/|$)|[\\?&#%]|[\u0000-\u001f]/i.test(path)) return null;
  for (const [key, val] of Array.from(url.searchParams)) {
    if (/^(?:utm_\w+|fbclid|gclid|si)$/i.test(key) || (host === "x.com" && /^(s|t)$/.test(key))) {
      url.searchParams.delete(key);
    } else if (!/^(?:id|p|page|post|article|lang|entry|view|item|story|slug|title)$/i.test(key) ||
      !/^[\p{L}\p{N}_.-]{1,96}$/u.test(val)) return null;
  }
  if (url.hash && !/^#[\w-]{1,80}$/.test(url.hash)) return null;
  return url.href.length <= 600 ? { href: url.href, provider: null, host } : null;
}
