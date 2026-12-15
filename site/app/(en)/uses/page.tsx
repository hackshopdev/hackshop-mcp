import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import { UsesIndex } from "@/components/uses/UsesIndex";
import { usesIndexMetadata } from "@/lib/uses";

export const metadata = usesIndexMetadata("en");

export default function UsesPage() {
  return (
    <main className={ui.page}>
      <SiteHeader />
      <div className={ui.shell}>
        <UsesIndex locale="en" />
      </div>
      <SiteFooter />
    </main>
  );
}
