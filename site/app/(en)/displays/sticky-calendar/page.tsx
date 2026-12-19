import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { StickyGuide, stickyMetadata } from "@/components/sticky-calendar/StickyGuide";

export const metadata = stickyMetadata("en");

export default function Page() {
  return <>
    <SiteHeader />
    <main style={{ maxWidth: "none", padding: 0 }}><StickyGuide locale="en" /></main>
    <SiteFooter />
  </>;
}
