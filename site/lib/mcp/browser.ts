/** No user data or request interpolation. GET with HTML is for people arriving from connector directories. */
const example = {
  jsonrpc: "2.0",
  id: 1,
  method: "tools/call",
  params: { name: "get_build_plan", arguments: { device_id: "raspberry-pi-4b" } },
};

export const mcpBrowserPage = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hackshop MCP server | Find hardware and get a build plan</title>
  <meta name="description" content="Connect an AI agent to Hackshop. Compare hardware for your idea and budget, inspect a parts list and read setup warnings before you build.">
  <link rel="canonical" href="https://www.hackshop.dev/mcp">
  <style>
    :root{color-scheme:dark;background:#0b0e0c;color:#f4f4f2;font:17px/1.55 system-ui,sans-serif}
    *{box-sizing:border-box}
    body{max-width:52rem;margin:auto;padding:0 clamp(1.15rem,5vw,3rem) 3rem}
    nav,footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.7rem 1.5rem}
    nav{border-bottom:1px solid #343d34;padding-block:1.1rem}
    nav a:first-child{font-size:1.3rem;font-weight:850;letter-spacing:-.06em;color:#ff7a00;text-decoration:none}
    a{color:#ffb066;text-underline-offset:.2em}
    a:hover{color:#fff}
    a:focus-visible{outline:2px solid #ffb066;outline-offset:.25em}
    h1{font-size:clamp(2.45rem,7vw,4rem);letter-spacing:-.055em;line-height:1.04;max-width:17ch;margin:.6rem 0 1.2rem}
    h2{line-height:1.17;letter-spacing:-.03em;font-size:1.45rem;margin:0 0 .6rem}
    p{max-width:60ch;color:#cbd1ca}
    header{padding:clamp(2.4rem,6vw,4rem) 0 1.75rem}
    small{font-size:.78rem;font-weight:700;color:#ffb066;text-transform:uppercase;letter-spacing:.09em}
    section,footer{padding:1.6rem 0;border-top:1px solid #343d34}
    code{font:normal .92em/1.6 ui-monospace,monospace;overflow-wrap:anywhere;color:#f4f4f2}
    pre,.endpoint{display:block;background:#151a16;border:1px solid #343d34;border-radius:.55rem;padding:.85rem 1rem;white-space:pre-wrap;overflow-wrap:anywhere}
    .endpoint{user-select:all;border-left:3px solid #ff7a00}
    blockquote{margin:1rem 0;padding:0 0 0 1rem;border-left:2px solid #ff7a00;max-width:50ch}
    li{margin-bottom:.6rem}
    summary{cursor:pointer;color:#ffb066;padding:.7rem 0}
    footer{justify-content:start}
  </style>
</head>
<body>
<nav><a href="/">hackshop</a><a href="/ja#use-with-your-agent" lang="ja">日本語で接続方法を見る →</a></nav>
<main>
  <header>
    <small>Hardware planner · MCP server</small>
    <h1>Find the hardware for your idea.</h1>
    <p>Add this URL to an agent that supports remote MCP servers over HTTP. It can compare boards, price the parts and show you how to check each step.</p>
    <code class="endpoint">https://www.hackshop.dev/mcp</code>
    <a href="/#use-with-your-agent">Use with your agent</a> &nbsp;·&nbsp; <a href="/#start">Plan in your browser</a>
  </header>
  <section>
    <h2>Try a first request</h2>
    <blockquote>“I have a Raspberry Pi 4B. Can I use it with Muse to manage files? Show me the parts I already have, what I’m missing and a first check I can do before installing anything.”</blockquote>
    <p>Compare the answer with the <a href="/build/raspberry-pi-4b">Pi 4B parts and setup guide</a> or <a href="/ja/resources/muse-on-a-raspberry-pi" lang="ja">ラズパイでMuseを使う方法</a>.</p>
  </section>
  <section>
    <h2>How the agent chooses</h2>
    <ol>
      <li><code>intake_gadget</code> asks about the job, placement, interaction, sensing and budget. Skip questions the person already answered.</li>
      <li><code>plan_gadget</code> ranks hardware and shows gaps, stock and trade-offs. If nothing meets the requirements, explain the limits before suggesting alternatives.</li>
      <li><code>get_build_plan</code> takes the exact <code>device_id</code> and returns a shopping list, warnings and checks. A matching plan can provide this request in <code>next_call</code>.</li>
    </ol>
    <p>Hackshop never buys anything. Keep tokens private. Ask the owner before any purchase or firmware change.</p>
    <details>
      <summary>Read-only JSON-RPC example</summary>
      <p>Use POST with JSON. This stateless endpoint has no GET event stream.</p>
      <pre><code>${JSON.stringify(example, null, 2)}</code></pre>
    </details>
  </section>
</main>
<footer><a href="/agents.md">Agent manual</a><a href="/openapi.json">Planner API</a><a href="/guides">Build guides</a><a href="/.well-known/mcp/server-card.json">Server card</a></footer>
</body>
</html>`;
