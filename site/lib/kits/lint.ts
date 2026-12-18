// Secrets and personal-details lint for kit.md. Runs on the whole file
// (header and body) in the browser and again on the server. It catches the
// obvious leaks format.md forbids; it is a safety net, not a guarantee.
// Messages never repeat the matched value, only a masked hint and the line.

import type { KitIssue } from "./types";

interface Rule {
  id: string;
  pattern: RegExp;
  message: string;
  /** Return false to ignore a match (known-safe values). */
  keep?: (match: RegExpExecArray, line: string) => boolean;
}

const PLACEHOLDER = /^(?:your|my|<|\[|\{|\$|x{3,}|\*{3,}|\.{3}|example|changeme|placeholder|replace|redacted|none|null|env)/i;

function entropy(text: string): number {
  const counts = new Map<string, number>();
  for (const char of text) counts.set(char, (counts.get(char) ?? 0) + 1);
  let bits = 0;
  for (const count of counts.values()) {
    const p = count / text.length;
    bits -= p * Math.log2(p);
  }
  return bits;
}

function validIpv4(text: string): boolean {
  return text.split(".").every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

const RULES: Rule[] = [
  {
    id: "private_key",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
    message: "Remove the private key.",
  },
  {
    id: "api_key",
    pattern: /\b(?:sk|rk|pk)[-_](?:ant[-_]|live[-_]|test[-_]|proj[-_])?[A-Za-z0-9_-]{16,}/g,
    message: "This looks like an API key. Remove it and say which account the builder needs instead.",
  },
  {
    id: "github_token",
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g,
    message: "This looks like a GitHub token. Remove it.",
  },
  {
    id: "slack_token",
    pattern: /\bxox[abposr]-[A-Za-z0-9-]{10,}/g,
    message: "This looks like a Slack token. Remove it.",
  },
  {
    id: "aws_key",
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    message: "This looks like an AWS access key. Remove it.",
  },
  {
    id: "google_key",
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
    message: "This looks like a Google API key. Remove it.",
  },
  {
    id: "telegram_token",
    pattern: /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/g,
    message: "This looks like a Telegram bot token. Remove it.",
  },
  {
    id: "jwt",
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
    message: "This looks like a login token (JWT). Remove it.",
  },
  {
    id: "bearer",
    pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi,
    message: "This looks like a Bearer token. Remove it and write \"Bearer <your token>\" instead.",
    keep: (match) => !PLACEHOLDER.test(match[0].replace(/^Bearer\s+/i, "")),
  },
  {
    id: "assigned_secret",
    pattern: /\b(?:api[_-]?key|secret(?:[_-]?key)?|password|passwd|pwd|access[_-]?token|auth[_-]?token|client[_-]?secret)\b["']?\s*[:=]\s*["']?([^\s"'`,;)]{8,})/gi,
    message: "This looks like a password or secret value. Replace it with a placeholder like <your key>.",
    keep: (match) => {
      const value = match[1] ?? "";
      return !PLACEHOLDER.test(value) && !/^[A-Z][A-Z0-9_]+$/.test(value) && !/^https?:/i.test(value);
    },
  },
  {
    id: "webhook_url",
    pattern: /\b(?:https?:\/\/)?(?:hooks\.slack\.com\/(?:services|workflows|triggers)\/|(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/|hooks\.zapier\.com\/hooks\/|maker\.ifttt\.com\/trigger\/|[a-z0-9.-]*outlook\.office(?:365)?\.com\/webhook|chat\.googleapis\.com\/v1\/spaces\/|[^\s)]*\/api\/webhook\/[A-Za-z0-9_-]{6,})[^\s)>"']*/gi,
    message: "Remove the webhook URL. Say what to create instead (for example \"a Slack incoming webhook\").",
  },
  {
    id: "private_calendar",
    pattern: /\b(?:webcal:\/\/\S+|(?:https?:\/\/)?calendar\.google\.com\/calendar\/ical\/\S+|(?:https?:\/\/)?outlook\.(?:office365|live)\.com\/owa\/calendar\/\S+|(?:https?:\/\/)?p\d+-caldav\.icloud\.com\/\S+)/gi,
    message: "Remove the private calendar link. Tell the builder to use their own calendar's secret address.",
  },
  {
    id: "email",
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g,
    message: "Remove the email address. Describe the person by role, like \"a parent\".",
    // git@github.com:owner/repo is a clone address, not a person.
    keep: (match) => !/^git@/i.test(match[0]),
  },
  {
    id: "ipv4",
    pattern: /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/g,
    message: "Remove the IP address. Say how the builder finds their own (for example in their router's app).",
    keep: (match) => validIpv4(match[0]) && !["127.0.0.1", "0.0.0.0", "255.255.255.255"].includes(match[0]),
  },
  {
    id: "ipv6_or_mac",
    pattern: /(?<![0-9A-Fa-f:])(?:[0-9A-Fa-f]{1,4}:){2,7}(?::|[0-9A-Fa-f]{1,4})(?![0-9A-Fa-f:])|(?<![0-9A-Fa-f:])[0-9A-Fa-f]{1,4}(?::[0-9A-Fa-f]{0,4})*::(?:[0-9A-Fa-f]{1,4}:?)*(?![0-9A-Fa-f:])/g,
    message: "Remove the IPv6 or MAC address. Describe how the builder finds their own.",
    // Times like 12:30:45 are all digits in short groups; real addresses have
    // hex letters or 4-digit groups, or at least 4 groups.
    keep: (match) => {
      const text = match[0];
      if (text === "::" || text.length < 6) return false;
      const groups = text.split(":").filter(Boolean);
      if (groups.length < 3) return false;
      return /[A-Fa-f]/.test(text) || groups.some((group) => group.length === 4) || groups.length >= 5;
    },
  },
  {
    id: "hex_secret",
    pattern: /(?<![0-9A-Fa-f])[0-9A-Fa-f]{32,}(?![0-9A-Fa-f])/g,
    message: "This long code looks like a secret key or token. Remove it.",
    // Commit hashes in GitHub/GitLab links are public.
    keep: (match, line) => {
      const before = line.slice(0, match.index);
      return !/\/(?:commit|commits|tree|blob|releases\/tag)\/$/.test(before);
    },
  },
  {
    id: "base64_secret",
    pattern: /(?<![A-Za-z0-9+/_=-])[A-Za-z0-9+/_-]{40,}={0,2}(?![A-Za-z0-9+/_=-])/g,
    message: "This long random-looking code looks like a secret key or token. Remove it.",
    keep: (match, line) => {
      const text = match[0];
      if (!/[a-z]/.test(text) || !/[A-Z]/.test(text) || !/\d/.test(text)) return false;
      // Words joined with hyphens or slashes (product URLs, paths) aren't random.
      if (text.split(/[-/_]/).some((piece) => piece.length >= 4 && /^[a-z]+$/i.test(piece))) {
        if (entropy(text) < 4.8) return false;
      }
      const before = line.slice(0, match.index);
      if (/\/(?:commit|tree|blob)\/$/.test(before)) return false;
      return entropy(text) >= 4.2;
    },
  },
];

function mask(value: string): string {
  const clean = value.trim();
  if (clean.length <= 6) return "…";
  return `${clean.slice(0, 4)}…`;
}

/**
 * Every leak found, one issue per rule per line. `field` is "kit" because the
 * lint reads the raw text; `line` points at the spot in the pasted file.
 */
export function lintKitText(text: string): KitIssue[] {
  const issues: KitIssue[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const rule of RULES) {
      rule.pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.pattern.exec(line)) !== null) {
        if (match[0].length === 0) {
          rule.pattern.lastIndex += 1;
          continue;
        }
        if (rule.keep && !rule.keep(match, line)) continue;
        issues.push({
          field: "kit",
          line: index + 1,
          message: `Line ${index + 1}: ${rule.message} (starts "${mask(match[0])}")`,
        });
        break;
      }
    }
  });
  return issues;
}

/** Rule ids, exported for tests. */
export const LINT_RULE_IDS = RULES.map((rule) => rule.id);
