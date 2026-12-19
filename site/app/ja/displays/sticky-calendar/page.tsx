import { StickyGuide, stickyMetadata } from "@/components/sticky-calendar/StickyGuide";

export const metadata = stickyMetadata("ja");

export default function Page() {
  return <StickyGuide locale="ja" />;
}
