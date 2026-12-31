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

export function rememberReminder(
  projectId: string,
  record: ReminderRecord,
  afterLeave?: { done: string[]; finished: boolean },
) {
  const records = readAll();
  if (!afterLeave || !records[projectId]) writeAll({ ...records, [projectId]: record });
  // Registration can return after Done and client-side navigation. Nothing is
  // mounted to report the last change and a newer signup may already exist.
  if (afterLeave) void sendProgress(projectId, record.token, {
    done: afterLeave.done,
    stop: afterLeave.finished ? "finished" : undefined,
  });
}

function forgetReminder(projectId: string, token: string) {
  const records = readAll();
  if (records[projectId]?.token !== token) return;
  delete records[projectId];
  writeAll(records);
}

export type ReminderStatus = "pending" | "active" | "stopped" | "none";

async function sendProgress(
  projectId: string,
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
    const { status } = await response.json();
    if (status === "stopped" || status === "none") {
      forgetReminder(projectId, token);
      return status;
    }
    return !change.stop && (status === "active" || status === "pending") ? status : null;
  } catch {
    return null;
  }
}

/** One subscription per mounted checklist. Only ordinary ticks are debounced. */
export function watchReminder(projectId: string, token: string, onStatus: (status: ReminderStatus | null) => void) {
  let timer: number | undefined;
  let pending: string[] | undefined;
  let sending = false;
  let stopping = false;
  let stopAttempts = 0;
  let disposed = false;

  function current() {
    const saved = reminderFor(projectId);
    return !disposed && (!saved || saved.token === token);
  }

  function cancelTimer() {
    window.clearTimeout(timer);
    timer = undefined;
  }

  async function flush() {
    cancelTimer();
    if (!pending || sending) return;
    const done = pending;
    pending = undefined;
    sending = true;
    const attempt = stopAttempts;
    const status = await sendProgress(projectId, token, { done });
    sending = false;
    if (stopping) return;
    // Keep ordinary writes ordered. A newer change may already be due.
    if (pending) {
      if (timer === undefined) void flush();
    } else if (attempt === stopAttempts && status && current()) {
      onStatus(status);
    }
  }

  async function stop(reason: "finished" | "turned_off", done?: string[]) {
    if (stopping || disposed) return;
    stopping = true;
    stopAttempts++;
    cancelTimer();
    pending = undefined;
    // Stop now even if another request is still in flight. The server ignores
    // subsequent updates to stopped reminders, and the POST uses keepalive.
    const status = await sendProgress(projectId, token, { done, stop: reason });
    if (!current()) return;
    onStatus(status);
    if (!status) stopping = false;
    return status;
  }

  window.addEventListener("pagehide", flush);
  return {
    update(done: string[], finished: boolean) {
      if (stopping || disposed) return;
      if (finished) {
        void stop("finished", done);
        return;
      }
      pending = done;
      cancelTimer();
      timer = window.setTimeout(flush, 1200);
    },
    stop,
    dispose() {
      disposed = true;
      window.removeEventListener("pagehide", flush);
      void flush();
    },
  };
}

/** A deleted build must not go on sending emails. */
export function stopReminderFor(projectId: string) {
  if (typeof window === "undefined") return;
  const record = reminderFor(projectId);
  if (!record) return;
  void sendProgress(projectId, record.token, { stop: "turned_off" });
}
