import { JapaneseKitsFeed } from "@/components/kits/KitsFeed";
import { KitShell } from "@/components/kits/KitShell";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { listKits } from "@/lib/kits/store";

export const dynamic = "force-dynamic";

export const metadata = japaneseMetadata(
  "/kits",
  "電子工作の入門キット",
  "必要な部品や費用の目安、配線図を見て電子工作を始めましょう。手順ごとの動作チェックと AI に渡せる工作プランを使えます。",
);

export default async function JapaneseKitsPage() {
  const { kits, source } = await listKits();
  return (
    <KitShell locale="ja">
      <JapaneseKitsFeed kits={kits} source={source} />
    </KitShell>
  );
}
