// Which saved builds in this browser have email reminders, and the token that
// lets their page report progress or switch them off. Never holds the address.

const KEY = "hackshop.reminders.v1";

export interface ReminderRecord {
  token: string;
  /** Masked, for example "mi••••@example.com". */
  to: string;
}

function readAll(): Record<string, ReminderRecord> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, ReminderRecord>) : {};
  } catch {
    return {};
  }
}

function writeAll(records: Record<string, ReminderRecord>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    // Storage can be blocked. The emails still carry their own unsubscribe link.
  }
}

export function reminderFor(projectId: string): ReminderRecord | null {
  const record = readAll()[projectId];
  return record && typeof record.token === "string" ? record : null;
}

export function rememberReminder(projectId: string, record: ReminderRecord) {
  writeAll({ ...readAll(), [projectId]: record });
}

export function forgetReminder(projectId: string) {
  const records = readAll();
  delete records[projectId];
  writeAll(records);
}

export type ReminderStatus = "pending" | "active" | "stopped" | "none";

export async function sendProgress(
  token: string,
  change: { done?: string[]; stop?: "finished" | "turned_off" },
): Promise<ReminderStatus | null> {
  try {
    const response = await fetch("/api/reminders/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, ...change }),
      keepalive: true,
    });
    if (!response.ok) return null;
    return ((await response.json()) as { status?: ReminderStatus }).status ?? null;
  } catch {
    return null;
  }
}

/** A deleted build must not go on sending emails. */
export function stopReminderFor(projectId: string) {
  if (typeof window === "undefined") return;
  const record = reminderFor(projectId);
  if (!record) return;
  void sendProgress(record.token, { stop: "turned_off" }).then((status) => {
    if (status) forgetReminder(projectId);
  });
}

/** Reminder emails link to a saved build with `?board=`. */
export function openedFromReminder(): boolean {
  return new URLSearchParams(window.location.search).has("board");
}
