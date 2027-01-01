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
  const scope: Scope | null = qa ? "qa" : qa === null || !isLoaded ? null : userId ? `account:${userId}` : "guest";
  const listen = useCallback((notify: () => void) => subscribe(scope, notify), [scope]);
  const state = useSyncExternalStore(listen, () => snapshot(scope), () => initial);
  return {
    ...state, qa: qa === true, account: !!scope?.startsWith("account:"),
    save: (id: string, choice: Interest | null) => saveChoice(scope, id, choice),
    retry: () => refresh(scope),
  };
}
