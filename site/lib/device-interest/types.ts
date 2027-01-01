export type Interest = "own" | "want";
export type Counts = { own: number; want: number };

export function isInterest(value: unknown): value is Interest {
  return value === "own" || value === "want";
}

export function isCounts(value: unknown): value is Counts {
  if (typeof value !== "object" || !value) return false;
  const { own, want } = value as Counts;
  return Number.isSafeInteger(own) && own >= 0 && Number.isSafeInteger(want) && want >= 0;
}
