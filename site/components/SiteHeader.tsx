import type { Locale } from "@/lib/ui/nav";
import { SiteHeaderBar } from "./SiteHeaderBar";

/**
 * The site header, the same in both languages. The button always says Start
 * a build and goes to the planner; pages that are already a build (or an
 * admin screen) leave it out with cta={null}.
 */
export function SiteHeader({ cta, locale = "en" }: { cta?: null; locale?: Locale } = {}) {
  return <SiteHeaderBar locale={locale} showCta={cta !== null} />;
}
