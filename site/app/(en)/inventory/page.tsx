import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { pageMetadata } from "@/lib/page-metadata";
import { loadCatalog } from "@/lib/catalog";
import { InventoryEditor } from "@/components/InventoryEditor";
import { categoryName } from "@/lib/device-categories";

export const metadata = pageMetadata(
  "Your inventory · hackshop-mcp",
  "Add the hardware you already own. Hackshop will rank ideas you can build with what you have first, and only suggest new gear when the project genuinely benefits.",
  "/inventory",
);

export default function InventoryPage() {
  const devices = loadCatalog()
    .devices.map(({ id, name, category }) => ({ id, name, category, categoryName: categoryName(category, "en") }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <SiteHeader />
      <main className="wide">
        <header>
          <h1>Your inventory</h1>
          <p className="tagline">
            Pick the hardware you already own. Hackshop then ranks ideas you can build with it first, and suggests
            something new only when a project needs it.
          </p>
          <p className="fine">
            Saved in your browser. Nothing is sent to a server until you submit an idea.{" "}
            <a href="/devices#suggest">Suggest a missing device</a>
          </p>
        </header>
        <InventoryEditor devices={devices} />
      </main>
      <SiteFooter />
    </>
  );
}
