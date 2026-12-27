/**
 * Who is calling the hosted MCP: an agent people use, a bot, or unknown.
 *
 * Directories, health checkers and research crawlers make most of the requests
 * to /mcp, and some of them call real tools. This only labels traffic for
 * counting and for the public feed on /kits; it never changes access or
 * answers. The user agent is read here and dropped: callers get back one of the
 * fixed labels below, never the string itself.
 */

export const MCP_CLIENTS = [
  "claude", "openai", "cursor", "vscode", "copilot", "gemini", "windsurf", "cline", "zed",
  "goose", "jetbrains", "grok", "mistral", "perplexity", "opencode", "bot", "unknown",
] as const;
export type McpClient = (typeof MCP_CLIENTS)[number];

// The exact forms Claude and OpenAI send. Checked first because Claude Code can
// carry a support link, which would otherwise read as a crawler's contact URL.
const VERIFIED_FORMS: ReadonlyArray<[RegExp, McpClient]> = [
  [/^claude-(user|code|cli)\b(?!.*supabaseedgeruntime)/i, "claude"],
  [/^(openai-mcp|chatgpt-user|codex)(?![a-z])(?!.*supabaseedgeruntime)/i, "openai"],
];

// Crawlers name themselves or leave a contact address; people's agents don't.
// Words are matched inside longer names too ("mcpcensusbot", "KitScout-LiveCheck").
const BOT_PATTERN =
  /bot\b|bot[/_-]|crawl|spider|scrap|prob(e|er)\b|scan(ner)?\b|census|index(er)?\b|monitor|checker|check\b|verif|validat|health|liveness|uptime|registry|directory|catalog|collector|survey|research|inspect|audit|grader|benchmark|free-test|watch\b|headless|supabaseedgeruntime|https?:\/\/|mailto:|\S@\S+\.\S|\(\+?[\w.-]+\.(com|dev|org|net|io|ai)\b/i;

const CLIENT_PATTERNS: ReadonlyArray<[RegExp, McpClient]> = [
  [/\bclaude\b/i, "claude"],
  [/\b(openai|chatgpt|codex)(?![a-z])/i, "openai"],
  [/\bcursor\b/i, "cursor"],
  [/copilot/i, "copilot"],
  [/\b(vscode|visual studio code)\b/i, "vscode"],
  [/\b(gemini|antigravity)\b/i, "gemini"],
  [/\b(windsurf|codeium)\b/i, "windsurf"],
  [/\b(cline|roo[- ]?code|kilo[- ]?code)\b/i, "cline"],
  [/^zed\b/i, "zed"],
  [/^goose\b/i, "goose"],
  [/\b(jetbrains|intellij)\b/i, "jetbrains"],
  [/\bgrok\b/i, "grok"],
  [/\b(mistral|le-?chat)\b/i, "mistral"],
  [/\bperplexity\b/i, "perplexity"],
  [/\bopencode\b/i, "opencode"],
];

function classify(name: string): McpClient {
  for (const [pattern, client] of VERIFIED_FORMS) if (pattern.test(name)) return client;
  if (BOT_PATTERN.test(name)) return "bot";
  for (const [pattern, client] of CLIENT_PATTERNS) if (pattern.test(name)) return client;
  return "unknown";
}

/**
 * Label a caller from its user agent and, on protocol 2026-07-28, the client
 * name sent with each request. Either one naming a bot is enough. Many clients
 * send only their HTTP library ("node", "python-httpx"), so "unknown" means
 * exactly that, not a bot.
 */
export function classifyMcpClient(userAgent: string | null | undefined, clientName?: unknown): McpClient {
  const fromAgent = classify((userAgent ?? "").slice(0, 500));
  const fromName = typeof clientName === "string" ? classify(clientName.slice(0, 200)) : "unknown";
  if (fromAgent === "bot" || fromName === "bot") return "bot";
  return fromAgent !== "unknown" ? fromAgent : fromName;
}
