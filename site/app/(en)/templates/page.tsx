import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TemplateLibrary } from "@/components/templates/TemplateLibrary";
import styles from "@/components/templates/templates.module.css";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata(
  "Project templates · Hackshop",
  "Choose a project by estimated cost, setup time and difficulty. Compare Muse boards, build a family calendar or find another use for an old phone.",
  "/templates",
);

export default function TemplatesPage() {
  return (
    <>
      <SiteHeader />
      <main className={styles.main}>
        <TemplateLibrary />
      </main>
      <SiteFooter />
    </>
  );
}
