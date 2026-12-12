import { CalendarGuide, calendarMetadata } from "@/components/kitchen-calendar/CalendarGuide";

export const metadata = calendarMetadata("ja");

export default function Page() {
  return <CalendarGuide locale="ja" />;
}
