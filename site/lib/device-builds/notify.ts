import "server-only";
import { sendEmail } from "../email";

/** Tell the site owner a build is waiting. Failures are logged and never fail the submission. */
export async function notifyNewBuild(deviceName: string, title: string, photos: number): Promise<void> {
  const to = process.env.CONTACT_TO_EMAIL?.trim();
  if (!to) return;
  const url = "https://www.hackshop.dev/admin/device-feedback";
  const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const line = `Someone sent a finished build for the ${deviceName}: "${title}" (${photos} ${photos === 1 ? "photo" : "photos"}). It stays private until you publish it.`;
  const result = await sendEmail({
    to,
    subject: `Hackshop build to review: ${title.replace(/\s+/g, " ").slice(0, 70)}`,
    text: `${line}\n\nReview it: ${url}`,
    html: `<p>${escape(line)}</p><p><a href="${url}">Review it</a></p>`,
    tags: [{ name: "kind", value: "device_build" }],
  }).catch(() => ({ ok: false }));
  if (!result.ok) console.error("[device-builds] notify failed");
}
