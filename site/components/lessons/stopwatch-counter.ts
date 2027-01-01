// The C152 sketch counts button edges, not how long a key is held.
// See public/bench/counter/BenchCounter.ino.
export type Button = "a" | "b" | "reset" | "restart";
export type Counter = {
  count: number;
  done: 0 | 1 | 2 | 3 | 4;
  last: Exclude<Button, "restart"> | null;
};

export const firstBatch: Counter = { count: 0, done: 0, last: null };

export function counterAction(state: Counter, key: Button): Counter {
  if (key === "restart") return firstBatch;
  if (key === "reset") return { count: 0, done: state.done >= 3 ? 4 : 0, last: key };

  const count = Math.max(0, Math.min(9999, state.count + (key === "a" ? 1 : -1)));
  // Let users correct an extra tap. Only reaching 1 from 2 shows that
  // they used B as intended. Only a power reset demonstrates a new batch.
  const done = state.done >= 3 ? state.done : count === 0 ? 0 : count > 1 ? 2 : state.done === 2 ? 3 : 1;
  return { count, done, last: key };
}

// Preserve only the fixed simulation state when changing languages. No
// project, account or real device state belongs in this per-tab slot.
const slot = "hackshop:lessons:stopwatch:v1";

export function loadBatch(storage: Pick<Storage, "getItem"> | null): Counter {
  try {
    const { count, done, last } = JSON.parse(storage?.getItem(slot) ?? "{}");
    if (!Number.isInteger(count) || count < 0 || count > 9999 ||
        ![0, 1, 2, 3, 4].includes(done) || !["a", "b", "reset", null].includes(last)) return firstBatch;
    if ((done < 2 && count !== done) || (done === 2 && count < 2) ||
        (last === null && done !== 0) || (last === "reset" && count !== 0)) return firstBatch;
    return { count, done, last };
  } catch {
    return firstBatch;
  }
}

export function saveBatch(storage: Pick<Storage, "setItem"> | null, state: Counter) {
  try {
    storage?.setItem(slot, JSON.stringify(state));
  } catch {
    // Storage is optional. The interaction still works in memory.
  }
}
