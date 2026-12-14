import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { ECHO_HUB_COPY, ECHO_HUB_PATHS } from "@/lib/firmware-echo-hub";
import { pageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import styles from "../firmware.module.css";
import { EchoHubContent } from "./EchoHubContent";

// A static route beside ../[slug]. No playbook may use "amazon-echo" as its id.
export const metadata: Metadata = pageMetadata(
  ECHO_HUB_COPY.en.title,
  ECHO_HUB_COPY.en.description,
  ECHO_HUB_PATHS.en,
);

export default function AmazonEchoFirmwareHubPage() {
  return (
    <main className={styles.page}>
      <SiteHeader cta={{ label: "Start a build", href: "/#start" }} />
      <EchoHubContent />
      <SiteFooter />
    </main>
  );
}
