import { afterEach, describe, expect, it, vi } from "vitest";
import { readSetupProgress, saveSetupProgress, setupPlan, setupPaths } from "../site/lib/community/setup-progress";
import { SETUP_BUILDS } from "../site/lib/community/builds";

const tDeck = "t-deck-max-inkdeck-meck";
const kiCad = "kicad-mcp-server";

describe("setup checklists", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps Inkdeck and Meck separate, including the final step", () => {
    expect(setupPlan(tDeck, 5, { path: "", checks: {} }).next).toBeUndefined();
    expect(setupPlan(tDeck, 5, { path: "inkdeck", checks: { inkdeck: [1, 2] } })).toMatchObject({ steps: [1, 2, 3], next: 3 });
    expect(setupPlan(tDeck, 5, { path: "inkdeck", checks: { inkdeck: [1, 2, 3] } }).next).toBeUndefined();
    expect(setupPlan(tDeck, 5, { path: "meck", checks: {} })).toMatchObject({ steps: [4, 5], next: 4 });
  });

  it("never directs Windows users to macOS/Linux install scripts or vice versa", () => {
    expect(setupPlan(kiCad, 6, { path: "windows", checks: { windows: [1, 2, 3] } })).toMatchObject({ steps: [1, 2, 3, 6], next: 6 });
    expect(setupPlan(kiCad, 6, { path: "unix", checks: { unix: [1, 2] } })).toMatchObject({ steps: [1, 2, 4, 5, 6], next: 4 });
  });

  it("can finish a desktop assistant without flashing a board or connecting a hub", () => {
    expect(setupPlan("agent-buddy-coding-agent-display", 6, { path: "desktop", checks: {} }).steps).toEqual([1, 2, 3, 5]);
    expect(setupPlan("xiaozhi-esp32-voice-assistant", 7, { path: "ready", checks: {} }).steps).toEqual([2, 3, 4, 5]);
  });

  it("lets people try Omi on a phone, review a PCB or assemble the robot without optional integrations", () => {
    const selected = (path: string) => ({ path, checks: {} });
    expect(setupPlan("omi-open-source-ai-pendant", 6, selected("phone")).steps).toEqual([1, 2, 5]);
    expect(setupPlan("omi-open-source-ai-pendant", 6, selected("pendant")).steps).toEqual([1, 2, 3, 4, 5]);
    expect(setupPlan("kicad-happy-pcb-review", 4, selected("codex")).steps).toEqual([2, 3]);
    expect(setupPlan("tiny-engineer-desk-robot", 7, selected("standalone")).steps).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("has a path to every instruction and only existing instructions", () => {
    for (const { id, setup } of SETUP_BUILDS) {
      const paths = setupPaths[id];
      if (!paths) continue;
      expect(new Set(paths.map((p) => p.id)).size).toBe(paths.length);
      expect([...new Set(paths.flatMap((path) => path.steps))].sort(), id).toEqual(setup.steps.map((_, i) => i + 1));
    }
  });

  it("restores checks by guide and path, ignoring unrelated data and repeated or invalid steps", () => {
    const saved = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    } });
    const progress = { path: "meck", checks: { meck: [4], inkdeck: [1, 3] } };
    expect(saveSetupProgress(tDeck, progress)).toBe(true);
    expect(readSetupProgress(tDeck, 5)).toMatchObject({ progress, unavailable: false });
    expect(readSetupProgress(kiCad, 6).progress.checks).toEqual({});
    const [key] = saved.keys();
    saved.set(key, JSON.stringify({ path: "meck", checks: { meck: [0, 1, 4, 4, "5", 6], unknown: [2] } }));
    expect(readSetupProgress(tDeck, 5).progress).toEqual({ path: "meck", checks: { meck: [4] } });
    saved.set(key, "broken");
    expect(readSetupProgress(tDeck, 5)).toMatchObject({ progress: { checks: {} }, unavailable: true });
  });

  it("fails visibly when access or quota is denied and still tracks on-page progress", () => {
    vi.stubGlobal("window", { get localStorage() { throw new Error("disabled"); } });
    const local = readSetupProgress("esp-claw-chat-programmed-board", 6);
    expect(local.unavailable).toBe(true);
    const progress = { path: "all", checks: { all: [1, 3] } };
    expect(saveSetupProgress("esp-claw-chat-programmed-board", progress)).toBe(false);
    expect(setupPlan("esp-claw-chat-programmed-board", 6, progress).next).toBe(2);
  });
});
