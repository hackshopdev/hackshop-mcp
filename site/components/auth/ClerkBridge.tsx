"use client";

import { ClerkProvider, UserButton, useClerk, useUser } from "@clerk/nextjs";
import { jaJP } from "@clerk/localizations/ja-JP";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import type { ClerkSnapshot } from "./ClientAuth";

// Loaded on demand by ClientAuth (next/dynamic, client only). Everything that
// pulls in @clerk/nextjs on the client lives here, so the SDK and clerk-js
// stay out of pages that never need them.

export default function ClerkBridge({
  onChange,
  userButtonHosts,
}: {
  onChange: (snapshot: ClerkSnapshot) => void;
  userButtonHosts: HTMLElement[];
}) {
  const pathname = usePathname();
  const japanese = pathname === "/ja" || pathname?.startsWith("/ja/");
  return (
    <ClerkProvider localization={japanese ? jaJP : undefined}>
      <ClerkReporter onChange={onChange} />
      {userButtonHosts.map((host, index) => createPortal(<UserButton />, host, `user-button-${index}`))}
    </ClerkProvider>
  );
}

function ClerkReporter({ onChange }: { onChange: (snapshot: ClerkSnapshot) => void }) {
  const clerk = useClerk();
  const { isLoaded, isSignedIn, user } = useUser();
  const userId = user?.id ?? null;

  useEffect(() => {
    onChange({ clerk, isLoaded, isSignedIn: isLoaded && isSignedIn === true, userId });
  }, [clerk, isLoaded, isSignedIn, userId, onChange]);

  return null;
}
