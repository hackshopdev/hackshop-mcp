import { TemplateLibrary } from "@/components/templates/TemplateLibrary";
import { japaneseCopy } from "@/lib/japanese/template-copy";
import { japaneseMetadata } from "@/lib/japanese/metadata";

export const metadata = japaneseMetadata("/templates", "工作テンプレート", "手持ちの機器を活かせる工作を、部品の予算と難易度から選べます。");

export default function Page() {
  return <TemplateLibrary japaneseCopy={japaneseCopy} />;
}
