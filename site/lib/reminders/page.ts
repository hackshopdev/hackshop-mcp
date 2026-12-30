// The small confirm and unsubscribe pages opened from reminder emails. Opening
// one changes nothing (mail scanners open links on their own); its button does.

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function reminderPage(input: {
  status?: number;
  ja: boolean;
  title: string;
  message: string;
  form?: { action: string; label: string };
  link?: { href: string; label: string };
}): Response {
  const link = input.link ?? { href: input.ja ? "/ja/projects" : "/projects", label: input.ja ? "保存した工作を見る" : "See my builds" };
  const html = `<!doctype html>
<html lang="${input.ja ? "ja" : "en"}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>${escapeHtml(input.title)} · hackshop</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0a0a0a; color: #f4f4f2; font: 17px/1.65 system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif; }
  main { max-width: 440px; padding: 24px; }
  h1 { margin: 0 0 8px; font-size: 24px; line-height: 1.35; }
  p { margin: 0 0 18px; color: #b4b4ae; }
  a { color: #ff9a3d; }
  button { font: inherit; font-weight: 650; min-height: 48px; padding: 10px 20px; border: 0; border-radius: 10px; background: #ff7a00; color: #0a0a0a; cursor: pointer; margin-bottom: 18px; }
</style>
</head>
<body>
<main>
<h1>${escapeHtml(input.title)}</h1>
<p>${escapeHtml(input.message)}</p>
${input.form ? `<form method="post" action="${escapeHtml(input.form.action)}"><button type="submit">${escapeHtml(input.form.label)}</button></form>` : ""}
<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>
</main>
</body>
</html>`;
  return new Response(html, {
    status: input.status ?? 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    },
  });
}
