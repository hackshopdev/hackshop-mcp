import type { BuildPlan } from "./build-plan/types";

export type BuildGuideKind = "research" | "setup" | "flash";

// The catalog includes devices with references but no supported SDK. Even
// supported boards don't all flash firmware (e.g. Linux hosts).
export function buildGuideKind(plan: BuildPlan): BuildGuideKind {
  if (!plan.platform_id) return "research";
  return plan.steps.some(step => step.id === "flash") ? "flash" : "setup";
}

export function buildGuide(plan: BuildPlan, boardHref?: string | null) {
  const kind = buildGuideKind(plan);
  const research = kind === "research";
  const flash = kind === "flash";
  const muse = plan.platform_id?.startsWith("muse-");
  return {
    kind, research,
    directory: muse ? { href: "/muse", name: "Muse boards" } : { href: "/devices", name: "Hardware directory" },
    hardwareHref: (muse && boardHref) || `/devices/${plan.device_id}`,
    label: research ? "Build plan" : flash ? "Build & flash guide" : "Build & setup guide",
    heading: research ? `Build with ${plan.name}` : `How to build & ${flash ? "flash" : "set up"} ${plan.name}`,
  };
}

/** Hosted plans use absolute public URLs. Stay in the current site and language in the UI. */
export function pairingPath(url: string, locale: "en" | "ja"): string | null {
  const path = /^https:\/\/www\.hackshop\.dev(\/muse#pairing-(?:esp32|screen|linux))$/.exec(url)?.[1];
  return path ? (locale === "ja" ? "/ja" : "") + path : null;
}

// A numbered catalog source can be a model lookup, a datasheet or a
// project page. Keep the specific playbook titles where they exist.
export function modelReferenceLabel(link: { label: string; url: string }): string {
  const numbered = link.label.match(/^Firmware reference (\d+)$/i);
  if (!numbered) return link.label;
  const host = new URL(link.url).hostname.replace(/^www\./, "");
  return `Reference ${numbered[1]} · ${host}`;
}

export function guideEffort(plan: BuildPlan): string {
  const cable = plan.parts.find(part => part.required && /data cable/i.test(part.name));
  const task = !plan.platform_id ? "Check your model first"
    : plan.steps.some(step => step.commands.length > 0) ? "Includes terminal commands"
    : `${plan.steps.length} steps`;
  return [plan.est_time_label, cable?.name, task].filter(Boolean).join(" · ");
}
