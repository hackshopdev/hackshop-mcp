type Path = { id: string; en: string; ja: string; steps: number[] };
export type SetupProgress = { path: string; checks: Record<string, number[]> };

// The numbers are stable, one-based positions in the sourced guides. Never
// promote a second firmware install or a different OS as the "next step".
export const setupPaths: Readonly<Record<string, Path[]>> = {
  "omi-open-source-ai-pendant": [
    { id: "phone", en: "Phone only", ja: "スマホのみ", steps: [1, 2, 5] },
    { id: "pendant", en: "Phone and pendant", ja: "スマホとペンダント", steps: [1, 2, 3, 4, 5] },
    { id: "phone-agent", en: "Phone + agent", ja: "スマホ＋エージェント", steps: [1, 2, 5, 6] },
    { id: "pendant-agent", en: "Phone and pendant + agent", ja: "スマホとペンダント＋エージェント", steps: [1, 2, 3, 4, 5, 6] },
  ],
  "tiny-engineer-desk-robot": [
    { id: "standalone", en: "Desk robot", ja: "卓上ロボット", steps: [1, 2, 3, 4, 5, 6] },
    { id: "agent", en: "Desk robot + coding agent", ja: "卓上ロボット＋コーディングエージェント", steps: [1, 2, 3, 4, 5, 6, 7] },
  ],
  "kicad-happy-pcb-review": [
    { id: "claude", en: "Claude Code", ja: "Claude Code", steps: [1, 2, 3] },
    { id: "codex", en: "Codex", ja: "Codex", steps: [2, 3] },
    { id: "claude-sim", en: "Claude Code + simulation", ja: "Claude Code＋回路シミュレーション", steps: [1, 2, 3, 4] },
    { id: "codex-sim", en: "Codex + simulation", ja: "Codex＋回路シミュレーション", steps: [2, 3, 4] },
  ],
  "t-deck-max-inkdeck-meck": [
    { id: "inkdeck", en: "Inkdeck for reading and writing", ja: "読み書き用のInkdeck", steps: [1, 2, 3] },
    { id: "meck", en: "Meck for messaging", ja: "メッセージ用のMeck", steps: [4, 5] },
  ],
  "kicad-mcp-server": [
    { id: "windows", en: "Windows", ja: "Windows", steps: [1, 2, 3, 6] },
    { id: "unix", en: "Mac or Linux", ja: "MacまたはLinux", steps: [1, 2, 4, 5, 6] },
  ],
  "agent-buddy-coding-agent-display": [
    { id: "desktop", en: "Desktop only", ja: "パソコンのみ", steps: [1, 2, 3, 5] },
    { id: "usb", en: "Board over USB", ja: "ボードをUSBで接続", steps: [1, 2, 3, 4, 5] },
    { id: "wifi", en: "Board over Wi-Fi", ja: "ボードをWi-Fiで接続", steps: [1, 2, 3, 4, 5, 6] },
  ],
  "xiaozhi-esp32-voice-assistant": [
    { id: "ready", en: "Ready-made board", ja: "完成品のボード", steps: [2, 3, 4, 5] },
    { id: "breadboard", en: "Breadboard", ja: "ブレッドボード", steps: [1, 2, 3, 4, 5] },
    { id: "ready-hub", en: "Ready-made board + Claude Code", ja: "完成品のボード＋Claude Code", steps: [2, 3, 4, 5, 6, 7] },
    { id: "breadboard-hub", en: "Breadboard + Claude Code", ja: "ブレッドボード＋Claude Code", steps: [1, 2, 3, 4, 5, 6, 7] },
  ],
};

const allSteps = (total: number) => Array.from({ length: total }, (_, index) => index + 1);
export const setupKey = (id: string) => `hackshop.setup.v1.${id}`;

export function setupPlan(id: string, total: number, progress: SetupProgress) {
  const paths = setupPaths[id];
  const steps = paths ? paths.find((path) => path.id === progress.path)?.steps ?? [] : allSteps(total);
  const done = progress.checks[progress.path] ?? [];
  return { steps, done, next: steps.find((step) => !done.includes(step)) };
}

export function emptySetupProgress(id: string): SetupProgress {
  return { path: setupPaths[id] ? "" : "all", checks: {} };
}

export function readSetupProgress(id: string, total: number) {
  const progress = emptySetupProgress(id);
  try {
    const value = window.localStorage.getItem(setupKey(id));
    if (!value) return { progress, unavailable: false };
    const saved = JSON.parse(value);
    const paths = setupPaths[id] ?? [{ id: "all", steps: allSteps(total) }];
    if (!paths.some((path) => path.id === saved.path) || !saved.checks) return { progress, unavailable: true };
    progress.path = saved.path;
    for (const path of paths) {
      const checked = saved.checks[path.id];
      if (Array.isArray(checked)) progress.checks[path.id] = path.steps.filter((step) => checked.includes(step));
    }
    return { progress, unavailable: false };
  } catch {
    return { progress, unavailable: true };
  }
}

export function saveSetupProgress(id: string, progress: SetupProgress) {
  try {
    window.localStorage.setItem(setupKey(id), JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
