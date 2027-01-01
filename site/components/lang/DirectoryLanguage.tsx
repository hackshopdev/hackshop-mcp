"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// The header and language banner sit outside the directory. Use the grid's
// validated alternate instead of loading its whole catalog into the header.
const Alternate = createContext<string | null>(null);
const Publish = createContext<((url: string | null) => void) | null>(null);

export function DirectoryLanguageProvider({ children }: { children: ReactNode }) {
  const [href, setHref] = useState<string | null>(null);
  return <Publish.Provider value={setHref}>
    <Alternate.Provider value={href}>{children}</Alternate.Provider>
  </Publish.Provider>;
}

export function usePublishDirectoryLanguage(href: string | null) {
  const publish = useContext(Publish);
  useEffect(() => {
    if (!publish) return;
    publish(href);
    return () => publish(null);
  }, [href, publish]);
}

export function useDirectoryLanguage(twin?: string | null) {
  const href = useContext(Alternate);
  if (twin !== "/gadgets" && twin !== "/ja/gadgets") return null;
  // Private views and the pre-hydration state have no alternate to carry.
  return href?.startsWith(twin + "?") ? href : twin;
}
