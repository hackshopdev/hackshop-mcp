import ui from "@/components/ui.module.css";
import { getMusePageData } from "@/lib/muse-page";
import { BodyPage } from "../../(en)/body/BodyPage";
import { bodyMetadata } from "../../(en)/body/metadata";

export const metadata = bodyMetadata("ja");
export const dynamic = "force-static";

// The /ja layout already renders the Japanese header and footer; the page
// still needs the same ui.page / ui.shell container as the English route so
// the content does not touch the screen edges.
export default function JapaneseBody() {
  const { esp32 } = getMusePageData();
  return (
    <div className={ui.page}>
      <div className={ui.shell}>
        <BodyPage locale="ja" rows={esp32.boards} />
      </div>
    </div>
  );
}
