// A tab returning to the foreground may have a newer Clerk session than
// React's last committed context. Never send the expected identity to the API.
export function matchesActiveAccount(expected: string) {
  if (typeof window === "undefined") return true;
  const clerk = (window as unknown as { Clerk?: { user?: { id?: string } | null } }).Clerk;
  return !clerk || clerk.user?.id === expected;
}
