import { FEEDS, GITHUB_MIN_STARS, GITHUB_TOPICS, OFF_THEME, RELEVANCE, type FeedSource } from "./config.js";
import { classifyKind, type RawLead } from "./leads.js";

/** Minimal RSS/Atom reader. Feed text is data: only titles, links, dates and a short plain-text excerpt are used. */
export type FeedEntry = { title: string; url: string; published_at: string | null; excerpt: string };

function decode(value: string): string {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}
function tag(block: string, name: string): string | null {
  const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return match ? decode(match[1]!) : null;
}

export function parseFeed(xml: string): FeedEntry[] {
  const entries: FeedEntry[] = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  for (const block of blocks.slice(0, 60)) {
    const title = tag(block, "title");
    const atomLink = block.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i)?.[1] ?? block.match(/<link[^>]*href="([^"]+)"/i)?.[1];
    const url = (tag(block, "link") || atomLink || "").trim();
    const date = tag(block, "pubDate") ?? tag(block, "published") ?? tag(block, "updated") ?? tag(block, "dc:date");
    const excerpt = (tag(block, "description") ?? tag(block, "summary") ?? tag(block, "content") ?? "").slice(0, 600);
    if (!title || !/^https:\/\//.test(url)) continue;
    const time = date ? Date.parse(date) : NaN;
    entries.push({ title: title.slice(0, 200), url, published_at: Number.isNaN(time) ? null : new Date(time).toISOString(), excerpt });
  }
  return entries;
}

export function isRelevant(text: string): boolean {
  return RELEVANCE.test(text) && !OFF_THEME.test(text);
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
const UA = "Mozilla/5.0 (Macintosh) hackshop-library-scan (+https://www.hackshop.dev)";

export async function readFeed(feed: FeedSource, since: Date, fetcher: Fetcher = fetch, perFeed = 12): Promise<{ leads: RawLead[]; status: "ok" | "failed"; note: string }> {
  let xml: string;
  try {
    const response = await fetcher(feed.url, { headers: { "user-agent": UA, accept: "application/rss+xml, application/atom+xml, application/xml" }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) return { leads: [], status: "failed", note: `HTTP ${response.status}` };
    xml = (await response.text()).slice(0, 3_000_000);
  } catch { return { leads: [], status: "failed", note: "fetch failed" }; }
  const entries = parseFeed(xml);
  const recent = entries.filter((entry) => !entry.published_at || Date.parse(entry.published_at) >= since.getTime());
  const relevant = recent.filter((entry) => isRelevant(`${entry.title} ${entry.excerpt}`)).slice(0, perFeed);
  const leads = relevant.map((entry): RawLead => ({
    title: entry.title, kind: classifyKind(`${entry.title} ${entry.excerpt}`),
    summary: entry.excerpt.length >= 10 ? entry.excerpt.slice(0, 600) : `${feed.label}: ${entry.title}`,
    why_fits: null, links: [{ url: entry.url, role: "article" }], post: null,
    channel: `feed:${feed.id}`, query_id: null, confidence: "medium", source: "weekly-scan", topics: [feed.id],
    unknowns: ["Primary product or repo page not yet identified (feed article only)"],
    why_note: entry.published_at ? `published ${entry.published_at.slice(0, 10)}` : null,
  }));
  return { leads, status: "ok", note: `${entries.length} entries, ${recent.length} in window, ${leads.length} relevant` };
}

export async function readFeeds(since: Date, fetcher: Fetcher = fetch) {
  const coverage: Array<{ channel: string; status: "ok" | "failed"; items: number; note: string }> = [];
  const leads: RawLead[] = [];
  for (const feed of FEEDS) {
    const result = await readFeed(feed, since, fetcher);
    coverage.push({ channel: `feed:${feed.id}`, status: result.status, items: result.leads.length, note: result.note });
    leads.push(...result.leads);
  }
  return { leads, coverage };
}

/** GitHub repository search for new repos on hackshop topics. Stars are reported by the GitHub API, read at scan time. */
export async function readGithub(since: Date, now: Date, fetcher: Fetcher = fetch, token = process.env.GITHUB_TOKEN) {
  const coverage: Array<{ channel: string; status: "ok" | "failed"; items: number; note: string }> = [];
  const leads: RawLead[] = [];
  const day = since.toISOString().slice(0, 10);
  for (const topic of GITHUB_TOPICS) {
    const q = `topic:${topic} created:>=${day} stars:>=${GITHUB_MIN_STARS}`;
    try {
      const response = await fetcher(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=8`, {
        headers: { "user-agent": UA, accept: "application/vnd.github+json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) { coverage.push({ channel: `github:${topic}`, status: "failed", items: 0, note: `HTTP ${response.status}` }); continue; }
      const data = await response.json() as { items?: Array<Record<string, any>> };
      const items = (data.items ?? []).filter((repo) => !repo.fork && !repo.archived && isRelevant(`${repo.full_name} ${repo.description ?? ""} ${(repo.topics ?? []).join(" ")}`));
      for (const repo of items) {
        const description = String(repo.description ?? "").replace(/\s+/g, " ").trim();
        leads.push({
          title: `${repo.name} (${repo.full_name})`, kind: classifyKind(`${repo.name} ${description} ${(repo.topics ?? []).join(" ")}`),
          summary: description.length >= 10 ? description.slice(0, 600) : `GitHub repository ${repo.full_name} tagged ${topic}.`,
          why_fits: null, links: [{ url: String(repo.html_url), role: "repo" }, ...(repo.homepage && /^https:\/\//.test(repo.homepage) ? [{ url: String(repo.homepage), role: null }] : [])],
          post: { url: String(repo.html_url), author: String(repo.owner?.login ?? "") || null, posted_at: repo.created_at ?? null,
            engagement: { likes: Number.isInteger(repo.stargazers_count) ? repo.stargazers_count : null, reposts: null, replies: null, views: null, captured_at: now.toISOString(), basis: "github-api" } },
          channel: `github:${topic}`, query_id: topic, confidence: "medium", source: "weekly-scan", topics: [topic],
          unknowns: ["Hardware fit and maturity not yet reviewed"], why_note: `${repo.stargazers_count} stars at scan time`,
        });
      }
      coverage.push({ channel: `github:${topic}`, status: "ok", items: items.length, note: `${data.items?.length ?? 0} results` });
    } catch { coverage.push({ channel: `github:${topic}`, status: "failed", items: 0, note: "request failed" }); }
  }
  return { leads, coverage };
}
