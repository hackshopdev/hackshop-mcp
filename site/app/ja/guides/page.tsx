import { Index } from "@/components/robot-guides/Guides";
import { guideMetadata } from "@/lib/robot-guides";

export const metadata = guideMetadata("ja");
export default function Page() {
  return <Index locale="ja" />;
}
