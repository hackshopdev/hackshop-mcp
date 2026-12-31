import { KitsFeed } from "@/components/kits/KitsFeed";
import { KitShell } from "@/components/kits/KitShell";
import { listRecentAgentPlans } from "@/lib/agent-plans/feed";
import { deviceNameFor } from "@/lib/build-plan-data";
import { listKits } from "@/lib/kits/store";
import { pageMetadata } from "@/lib/page-metadata";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata(
  "Starter kits · Hackshop",
  "Explore project plans with parts, estimated prices, wiring and step-by-step checks. Download a kit.md or preview your own before sharing it.",
  "/kits",
);

export default async function KitsPage() {
  const [{ kits, source }, planRows] = await Promise.all([listKits(), listRecentAgentPlans()]);
  const plans = planRows.flatMap((row) => {
    const name = deviceNameFor(row.device_id);
    return name ? [{ ...row, board_name: name }] : [];
  });
  return (
    <KitShell>
      <KitsFeed kits={kits} plans={plans} source={source} />
    </KitShell>
  );
}
