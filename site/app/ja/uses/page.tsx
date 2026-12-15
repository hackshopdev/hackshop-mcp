import ui from "@/components/ui.module.css";
import { UsesIndex } from "@/components/uses/UsesIndex";
import { usesIndexMetadata } from "@/lib/uses";

export const metadata = usesIndexMetadata("ja");

export default function JapaneseUsesPage() {
  return (
    <div className={ui.page}>
      <div className={ui.shell}>
        <UsesIndex locale="ja" />
      </div>
    </div>
  );
}
