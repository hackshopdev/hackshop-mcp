export interface Colorway { id: string; name: string; shell: string; accent: string; ink: string; sage: string }

/** Filament colours. The first is the Hackshop house set. */
export const COLORWAYS: readonly Colorway[] = [
  { id: "bone", name: "Bone and orange", shell: "#e6e0d0", accent: "#ff6a0f", ink: "#23272a", sage: "#8fa38a" },
  { id: "graphite", name: "Graphite and orange", shell: "#41474b", accent: "#ff6a0f", ink: "#1b1e20", sage: "#6b7479" },
  { id: "forest", name: "Bone and forest", shell: "#e3e2d3", accent: "#1c8653", ink: "#1f3029", sage: "#3f8f69" },
  { id: "signal", name: "White and blue", shell: "#eceeed", accent: "#1f66f2", ink: "#1d2433", sage: "#7f9fdc" },
];
