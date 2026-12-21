import Link from "next/link";
import { catalogDevice, hardwareFor, projectsForDevices, useCaseFor, usePath, type DeviceProject, type UseSlug, type UsesLocale } from "@/lib/uses";
import type { ProjectLinkSurface } from "@/lib/uses/analytics";
import { ProjectLinksTracking } from "./ProjectLinksTracking";
import styles from "./make-this.module.css";

const COPY = {
  en: {
    eyebrow: "Make this",
    heading: (board: string | null, count: number) =>
      board ? `What you can make with the ${board}` : count === 1 ? "Start from the project page" : "Projects you can make from this",
    alternative: "This board works too",
    open: "See the project",
  },
  ja: {
    eyebrow: "これを作る",
    heading: (board: string | null, count: number) =>
      board ? `${board}で作れるもの` : count === 1 ? "プロジェクトのページから始める" : "ここから作れるプロジェクト",
    alternative: "このボードでも作れます",
    open: "プロジェクトを見る",
  },
} as const;

/**
 * Links from a board, build, device, firmware or article page to the /uses
 * project pages it belongs to. Pass the page's catalog device ids (projects
 * that feature a device come first, then those listing it as an
 * alternative) or explicit project slugs. Renders nothing when no project
 * matches.
 */
export function MakeThis({
  deviceIds = [],
  projects: slugs,
  locale,
  surface,
  boardName,
}: {
  deviceIds?: readonly string[];
  projects?: readonly UseSlug[];
  locale: UsesLocale;
  surface: ProjectLinkSurface;
  /** Name in the heading; defaults to the short name of a single device. */
  boardName?: string | null;
}) {
  const projects: DeviceProject[] = slugs
    ? slugs.flatMap((slug) => {
        const useCase = useCaseFor(slug);
        return useCase ? [{ useCase, featured: true }] : [];
      })
    : projectsForDevices(deviceIds);
  if (projects.length === 0) return null;
  const copy = COPY[locale];
  const only = deviceIds.length === 1 && catalogDevice(deviceIds[0]) ? deviceIds[0] : null;
  const board = boardName !== undefined ? boardName : only ? hardwareFor(only, locale).name : null;
  const headingId = `make-this-${surface}`;
  return (
    <ProjectLinksTracking locale={locale} surface={surface} className={styles.block} labelledBy={headingId}>
      <p className={styles.eyebrow}>{copy.eyebrow}</p>
      <h2 id={headingId} className={styles.heading}>{copy.heading(board, projects.length)}</h2>
      <ul className={styles.list}>
        {projects.map(({ useCase, featured }) => (
          <li key={useCase.slug}>
            <Link
              className={styles.card}
              href={usePath(useCase.slug, locale)}
              data-uses-cta="card"
              data-uses-target={useCase.slug}
              data-attr={`make-this-${useCase.slug}`}
            >
              <img
                className={styles.thumb}
                src={useCase.image.poster}
                width={useCase.image.posterWidth}
                height={Math.round((useCase.image.posterWidth * useCase.image.height) / useCase.image.width)}
                alt=""
                loading="lazy"
                decoding="async"
              />
              <span className={styles.text}>
                <strong>{useCase.projectTitle[locale]}</strong>
                <span>{useCase.tagline[locale]}</span>
                {featured ? null : <em>{copy.alternative}</em>}
                <span className={styles.open}>{copy.open} →</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </ProjectLinksTracking>
  );
}
