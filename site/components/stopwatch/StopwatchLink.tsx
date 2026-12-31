"use client";

import type { ReactNode } from "react";
import { track } from "@/lib/analytics";

type Action = "board_quickstart_opened" | "part_link_clicked" | "build_guide_opened";

export function StopwatchLink({ action, locale, href, className, children }: {
  action: Action;
  locale: "en" | "ja";
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} data-shop-device={action === "part_link_clicked" ? "m5stack-stopwatch" : undefined}
      data-shop-kind={action === "part_link_clicked" ? "board" : undefined} className={className} onClick={() => track(action, {
      device_id: "m5stack-stopwatch",
      cta_surface: locale === "ja" ? "board_page_ja" : "board_page",
      locale,
      ...(action === "part_link_clicked" ? { kind: "board" } : {}),
    })}>
      {children}
    </a>
  );
}
