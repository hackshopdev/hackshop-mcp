import { formatUsd } from "./tools/sources";
import { buildGuideKind, modelReferenceLabel } from "./build-guide";
import type { BuildPlan } from "./build-plan/types";

// Pure email builders (no I/O) so they can be unit tested.

export interface ShoppingListEmail {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function shoppingListEmail(input: {
  plan: BuildPlan;
  projectTitle?: string;
  projectUrl?: string | null;
  partIds?: Set<string> | null;
}): ShoppingListEmail {
  const { plan } = input;
  const items = plan.shopping_list.items.filter(
    (item) => !input.partIds || input.partIds.size === 0 || input.partIds.has(item.part_id),
  );
  const title = (input.projectTitle?.trim() || plan.name).slice(0, 120);
  const known = items.filter((item) => item.est_price_usd !== null && item.required);
  const total = known.reduce((sum, item) => sum + (item.est_price_usd ?? 0) * item.qty, 0);
  const storeUrl = "https://www.hackshop.dev/store";
  const projectUrl = safeUrl(input.projectUrl ?? null);

  const subject = `Shopping list: ${title}`;

  const textLines = [
    `Shopping list for ${title}`,
    "",
    ...items.map((item) => {
      const price = item.est_price_usd !== null ? ` (~${formatUsd(item.est_price_usd)})` : "";
      const optional = item.required ? "" : " (optional)";
      const url = safeUrl(item.url);
      return `- ${item.qty} × ${item.name}${optional}${price}${url ? `\n  ${url}` : ""}`;
    }),
    "",
    total > 0 ? `About $${Math.round(total)} for the required parts.` : "",
    `Compare new and used prices: ${storeUrl}`,
    projectUrl ? `Your build: ${projectUrl}` : `Build steps: ${plan.urls.build_page}`,
    "",
    "hackshop doesn't sell hardware. Links go to the seller, Amazon or eBay.",
  ].filter((line, index, lines) => line !== "" || lines[index - 1] !== "");

  const rows = items
    .map((item) => {
      const url = safeUrl(item.url);
      const name = escapeHtml(`${item.qty} × ${item.name}`);
      const label = url ? `<a href="${escapeHtml(url)}" style="color:#c25e00">${name}</a>` : name;
      const optional = item.required ? "" : ' <span style="color:#888">(optional)</span>';
      const price = item.est_price_usd !== null ? `~${formatUsd(item.est_price_usd)}` : "";
      return `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${label}${optional}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;color:#555">${price}</td></tr>`;
    })
    .join("");

  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f6f4;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:24px">
<p style="margin:0 0 4px;color:#c25e00;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">hackshop</p>
<h1 style="margin:0 0 16px;font-size:22px">Shopping list: ${escapeHtml(title)}</h1>
<table style="width:100%;border-collapse:collapse;font-size:15px">${rows}</table>
${total > 0 ? `<p style="margin:16px 0 0;font-weight:700">About $${Math.round(total)} for the required parts.</p>` : ""}
<p style="margin:16px 0 0"><a href="${storeUrl}" style="color:#c25e00">Compare new and used prices in the store</a></p>
<p style="margin:8px 0 0"><a href="${escapeHtml(projectUrl ?? plan.urls.build_page)}" style="color:#c25e00">${projectUrl ? "Open your build" : "See the build steps"}</a></p>
<p style="margin:20px 0 0;color:#888;font-size:12px">hackshop doesn't sell hardware. Links go to the seller, Amazon or eBay.</p>
</div></body></html>`;

  return { subject, html, text: textLines.join("\n") };
}

export function buildChecklistEmail(plan: BuildPlan): ShoppingListEmail {
  const title = plan.name.slice(0, 120);
  const items = plan.shopping_list.items;
  const known = items.filter((item) => item.est_price_usd !== null && item.required);
  const total = known.reduce((sum, item) => sum + (item.est_price_usd ?? 0) * item.qty, 0);
  const storeUrl = "https://www.hackshop.dev/store";
  const portFinderUrl = "https://www.hackshop.dev/tools/esp32-port-finder";
  const id = encodeURIComponent(plan.device_id);
  const buildPageUrl = safeUrl(plan.urls.build_page) ?? `https://www.hackshop.dev/build/${id}`;
  const buildMdUrl = safeUrl(plan.urls.build_md);
  const isEsp32 = plan.platform_id === "muse-esp32";

  const flashNotes: string[] = [];
  if (plan.flash?.warning) flashNotes.push(plan.flash.warning);
  if (plan.flash?.port) flashNotes.push(`Port: ${plan.flash.port}`);
  if (plan.flash?.backup) {
    flashNotes.push(`Back up first (${plan.flash.backup.what}): ${plan.flash.backup.commands.join(" && ")}`);
  }
  if (plan.flash?.duration_note) flashNotes.push(plan.flash.duration_note);
  if (plan.flash?.recovery) flashNotes.push(`Recovery: ${plan.flash.recovery}`);
  for (const warning of plan.warnings) {
    if (!flashNotes.includes(warning)) flashNotes.push(warning);
  }

  const kind = buildGuideKind(plan);
  const checklist = kind === "flash" ? "Parts list & flash checklist"
    : kind === "setup" ? "Parts list & setup checklist" : "Device checklist";
  const caution = kind === "flash" ? "Before you flash" : "Before you begin";
  const stepsLabel = kind === "flash" ? "Build & flash steps"
    : kind === "setup" ? "Setup steps" : "Check your model";
  const more = kind === "research"
    ? { label: "Check device details", href: `https://www.hackshop.dev/devices/${id}#specs` }
    : { label: "Compare new and used prices", href: storeUrl };
  // Never drop prerequisite or verification steps just because they don't run a command.
  const steps = plan.steps.map(step => ({
    title: step.title,
    href: `${buildPageUrl}#step-${encodeURIComponent(step.id)}`,
    commands: step.commands,
    firstCheck: kind === "research" && step.id === "try" ? step.body_md : null,
    references: step.id === "research" ? step.links.flatMap(link => {
      const url = safeUrl(link.url);
      return url ? [{ label: modelReferenceLabel(link), url }] : [];
    }) : [],
  }));
  const subject = `${checklist}: ${title}`;

  const textLines: string[] = [
    `${checklist} for ${title}`,
    "",
    "PARTS LIST",
    ...items.map((item) => {
      const price = item.est_price_usd !== null ? ` (~${formatUsd(item.est_price_usd)})` : "";
      const optional = item.required ? "" : " (optional)";
      const url = safeUrl(item.url);
      return `- [ ] ${item.qty} × ${item.name}${optional}${price}${url ? `\n  ${url}` : ""}`;
    }),
    "",
    ...(total > 0 ? [`About $${Math.round(total)} for the required parts.`, ""] : []),
    ...(flashNotes.length > 0
      ? [caution.toUpperCase(), ...flashNotes.map((note) => `- ${note}`), ""]
      : []),
    stepsLabel.toUpperCase(),
    ...steps.flatMap((step, index) => [
      `${index + 1}. ${step.title}`,
      `   ${step.href}`,
      ...(step.firstCheck ? [`   ${step.firstCheck}`] : []),
      ...step.references.map(link => `   ${link.label}: ${link.url}`),
      ...step.commands.map(command => `   ${command}`),
    ]),
    "",
    `Full build guide: ${buildPageUrl}`,
    ...(buildMdUrl ? [`Agent-ready build.md: ${buildMdUrl}`] : []),
    ...(isEsp32 ? [`ESP32 port not showing up? ${portFinderUrl}`] : []),
    `${more.label}: ${more.href}`,
    "",
    "hackshop doesn't sell hardware. Links go to the seller, Amazon or eBay.",
  ];

  const partRows = items
    .map((item) => {
      const url = safeUrl(item.url);
      const name = escapeHtml(`${item.qty} × ${item.name}`);
      const label = url ? `<a href="${escapeHtml(url)}" style="color:#c25e00">${name}</a>` : name;
      const optional = item.required ? "" : ' <span style="color:#888">(optional)</span>';
      const price = item.est_price_usd !== null ? `~${formatUsd(item.est_price_usd)}` : "";
      return `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${label}${optional}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;color:#555">${price}</td></tr>`;
    })
    .join("");

  const flashHtml =
    flashNotes.length > 0
      ? `<h2 style="margin:24px 0 8px;font-size:16px">${caution}</h2><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.55;color:#333">${flashNotes
          .map((note) => `<li style="margin:0 0 6px">${escapeHtml(note)}</li>`)
          .join("")}</ul>`
      : "";

  const stepsHtml = `<h2 style="margin:24px 0 8px;font-size:16px">${escapeHtml(stepsLabel)}</h2>
<ol style="margin:0;padding-left:18px;font-size:14px;line-height:1.55;color:#333">${steps.map(step => {
    const check = step.firstCheck ? `<br>${escapeHtml(step.firstCheck)}` : "";
    const references = step.references.map(link =>
      `<br><a href="${escapeHtml(link.url)}" style="color:#c25e00">${escapeHtml(link.label)}</a>`,
    ).join("");
    const commands = step.commands.length > 0
      ? `<pre style="margin:6px 0 0;padding:10px;background:#f4f4f1;border-radius:8px;overflow:auto;font-size:12.5px"><code>${escapeHtml(step.commands.join("\n"))}</code></pre>` : "";
    return `<li style="margin:0 0 10px"><a href="${escapeHtml(step.href)}" style="color:#c25e00;font-weight:700">${escapeHtml(step.title)}</a>${check}${references}${commands}</li>`;
  }).join("")}</ol>`;

  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f6f4;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
<div style="max-width:580px;margin:0 auto;background:#fff;border-radius:12px;padding:24px">
<p style="margin:0 0 4px;color:#c25e00;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">hackshop</p>
<h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(title)} checklist</h1>
<table style="width:100%;border-collapse:collapse;font-size:15px">${partRows}</table>
${total > 0 ? `<p style="margin:14px 0 0;font-weight:700">About $${Math.round(total)} for the required parts.</p>` : ""}
${flashHtml}
${stepsHtml}
<p style="margin:20px 0 0"><a href="${escapeHtml(buildPageUrl)}" style="color:#c25e00;font-weight:700">Open full build steps</a>${buildMdUrl ? ` · <a href="${escapeHtml(buildMdUrl)}" style="color:#c25e00">Download build.md</a>` : ""}</p>
${isEsp32 ? `<p style="margin:8px 0 0"><a href="${portFinderUrl}" style="color:#c25e00">ESP32 port not showing up? Use the port finder</a></p>` : ""}
<p style="margin:8px 0 0"><a href="${escapeHtml(more.href)}" style="color:#c25e00">${more.label}</a></p>
<p style="margin:20px 0 0;color:#888;font-size:12px">hackshop doesn't sell hardware. Links go to the seller, Amazon or eBay.</p>
</div></body></html>`;

  return { subject, html, text: textLines.join("\n") };
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "your email";
  return `${user.slice(0, 2)}${"•".repeat(Math.max(1, Math.min(6, user.length - 2)))}@${domain}`;
}
