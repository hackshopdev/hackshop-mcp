import { usePathname } from "next/navigation";

export function useJapaneseViewer(): boolean {
  const path = usePathname();
  return path === "/ja" || Boolean(path?.startsWith("/ja/"));
}
