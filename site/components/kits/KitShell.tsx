import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import styles from "./kits.module.css";

export function KitShell({ children, narrow, locale = "en" }: {
  children: ReactNode;
  narrow?: boolean;
  locale?: "ja" | "en";
}) {
  const content = (
    <div className={`${ui.shell} ${styles.content} ${narrow ? styles.formWrap : ""}`}>
      {children}
    </div>
  );
  // The Japanese root layout already provides its header, main and footer.
  if (locale === "ja") return <div className={`${ui.page} ${styles.japanese}`}>{content}</div>;
  return (
    <>
      <SiteHeader />
      <main className={ui.page}>{content}</main>
      <SiteFooter />
    </>
  );
}
