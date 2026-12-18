import { clientIp, createRateLimiter, HIDES_PER_HOUR, HOUR_MS } from "../../../../lib/ideas/rate-limit";
import { isModerationAction, kitPath, type KitModerationAction } from "../../../../lib/kits/present";
import { anonKitsClient, isUuid, moderateKit } from "../../../../lib/kits/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = createRateLimiter(HIDES_PER_HOUR, HOUR_MS);

const VERB: Record<KitModerationAction, { ask: string; button: string; done: string; doneText: string }> = {
  approve: {
    ask: "Publish this kit?",
    button: "Approve and publish",
    done: "Kit published",
    doneText: "It now shows on hackshop.dev/kits.",
  },
  hide: {
    ask: "Hide this kit?",
    button: "Hide this kit",
    done: "Kit hidden",
    doneText: "It no longer shows on hackshop.dev/kits.",
  },
};

function readParams(request: Request) {
  const params = new URL(request.url).searchParams;
  return { id: params.get("id"), token: params.get("token"), action: params.get("action") };
}

/**
 * GET /api/kits/moderate?id=&token=&action=approve|hide: the links in the
 * new-kit email. It only shows a confirm button, so email link scanners that
 * open links on their own can't change anything. The POST does the work.
 */
export async function GET(request: Request) {
  const { id, token, action } = readParams(request);
  if (!isUuid(id) || !isUuid(token) || !isModerationAction(action)) {
    return page(400, "Link not valid", "This link is missing a part. Open it from the email again.");
  }
  const query = new URLSearchParams({ id, token, action }).toString();
  return page(
    200,
    VERB[action].ask,
    action === "approve" ? "It will show on hackshop.dev/kits for everyone." : "It will stop showing on hackshop.dev/kits.",
    `<form method="post" action="/api/kits/moderate?${escapeHtml(query)}"><button type="submit">${VERB[action].button}</button></form>`,
  );
}

/** POST /api/kits/moderate?id=&token=&action=: approves or hides when the token matches. */
export async function POST(request: Request) {
  if (!limiter.take(clientIp(request))) {
    return page(429, "Too many requests", "Wait a few minutes and try again.");
  }
  const { id, token, action } = readParams(request);
  if (!isModerationAction(action)) {
    return page(400, "Link not valid", "This link is missing a part. Open it from the email again.");
  }
  const result = await moderateKit(anonKitsClient(), id, token, action);
  switch (result) {
    case "done":
      return page(200, VERB[action].done, VERB[action].doneText);
    case "invalid":
      return page(400, "Link not valid", "This link is missing a part. Open it from the email again.");
    case "no_match":
      return page(404, "Link not valid", "The token does not match this kit, or the kit is gone.");
    default:
      return page(500, "Could not update the kit", "Something went wrong. Try again in a minute.");
  }
}

function escapeHtml(input: string): string {
  return input.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function page(status: number, title: string, message: string, extra = ""): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>${title} · hackshop</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0a0a0a; color: #f4f4f2; font: 17px/1.6 system-ui, sans-serif; }
  main { max-width: 420px; padding: 24px; }
  h1 { margin: 0 0 8px; font-size: 24px; }
  p { margin: 0 0 16px; color: #9a9a95; }
  a { color: #ff7a00; }
  button { font: inherit; font-weight: 600; padding: 10px 18px; border: 0; border-radius: 10px; background: #ff7a00; color: #0a0a0a; cursor: pointer; margin-bottom: 16px; }
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<p>${message}</p>
${extra}
<p><a href="https://www.hackshop.dev${kitPath("").replace(/\/$/, "")}">Back to kits</a></p>
</main>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
