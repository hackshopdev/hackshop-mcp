import { getMusePageData } from "@/lib/muse-page";
import { BodyPage } from "../../(en)/body/BodyPage";
import { bodyMetadata } from "../../(en)/body/metadata";

export const metadata = bodyMetadata("ja");
export const dynamic = "force-static";

export default function JapaneseBody() {
  const { esp32 } = getMusePageData();
  return <BodyPage locale="ja" rows={esp32.boards} />;
}
