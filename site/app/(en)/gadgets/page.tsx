import catalogue from "@/components/catalogue/catalogue.module.css";
import { GadgetWallPage, wallMetadata } from "@/components/gadget-wall/GadgetWallPage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import ui from "@/components/ui.module.css";

export const metadata = wallMetadata("en");
export default function Page() {
  return <main className={`${ui.page} ${catalogue.page}`}><SiteHeader /><GadgetWallPage locale="en" /><SiteFooter /></main>;
}
