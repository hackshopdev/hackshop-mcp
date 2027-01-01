// Ready-made prompts people paste into their own agent ("Ask my agent").
// Kept in one place so the homepage, board pages, build pages and projects
// all hand off the same way.
import paths from "./agent-paths.json";

function setupPath(deviceId: string) {
  return Object.hasOwn(paths, deviceId) ? paths[deviceId as keyof typeof paths] : null;
}

export const SITE_URL = "https://www.hackshop.dev";

// Starts from what the person wants their AI to do, then works back to hardware.
export const GENERAL_AGENT_PROMPT =
  "Use the hackshop tools. First ask me what I want my AI to do and where I'd use it, " +
  "then suggest a use case from https://www.hackshop.dev/uses and the board for it. " +
  "If you don't have the hackshop tools, read https://www.hackshop.dev/agents.md. " +
  "Ask only what's left (how I'll talk to it, what it should sense, my budget), give me the full shopping list " +
  "with links (don't buy anything without asking me), then walk me through " +
  "putting it together and pairing it.";

// Chat links must stay under about 2,000 characters, and a Japanese character
// takes nine of them once encoded. Only what the person typed is shortened,
// never the instructions around it.
const IDEA_URL_BUDGET = 420;

/** "a" or "an" by how the name is said: "an M5Stack", "an ESP32", "a Seeed". */
function article(name: string): "a" | "an" {
  return /^(?:[AEIOaeio]|[Uu]l|[FHLMNRSX]\d|NVIDIA)/.test(name) ? "an" : "a";
}

export function boardAgentPrompt(input: { name: string; deviceId: string; idea?: string }): string {
  const idea = fitForUrl(input.idea ?? "", IDEA_URL_BUDGET);
  const path = setupPath(input.deviceId);
  const intro = path
    ? `Help me build ${article(input.name)} ${input.name} gadget for Muse. `
    : `Help me check ${article(input.name)} ${input.name} for a project. `;
  return (
    intro +
    (idea ? `What I want it to do: ${idea} ` : "") +
    `Read ${SITE_URL}/build/${input.deviceId}/build.md and follow it: ` +
    "confirm the parts with me, give me the shopping list with links " +
    "(ask before buying), then " +
    (!path
      ? "match the exact model and help me try one reversible check using its current software. Don't assume Muse compatibility."
      : path === "linux" ? "walk me through Linux setup, pairing and a first test."
      : "walk me through assembly, flashing and pairing.")
  );
}

// "Turn my project into a kit": pasted into Claude, ChatGPT or a coding agent
// that can see the project. The agent reads /kits/format.md and writes kit.md.
export const KIT_AGENT_PROMPT =
  "Turn my project into a Hackshop kit so anyone can build their own. First read https://www.hackshop.dev/kits/format.md and follow it exactly. Then look through this project (code, config, notes, and ask me about the physical setup you can't see) and work out: what it does, every physical part with quantity, a current price and an official buy link, every account or service it needs and what it costs, how the parts connect, and the build steps in order, each ending with a check. Never include secrets (keys, tokens, passwords, webhook or calendar links), IP or street addresses, email addresses, or the names of people, kids or pets: describe them by role. Replace anything specific to my home (device names, timezone, calendar IDs) with what a new builder would choose. If the software isn't public, add a \"Build brief for your coding agent\" section with the spec someone would need to rebuild it. Mark anything you couldn't verify. Give me the finished kit.md in one code block, then tell me I can paste it at https://www.hackshop.dev/kits/new to share it.";

/** "Build this with my agent" on a kit page. `kitUrl` is the kit's page URL. */
export function kitBuildPrompt(kitUrl: string): string {
  return (
    `Help me build this kit: read ${kitUrl}/kit.md and follow it. ` +
    "Confirm the parts and accounts with me first and skip anything I already have. " +
    "Give me the shopping list with links, prices and the total, and ask before buying anything. " +
    "Then walk me through the steps one at a time, run each Check with me before moving on, " +
    "and point out the safety and privacy notes as we reach them."
  );
}

export const ASK_AGENT_BADGE = "Ask my agent";
export const ASK_AGENT_TITLE = "Ask my agent to help me build one";
export const ASK_AGENT_BLURB =
  "Paste this into Claude, ChatGPT or your agent. It asks what you want the gadget to do, helps you pick the board, lists the parts with prices, and walks you through setup. It never buys anything without your OK.";

// "Ask my agent to help me build one": the agent reads the build plan, asks a
// few questions, recommends a board, lists the parts with prices, and only
// buys after a clear yes to the exact order. Used on the store, project
// pages and build pages.
export function buildWithAgentPrompt(input: {
  name?: string;
  deviceId?: string;
  items?: Array<{ qty: number; name: string }>;
  idea?: string;
} = {}): string {
  const planUrl = input.deviceId
    ? `${SITE_URL}/build/${input.deviceId}/build.md`
    : `${SITE_URL}/agents.md`;
  const gadget = input.name ? `${article(input.name)} ${input.name} gadget for Muse` : "a gadget for Muse";
  const items = (input.items ?? []).slice(0, 8);
  const need =
    items.length > 0
      ? ` I still need: ${items.map((item) => `${item.qty} × ${item.name}`).join("; ")}.`
      : "";
  // The idea goes up front and is capped by its length in a chat URL, so the
  // steps and buying rules below are never cut off, in any language.
  const ideaText = fitForUrl(input.idea ?? "", IDEA_URL_BUDGET);
  const idea = ideaText
    ? ` It's for: ${ideaText.endsWith("…") ? ideaText : `${ideaText.replace(/[.\s]+$/, "")}.`}`
    : "";
  const path = input.deviceId ? setupPath(input.deviceId) : null;
  if (input.deviceId && !path) {
    return `Help me plan a project with ${input.name || input.deviceId}.${idea} Read ${planUrl}. ` +
      "Ask what I have and what I want to do. Match the exact model and revision to the linked documentation. " +
      "Check whether it supports the task. Don't assume Muse support. Leave the original software and settings unchanged. " +
      "Suggest one reversible check, tell me what to look for and wait for my result. If blocked, record why. " +
      `List only missing parts with seller links, prices and a total.${need} ` +
      'Show the exact items, sellers and total, ask "Place this order for $<total> at <seller>?" and wait for a clear yes. ' +
      "Where automated checkout is unavailable, give me the links. Tell me where to pick up next time.";
  }
  const pick = input.name
    ? `3. Tell me if the ${input.name} is the right board or recommend a better one, and say why, including how hard it is to build.`
    : "3. Recommend a board and say why, including how hard it is to build.";
  return (
    `Help me build ${gadget}.${idea} ` +
      `1. Read ${planUrl}. ` +
      "2. Ask me 2 to 4 short questions: where it will live, how I'll use it (talk, touch, or light and button), " +
      "whether it should sense the room, and my budget. Skip anything I've already told you. " +
      `${pick} ` +
      `4. List each part with a seller link, its price and the total.${need} ` +
      '5. To buy: show me the exact items and total, then ask "Place this order for $<total> at <seller>?" ' +
      "and wait for a clear yes. If you can't check out on a site, or it doesn't allow automated checkout " +
      "(Amazon and eBay don't), give me the links instead. " +
      (path === "linux"
        ? "6. Walk me through Linux setup and pairing step by step, test one result and tell me where to pick up next time."
        : path ? "6. Then walk me through flashing and pairing step by step, and tell me where to pick up next time."
        : "6. Use the chosen device's setup guide, test one result and tell me where to pick up next time.")
  );
}

/** @deprecated Use buildWithAgentPrompt. */
export const buyEverythingPrompt = buildWithAgentPrompt;

export const STORE_AGENT_PROMPT = buildWithAgentPrompt();

export function projectAgentPrompt(input: {
  name: string;
  deviceId: string;
  notes?: string;
  idea?: string;
}): string {
  const notes = fitForUrl(input.notes ?? "", IDEA_URL_BUDGET);
  return boardAgentPrompt(input) + (notes ? ` My notes: ${notes}` : "");
}

export function ideaAgentPrompt(idea: string, target: "link" | "clipboard" = "link"): string {
  return `${GENERAL_AGENT_PROMPT} What I want my AI to do (so skip that question): ${target === "clipboard" ? idea : fitForUrl(idea, 2 * IDEA_URL_BUDGET)}`;
}

export type ChatTarget = "claude" | "chatgpt";

export function chatUrl(target: ChatTarget, prompt: string): string {
  const base = target === "claude" ? "https://claude.ai/new?q=" : "https://chatgpt.com/?q=";
  return `${base}${encodeURIComponent(prompt)}`;
}

function fitForUrl(text: string, budget: number): string {
  const trimmed = text.trim();
  if (encodedLength(trimmed) <= budget) return trimmed;
  let out = "";
  let used = encodedLength("…");
  for (const char of trimmed) {
    used += encodedLength(char);
    if (used > budget) break;
    out += char;
  }
  return `${out.trimEnd()}…`;
}

function encodedLength(text: string): number {
  // A lone surrogate from a cut emoji would make encodeURIComponent throw.
  return encodeURIComponent(text.replace(/\p{Surrogate}/gu, "")).length;
}

/** Both URLs and the question are public. Keep saved projects and personal notes out of chat links. */
export function japanesePlanPrompt(plan: { device_id: string; platform_id: string | null; urls: { build_md: string } }): string {
  const page = `${SITE_URL}/ja/build/${plan.device_id}`;
  const task = plan.platform_id === null
    ? "Muse への対応は未確認です。型番とリビジョンを照合し、標準機能で試せることを一つ教えてください。"
    : "本体の型番と必要な部品を照合し、最初に試せることを一つ、その手順と成功の目安とともに教えてください。";
  return `${page} と ${plan.urls.build_md} を読み、日本語で案内してください。${task}購入、改造、書き込みは行わず、確認が必要な点は先に私に質問してください。`;
}

export function buildPlanToolHint(deviceId: string): string {
  return `get_build_plan(${JSON.stringify({ device_id: deviceId })})`;
}
