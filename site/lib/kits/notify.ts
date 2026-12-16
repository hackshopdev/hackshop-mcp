import "server-only";
import { sendEmail, type SendResult } from "../email";
import { costLabel, kitUrl, madeByLabel, moderateUrl } from "./present";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, STATUS_LABELS, type Kit } from "./types";

// Emails the site owner (CONTACT_TO_EMAIL) about each new kit with one-click
// Approve and Hide links, through the same Resend sender ideas use. Failures
// are logged and never fail the submit.

const PREVIEW_CHARS = 20_000;

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function newKitEmail(input: { id: string; slug: string; token: string; kit: Kit; kitMd: string }) {
  const { header } = input.kit;
  const approve = moderateUrl(input.id, input.token, "approve");
  const hide = moderateUrl(input.id, input.token, "hide");
  const subject = `Hackshop kit to review: ${header.title.replace(/\s+/g, " ").slice(0, 70)}`;
  const facts = [
    `Category: ${CATEGORY_LABELS[header.category]}`,
    `Difficulty: ${DIFFICULTY_LABELS[header.difficulty]}`,
    `Status: ${STATUS_LABELS[header.status]}`,
    `Cost: ${costLabel(header)}`,
    `Parts: ${header.parts.length}, accounts: ${header.accounts.length}`,
    `Made by: ${madeByLabel(header)}`,
  ];
  const preview = input.kitMd.length > PREVIEW_CHARS
    ? `${input.kitMd.slice(0, PREVIEW_CHARS)}\n… (cut; ${input.kitMd.length} characters in all)`
    : input.kitMd;

  const text = [
    "A new kit is waiting for review on hackshop.dev/kits. It is not public yet.",
    "",
    header.title,
    header.summary,
    "",
    ...facts,
    "",
    `Approve and publish: ${approve}`,
    `Hide it: ${hide}`,
    `Once approved it will be at: ${kitUrl(input.slug)}`,
    "",
    "----- kit.md -----",
    preview,
  ].join("\n");

  const html = [
    "<p>A new kit is waiting for review on hackshop.dev/kits. It is not public yet.</p>",
    `<p><strong>${escapeHtml(header.title)}</strong><br />${escapeHtml(header.summary)}</p>`,
    `<ul>${facts.map((fact) => `<li>${escapeHtml(fact)}</li>`).join("")}</ul>`,
    `<p><a href="${escapeHtml(approve)}">Approve and publish</a> · <a href="${escapeHtml(hide)}">Hide</a> (each opens a confirm page, no sign-in)</p>`,
    `<p>Once approved: ${escapeHtml(kitUrl(input.slug))}</p>`,
    `<pre style="white-space:pre-wrap;font-size:13px">${escapeHtml(preview)}</pre>`,
  ].join("");

  return { subject, text, html };
}

export async function notifyNewKit(input: {
  id: string;
  slug: string;
  token: string;
  kit: Kit;
  kitMd: string;
}): Promise<SendResult | { ok: false; status: 0; error: "no_recipient" }> {
  const to = process.env.CONTACT_TO_EMAIL?.trim();
  if (!to) return { ok: false, status: 0, error: "no_recipient" };
  try {
    const result = await sendEmail({
      to,
      ...newKitEmail(input),
      idempotencyKey: `kit-${input.id}`,
      tags: [{ name: "kind", value: "kit" }],
    });
    if (!result.ok) console.error(`[kits] notify failed: ${result.error}`);
    return result;
  } catch (err) {
    console.error(`[kits] notify error: ${(err as Error).message}`);
    return { ok: false, status: 502, error: "send_failed" };
  }
}
