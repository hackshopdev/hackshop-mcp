/** The public destinations allowed in both campaign attribution and button visibility events. */
export const SHARE_SURFACES = [
  "build", "muse", "uses", "use-cases", "tools", "gallery", "gadgets", "devices", "models",
  "resources", "reverse-engineering", "muse_example", "lessons",
] as const;

export function isShareSurface(value: string | undefined | null): value is typeof SHARE_SURFACES[number] {
  return SHARE_SURFACES.some(surface => surface === value);
}
