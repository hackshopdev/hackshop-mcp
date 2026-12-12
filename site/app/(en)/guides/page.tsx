import { Index } from "@/components/robot-guides/Guides";
import { guideMetadata } from "@/lib/robot-guides";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = guideMetadata("en");
export default function Page() {
  return (
    <>
      <SiteHeader />
      <main style={{ maxWidth: "none", padding: 0 }}>
        <Index locale="en" />
      </main>
      <SiteFooter />
    </>
  );
}
