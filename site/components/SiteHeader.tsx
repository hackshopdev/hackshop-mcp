import { HEADER_CTA } from "@/lib/ui/nav";
import { SiteHeaderBar } from "./SiteHeaderBar";

type HeaderCta = { label: string; href: string } | null;

export function SiteHeader({
  cta = HEADER_CTA.en,
}: {
  cta?: HeaderCta;
} = {}) {
  return <SiteHeaderBar cta={cta} />;
}
