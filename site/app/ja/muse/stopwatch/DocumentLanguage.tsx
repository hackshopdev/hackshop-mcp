"use client";

import { useEffect } from "react";

// The static Japanese main already carries lang="ja". Keep the browser's
// document language in sync on navigation without making every route dynamic.
export function DocumentLanguage() {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = "ja";
    return () => { root.lang = previous; };
  }, []);
  return null;
}
