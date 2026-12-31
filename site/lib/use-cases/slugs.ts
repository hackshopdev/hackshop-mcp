/** Also imported by the client-side language and measurement guards. */
export const USE_CASE_SLUGS = ["calendar-displays", "print-your-calendar", "muse-assistant", "reuse-an-echo"] as const;
export type UseCaseSlug = typeof USE_CASE_SLUGS[number];

export function isUseCaseSlug(value: unknown): value is UseCaseSlug {
  return USE_CASE_SLUGS.some(slug => slug === value);
}
