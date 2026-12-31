import ui from "@/components/ui.module.css";
import { discoveryMetadata } from "@/lib/use-cases/guides";
import { UseCaseLibrary } from "@/components/use-cases/UseCases";

export const metadata = discoveryMetadata("ja");

export default function Page() {
  return (
    <div className={ui.page}>
      <div className={ui.shell}><UseCaseLibrary locale="ja" /></div>
    </div>
  );
}
