import type { LessonSlug } from "../core/hardware-lessons";

/** Only these public models can follow the reader across locales or into a share link. */
export const lessonBoards = {
  "raspberry-pi": ["raspberry-pi-zero-2w", "raspberry-pi-4b", "raspberry-pi-5"],
  cardputer: ["m5stack-cardputer-adv", "m5stack-cardputer-v1-1"],
  "stack-chan": ["m5stack-stackchan"],
  stopwatch: ["m5stack-stopwatch"],
  halo: ["brilliant-labs-halo"],
} as const satisfies Record<LessonSlug, readonly string[]>;

/** Offer adjacent revisions together when a builder is already looking at this family. */
export function comparisonForLessonModel(id: string) {
  const groups: readonly (readonly string[])[] = [lessonBoards["raspberry-pi"], lessonBoards.cardputer];
  const group = groups.find(models => models.includes(id));
  return group ? "#compare=" + group.join(",") : null;
}

export const lessonSlugs = Object.keys(lessonBoards) as LessonSlug[];
export const isLesson = (slug: string | undefined): slug is LessonSlug =>
  !!slug && Object.hasOwn(lessonBoards, slug);

export function boardForLesson(slug: LessonSlug, device?: unknown) {
  return lessonBoards[slug].find(value => value === device) ?? lessonBoards[slug][0];
}

export function selectedBoardQuery(path: string, search: string) {
  const slug = /^\/(?:ja\/)?lessons\/([a-z-]+)$/.exec(path)?.[1];
  if (!isLesson(slug)) return "";
  const params = new URLSearchParams(search);
  const values = params.getAll("device");
  if (params.get("choose") || values.length > 1 || (values.length && boardForLesson(slug, values[0]) !== values[0])) return "?choose=1";
  return values.length && lessonBoards[slug].length > 1 ? "?device=" + values[0] : "";
}

/** A share link must be built from a known route. Never copy arbitrary search params. */
export function publicLessonRoute(path: string) {
  const match = /^(?:\/ja)?\/lessons(?:\/([a-z-]+)(\?device=[a-z0-9-]+)?)?$/.exec(path);
  return !!match && (!match[1] || (isLesson(match[1]) &&
    (!match[2] || selectedBoardQuery(path.split("?")[0], match[2]) === match[2])));
}
