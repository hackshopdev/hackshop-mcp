import { SiteSearch } from "@/components/search/SiteSearch";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { NOINDEX } from "@/lib/noindex";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = {
  ...pageMetadata("Search · Hackshop", "Find a board, device, project, guide or teardown on Hackshop.", "/search"),
  ...NOINDEX,
};

export default function SearchPage() {
  return (
    <>
      <SiteHeader />
      <main className="wide">
        <h1>Search</h1>
        <SiteSearch locale="en" />
      </main>
      <SiteFooter />
    </>
  );
}
