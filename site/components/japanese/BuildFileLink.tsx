"use client";

import { track } from "@/lib/analytics";

// Match the English print panel's click measurement. No account or project data.
export function BuildFileLink({ href, title, deviceId, format }: {
  href: string; title: string; deviceId: string; format: "stl" | "step" | "fab";
}) {
  return <a href={href} download={format !== "fab"}
    onClick={() => track("stand_downloaded", { device_id: deviceId, format })}>{title}</a>;
}
