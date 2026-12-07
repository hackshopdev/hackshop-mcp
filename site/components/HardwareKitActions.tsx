"use client";

import Link from "next/link";
import { track } from "@/lib/analytics";
import styles from "./HardwareKitStrip.module.css";

export interface HardwareKitActionProps {
  itemName: string;
  surface: string;
  amazonUrl: string;
  ebayUrl: string;
  amazonTagged: boolean;
  ebayTagged: boolean;
  buildHref?: string;
  buildLabel?: string;
}

export function HardwareKitActions({
  itemName,
  surface,
  amazonUrl,
  ebayUrl,
  amazonTagged,
  ebayTagged,
  buildHref,
  buildLabel,
}: HardwareKitActionProps) {
  return (
    <div className={styles.kitActions}>
      <a
        href={amazonUrl}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className={styles.kitBuyPrimary}
        onClick={() =>
          track("part_link_clicked", {
            cta_surface: surface,
            item_name: itemName,
            retailer: "amazon",
            affiliate_tagged: amazonTagged,
          })
        }
      >
        Buy on Amazon ↗
      </a>
      <a
        href={ebayUrl}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className={styles.kitBuySecondary}
        onClick={() =>
          track("part_link_clicked", {
            cta_surface: surface,
            item_name: itemName,
            retailer: "ebay",
            affiliate_tagged: ebayTagged,
          })
        }
      >
        Check eBay ↗
      </a>
      {buildHref ? (
        <Link href={buildHref} className={styles.kitBuildLink}>
          {buildLabel ?? "Build plan"} →
        </Link>
      ) : null}
    </div>
  );
}
