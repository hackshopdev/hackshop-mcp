"use client";

import type { ReactNode } from "react";
import { track } from "@/lib/analytics";

/** A store link in a hardware kit that counts clicks: the part, the store and the page, nothing else. */
export function KitStoreLink({ href, item, kind, retailer, surface, className, children }: {
  href: string;
  item: string;
  kind: "board" | "part";
  retailer: "seller" | "amazon" | "ebay";
  surface: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      data-shop-kind={kind}
      data-shop-device={kind === "board" ? item : undefined}
      data-shop-part={kind === "part" ? item : undefined}
      target="_blank"
      rel={retailer === "seller" ? "noopener noreferrer" : "sponsored noopener noreferrer"}
      className={className}
      onClick={() => track("part_link_clicked", { item, kind, ...(kind === "board" && { device_id: item }), retailer, cta_surface: surface })}
    >
      {children}
    </a>
  );
}
