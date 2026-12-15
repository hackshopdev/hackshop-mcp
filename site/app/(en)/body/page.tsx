import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import { getMusePageData } from "@/lib/muse-page";
import { BodyPage } from "./BodyPage";
import { bodyMetadata } from "./metadata";

export const metadata = bodyMetadata("en");
export const dynamic = "force-static";

export default function Body() {
  const { esp32 } = getMusePageData();
  return (
    <main className={ui.page}>
      <SiteHeader />
      <div className={ui.shell}>
        <BodyPage locale="en" rows={esp32.boards} />
      </div>
      <SiteFooter />
    </main>
  );
}
