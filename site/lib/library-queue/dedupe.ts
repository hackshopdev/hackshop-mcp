/**
 * Dedupe for library-queue candidates. Pure functions shared by the scanner,
 * the seed builder and tests. Two candidates are the same lead when any of
 * their aliases (canonical URLs or title fingerprint) overlap.
 */

const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|s$|t$|si$|igshid$|campaign$|spm$|sku$|variant$)/i;

/** Canonical form of a URL for comparison: https, no www, no tracking, no trailing slash, X status by id. */
export function canonicalUrl(value: string): string | null {
  let url: URL;
  try { url = new URL(value.trim()); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  let host = url.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
  if (host === "twitter.com") host = "x.com";
  const status = url.pathname.match(/^\/(?:[^/]+|i(?:\/web)?)\/status(?:es)?\/(\d+)/);
  if (host === "x.com" && status) return `x.com/i/status/${status[1]}`;
  if (host === "github.com") {
    const [owner, repo] = url.pathname.split("/").filter(Boolean);
    if (owner && repo) return `github.com/${owner.toLowerCase()}/${repo.toLowerCase().replace(/\.git$/, "")}`;
    if (owner) return `github.com/${owner.toLowerCase()}`;
  }
  const params = [...url.searchParams.entries()].filter(([key]) => !TRACKING.test(key))
    .sort(([a], [b]) => a.localeCompare(b));
  const query = params.length ? "?" + params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&") : "";
  const path = url.pathname.replace(/\/+$/, "").replace(/\/index\.html?$/i, "").toLowerCase();
  return `${host}${path}${query}`;
}

/** Platforms and multi-product vendors whose home pages never identify one lead. */
const BROAD_HOSTS = new Set(["x.com", "github.com", "gitlab.com", "youtube.com", "youtu.be", "huggingface.co", "reddit.com", "hackaday.com",
  "hackaday.io", "hackster.io", "cnx-software.com", "kickstarter.com", "crowdsupply.com", "indiegogo.com", "amazon.com", "aliexpress.com",
  "ebay.com", "m5stack.com", "shop.m5stack.com", "docs.m5stack.com", "seeedstudio.com", "wiki.seeedstudio.com", "waveshare.com",
  "espressif.com", "docs.espressif.com", "adafruit.com", "sparkfun.com", "lilygo.cc", "wiki.lilygo.cc", "radxa.com", "luckfox.com",
  "raspberrypi.com", "home-assistant.io", "esphome.io", "medium.com", "substack.com", "autonomous.ai", "tindie.com"]);

/** A URL alias is distinctive when it points below a home page, or at the home page of a single-product site. */
export function isDistinctiveUrlKey(key: string): boolean {
  const slash = key.indexOf("/");
  const host = slash < 0 ? key.split("?")[0]! : key.slice(0, slash);
  const path = slash < 0 ? "" : key.slice(slash + 1);
  if (!path) return host.includes(".") && !BROAD_HOSTS.has(host);
  // Bare vendor or profile roots are too broad to identify one product.
  if (/^(x\.com|github\.com)\/[^/]+$/.test(key)) return false;
  return true;
}

const VENDORS = ["m5stack", "seeed", "seeedstudio", "studio", "waveshare", "espressif", "lilygo", "sparkfun", "adafruit", "radxa", "luckfox",
  "hugging", "face", "pollen", "robotics", "texas", "instruments", "ti", "nabu", "casa", "home", "assistant", "the", "a", "an", "and", "for", "with",
  "new", "open", "source", "opensource", "open-source", "official"];
const GENERIC = new Set([...VENDORS, "board", "boards", "dev", "devkit", "kit", "development", "module", "modules", "display", "touch", "lcd",
  "amoled", "inch", "esp32", "esp32-s3", "esp32-p4", "esp32-c3", "esp32-c5", "esp32-c6", "esp32-s31", "rp2040", "rp2350", "wifi", "ble",
  "robot", "robots", "desktop", "desk", "arm", "camera", "cameras", "sensor", "sensors", "ai", "agent", "agents", "voice", "assistant",
  "build", "project", "replacement", "pcb", "linux", "usb-c", "usb", "plug-and-play", "based", "via", "on", "in", "of", "to", "your",
  "smart", "device", "devices", "hardware", "software", "firmware", "tool", "tools", "simulator", "release", "preview", "next-gen",
  "household", "vacuum", "goggles", "thermal", "edge", "computer", "single", "sbc", "mini", "plus", "pro", "max", "lite", "v2", "v3",
  "gen", "2nd", "3rd", "4th", "series", "variant", "variants", "poe", "keyboard", "lora", "gps", "e-paper", "epaper", "color", "full",
  "round", "knob", "modular", "platform", "multitool", "skills", "mcp", "server", "os", "desktop-robot", "2026"]);

function tokens(value: string): string[] {
  return value.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9.+-]+/g, " ").split(" ").map((t) => t.replace(/^[.+-]+|[.+-]+$/g, "")).filter(Boolean);
}

/** Model-like tokens (letters and digits, e.g. "corep4x", "t-deck", "pal9000") that name one product. */
export function modelTokens(title: string): string[] {
  return [...new Set(tokens(title).filter((t) => !GENERIC.has(t) && t.length >= 4 && /[a-z]/.test(t) && /\d/.test(t) && !/^\d/.test(t)))];
}
function phrase(value: string): string {
  return tokens(value).join(" ").replace(/[^a-z0-9 ]+/g, "").replace(/\s+/g, " ").trim();
}


/** Stable title fingerprint: distinctive tokens in title order, joined. */
export function titleFingerprint(title: string): string | null {
  const kept = tokens(title).filter((t) => !GENERIC.has(t) && t.length >= 2).slice(0, 6);
  if (!kept.length) return null;
  const joined = kept.join("-").replace(/[^a-z0-9.-]/g, "").slice(0, 120);
  return joined.length >= 3 ? joined : null;
}

const ROLE_PRIORITY: Record<string, number> = { product: 0, repo: 1, docs: 2, campaign: 3, article: 4, video: 5, other: 6, post: 7 };

/** Choose the dedupe key: the most product-like distinctive URL, else the post, else the title fingerprint. */
export function dedupeKeyFor(input: { title: string; urls: Array<{ url: string; role: string }>; post_url?: string | null }): { key: string; aliases: string[] } {
  const ranked = [...input.urls].sort((a, b) => (ROLE_PRIORITY[a.role] ?? 9) - (ROLE_PRIORITY[b.role] ?? 9));
  const aliases: string[] = [];
  let key: string | null = null;
  for (const entry of [...ranked, ...(input.post_url ? [{ url: input.post_url, role: "post" }] : [])]) {
    const canonical = canonicalUrl(entry.url);
    if (!canonical || !isDistinctiveUrlKey(canonical)) continue;
    const alias = (canonical.startsWith("x.com/i/status/") ? "x:" + canonical.slice("x.com/i/status/".length) : "url:" + canonical).slice(0, 294);
    const safe = alias.replace(/[^a-z0-9._~:/?=&%+-]/g, "");
    if (!aliases.includes(safe)) aliases.push(safe);
    if (!key) key = safe;
  }
  const fingerprint = titleFingerprint(input.title);
  if (fingerprint) aliases.push("title:" + fingerprint);
  if (!key) key = fingerprint ? "title:" + fingerprint : "title:untitled";
  if (!aliases.includes(key)) aliases.unshift(key);
  return { key, aliases: aliases.slice(0, 40) };
}

/** urls: canonical URL keys; tokens: model-like tokens from names and llms text; names: record names and titles. */
export type LibraryIndex = { urls: Set<string>; tokens: Set<string>; names: string[] };

/** Build an index of what is already in the library from its JSON files and llms-full text. */
export function buildLibraryIndex(input: { records: unknown[]; texts?: string[] }): LibraryIndex {
  const urls = new Set<string>();
  const libraryTokens = new Set<string>();
  const names: string[] = [];
  const visit = (value: unknown, key = "") => {
    if (typeof value === "string") {
      if (/^https?:\/\//.test(value)) {
        const canonical = canonicalUrl(value);
        if (canonical && isDistinctiveUrlKey(canonical)) urls.add(canonical);
      } else if (/^(name|title|device_name|exact_models|subject|id|device_id)$/.test(key)) {
        names.push(value);
        for (const t of tokens(value)) libraryTokens.add(t);
        libraryTokens.add(value.toLowerCase().replace(/[^a-z0-9]+/g, ""));
      }
    } else if (Array.isArray(value)) value.forEach((child) => visit(child, key));
    else if (value && typeof value === "object") for (const [k, child] of Object.entries(value)) visit(child, k);
  };
  input.records.forEach((record) => visit(record));
  for (const textBlock of input.texts ?? []) {
    for (const match of textBlock.matchAll(/https?:\/\/[^\s)\]>"'`]+/g)) {
      const canonical = canonicalUrl(match[0].replace(/[.,;:]+$/, ""));
      if (canonical && isDistinctiveUrlKey(canonical)) urls.add(canonical);
    }
    for (const t of tokens(textBlock)) if (/[a-z]/.test(t) && /\d/.test(t)) libraryTokens.add(t);
  }
  return { urls, tokens: libraryTokens, names };
}

export type LibraryMatch = { matched: true; reason: string } | { matched: false };

/** Is this lead already represented in the library? Conservative: exact URLs or exact model/name tokens. */
export function matchLibrary(candidate: { title: string; urls: Array<{ url: string }>; source_post?: { url: string } | null }, index: LibraryIndex): LibraryMatch {
  for (const entry of [...candidate.urls, ...(candidate.source_post ? [candidate.source_post] : [])]) {
    const canonical = canonicalUrl(entry.url);
    if (canonical && isDistinctiveUrlKey(canonical) && index.urls.has(canonical)) return { matched: true, reason: `url ${canonical} is already in the library` };
  }
  const models = modelTokens(candidate.title);
  const hit = models.find((t) => index.tokens.has(t) || index.tokens.has(t.replace(/[^a-z0-9]/g, "")));
  if (hit) return { matched: true, reason: `model "${hit}" is already in the library` };
  // Without a model number, only an exact product name counts (e.g. "Reachy Mini"), never a single shared word.
  const core = phrase(candidate.title.replace(/\s*[(\[].*$/, ""));
  if (core.split(" ").length >= 2 && core.length >= 8) {
    const name = index.names.find((entry) => { const n = phrase(entry); return n === core || ` ${n} `.includes(` ${core} `); });
    if (name) return { matched: true, reason: `name "${name}" is already in the library` };
  }
  return { matched: false };
}

/** Group candidates whose aliases overlap (union-find). Returns groups in first-seen order. */
export function groupByAliases<T extends { aliases: string[] }>(items: T[]): T[][] {
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  const owner = new Map<string, number>();
  items.forEach((item, i) => {
    for (const alias of item.aliases) {
      const seen = owner.get(alias);
      if (seen === undefined) owner.set(alias, i);
      else { const a = find(seen); const b = find(i); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); }
    }
  });
  const groups = new Map<number, T[]>();
  items.forEach((item, i) => { const root = find(i); groups.set(root, [...(groups.get(root) ?? []), item]); });
  return [...groups.values()];
}
