// Printed labels and base key positions, arranged as in the manufacturer's map.
// https://github.com/m5stack/M5Cardputer/blob/master/src/utility/Keyboard/Keyboard.h
export const cardputerKeys: readonly (readonly string[])[] = [
  ["Esc", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "Backspace"],
  ["Tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"],
  ["Fn", "Shift", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "Enter"],
  ["Ctrl", "Opt", "Alt", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "Space"],
];

// Source links travel with the exact revision. The v1.1 profile has no Hackshop build plan.
export const cardputerModels = [
  {
    id: "m5stack-cardputer-adv", version: "ADV", sku: "K132-ADV",
    preview: "/renders/m5stack-cardputer-adv/poster.webp", docs: "Cardputer-Adv",
    target: "cardputer-adv", scanner: "TCA8418", keys: "keyboard", lcd: "display",
  },
  {
    id: "m5stack-cardputer-v1-1", version: "v1.1", sku: "K132-V11",
    preview: "/directory-art/m5stack-cardputer-v1-1.svg", docs: "Cardputer_v1.1",
    target: "cardputer-v11", scanner: "74HC138", keys: "keys", lcd: "lcd",
  },
] as const;

export function revision(id: string) {
  return cardputerModels.find(m => m.id === id);
}

export const practiceKeys = ["L", "E", "F", "D", "Backspace", "Enter"] as const;
export type PracticeKey = (typeof practiceKeys)[number];

// The LCD only ever renders these fixed example strings. The learner's actual key
// event never enters React state, browser storage, an outgoing URL or analytics.
const steps = [
  { phase: 1, line: "",    key: "L" },
  { phase: 1, line: "L",   key: "E" },
  { phase: 1, line: "LE",  key: "F" },
  { phase: 2, line: "LEF", key: "Backspace" },
  { phase: 3, line: "LE",  key: "D" },
  { phase: 3, line: "LED", key: "Enter" },
  { phase: 3, line: "LED", key: null },
] as const;

export function cardputerStep(index: number) {
  return steps[index] ?? steps[0];
}

export function nextCardputerStep(index: number, action: string) {
  const key = action.length === 1 ? action.toUpperCase() : action;
  return cardputerStep(index).key === key ? index + 1 : index;
}

export function restoreCardputerStep(value: string | null) {
  const step = Number(value);
  return String(step) === value && Number.isInteger(step) && step >= 0 && step < steps.length ? step : 0;
}
