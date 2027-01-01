"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useUser } from "@/components/auth/ClientAuth";
import { isQaSession } from "@/lib/analytics-context";
import { initial, refresh, saveChoice, snapshot, subscribe, type Scope } from "@/lib/device-interest/library";
import type { Interest } from "@/lib/device-interest/types";

export function useDeviceInterests() {
  const { isLoaded, userId } = useUser();
  const [qa, setQa] = useState<boolean | null>(null);
  useEffect(() => { setQa(isQaSession()); }, []);
  // Only the store's opaque scope reaches consumers. The account key stays local.
  const owner: Scope | null = qa ? "qa" : qa === null || !isLoaded ? null : userId ? `account:${userId}` : "guest";
  const listen = useCallback((notify: () => void) => subscribe(owner, notify), [owner]);
  const state = useSyncExternalStore(listen, () => snapshot(owner), () => initial);
  return {
    ...state, qa: qa === true, account: !!owner?.startsWith("account:"),
    save: (id: string, choice: Interest | null) => saveChoice(owner, id, choice),
    retry: () => refresh(owner),
  };
}
