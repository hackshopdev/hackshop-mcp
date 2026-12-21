import { NOINDEX } from "@/lib/noindex";

// Not for search engines: see lib/noindex.ts.
export const metadata = NOINDEX;

export default function NoindexLayout({ children }: { children: React.ReactNode }) {
  return children;
}
