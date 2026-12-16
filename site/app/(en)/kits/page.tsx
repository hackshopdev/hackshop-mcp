import { KitsFeed } from "@/components/kits/KitsFeed";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";
import { listRecentAgentPlans } from "@/lib/agent-plans/feed";
import { deviceNameFor } from "@/lib/build-plan-data";
import { listKits } from "@/lib/kits/store";
import { pageMetadata } from "@/lib/page-metadata";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata(
  "Kits: rebuild what other people made · Hackshop",
  "Community kits with the parts, prices, accounts, wiring diagram and checked steps to rebuild a project yourself. Turn your own project into a kit with one agent prompt.",
  "/kits",
);


export default async function KitsPage() {
  const [{ kits, source }, planRows] = await Promise.all([listKits(), listRecentAgentPlans()]);
  const plans = planRows.flatMap((row) => {
    const name = deviceNameFor(row.device_id);
    return name ? [{ ...row, board_name: name }] : [];
  });
  return (
    <main className={ui.page}>
      <SiteHeader />
      <div className={ui.shell}>
        <KitsFeed kits={kits} plans={plans} source={source} />
      </div>
      <SiteFooter />
    </main>
  );
}
