import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { CalendarGuide, calendarMetadata } from "@/components/kitchen-calendar/CalendarGuide";

export const metadata = calendarMetadata("en");

export default function Page() {
  return <>
    <SiteHeader />
    <main style={{ maxWidth: "none", padding: 0 }}><CalendarGuide locale="en" /></main>
    <SiteFooter />
  </>;
}
