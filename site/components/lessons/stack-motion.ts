// Offsets in the lesson's front view. Never pass these values to a servo.
export const stackId = "m5stack-stackchan";
export const axes = ["pan", "tilt"] as const;
export type Axis = typeof axes[number];
export type Pose = Record<Axis, number>;
export const LIMITS = { pan: [-45, 45], tilt: [0, 30] } as const;
export const NUDGE = 5;
export const HOME: Pose = { pan: 0, tilt: 0 };
export const TARGETS: readonly Pose[] = [
  { pan: 30, tilt: 0 },
  { pan: 30, tilt: 20 },
  { pan: 30, tilt: 0 },
];

export type Practice = { stage: number; pose: Pose; shown: boolean };
export const INITIAL: Practice = { stage: 0, pose: HOME, shown: false };

export function move(pose: Pose, axis: Axis, value: number): Pose {
  const [low, high] = LIMITS[axis];
  if (!Number.isFinite(value)) return pose;
  return { ...pose, [axis]: Math.min(high, Math.max(low, Math.round(value / NUDGE) * NUDGE)) };
}

export function correction({ stage, pose }: Practice): Axis | undefined {
  const goal = TARGETS[stage];
  return goal && axes.find(axis => pose[axis] !== goal[axis]);
}

export function advance(run: Practice): Practice {
  if (!TARGETS[run.stage] || correction(run)) return run;
  return { ...run, stage: run.stage + 1, shown: false };
}

// Preserve the demonstration through a language switch in this tab. Rebuild
// from the three fixed fields so unrelated storage values never reach JSX.
export function restorePractice(raw: string | null): Practice {
  if (!raw) return INITIAL;
  try {
    const { stage, pose, shown } = JSON.parse(raw);
    if (!Number.isInteger(stage) || stage < 0 || stage > TARGETS.length || typeof shown !== "boolean") return INITIAL;
    if (!pose || !axes.every(k => Number.isInteger(pose[k]) && move(HOME, k, pose[k])[k] === pose[k])) return INITIAL;
    return { stage, pose: { pan: pose.pan, tilt: pose.tilt }, shown };
  } catch {
    return INITIAL;
  }
}
