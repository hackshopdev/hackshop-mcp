import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import ui from "@/components/ui.module.css";
import { discoveryMetadata } from "@/lib/use-cases/guides";
import { UseCaseLibrary } from "@/components/use-cases/UseCases";

export const metadata = discoveryMetadata("en");

export default function Page() {
  return (
    <main className={ui.page}>
      <SiteHeader />
      <div className={ui.shell}><UseCaseLibrary locale="en" /></div>
      <SiteFooter />
    </main>
  );
}
