"use client";

import type { MouseEvent, ReactNode } from "react";
import { track } from "@/lib/analytics";
import catalogue from "@/components/catalogue/catalogue.module.css";

const sections = ["pairing-esp32", "pairing-screen", "pairing-linux", "pairing-reconnect"];

// Count a deliberate request for instructions, never a hash auto-open or a device connection.
export function PairingTopics({ locale, children }: { locale: "en" | "ja"; children: ReactNode }) {
  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || event.defaultPrevented) return;
    const summary = event.target.closest("summary");
    if (!summary || summary.closest("details")?.open) return;
    const topic = summary.querySelector("h3")?.id;
    if (topic && sections.includes(topic)) track("muse_pairing_help_opened", { locale, topic });
  }
  return <div className={catalogue.folds} onClick={onClick}>{children}</div>;
}
