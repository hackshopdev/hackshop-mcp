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
    alternative: "Compare this model",
    concept: "Concept · untested on hardware",
    ideas: "Project ideas",
    related: (board: string) => `Project ideas for the ${board}`,
    open: "See the project",
  },
  ja: {
    eyebrow: "これを作る",
    heading: (board: string | null, count: number) =>
      board ? `${board}で作れるもの` : count === 1 ? "プロジェクトのページから始める" : "ここから作れるプロジェクト",
    alternative: "この機種との違い",
    concept: "試作案・実機未検証",
    ideas: "活用アイデア",
    related: (board: string) => `${board}の活用アイデア`,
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
  const echo = !slugs && deviceIds.some(id => id.startsWith("amazon-echo-") && catalogDevice(id));
  if (!projects.length && !echo) return null;
  const copy = COPY[locale];
  const only = deviceIds.length === 1 && catalogDevice(deviceIds[0]) ? deviceIds[0] : null;
  const board = boardName !== undefined ? boardName : only ? hardwareFor(only, locale).name : null;
  const ideasOnly = projects.every(item => !item.featured || item.useCase.untimed);
  const headingId = `make-this-${surface}`;
  return (
    <ProjectLinksTracking locale={locale} surface={surface} className={styles.block} labelledBy={headingId}>
      <p className={styles.eyebrow}>{ideasOnly ? copy.ideas : copy.eyebrow}</p>
      <h2 id={headingId} className={styles.heading}>{!projects.length && echo
        ? (locale === "ja" ? "今のEchoで試せること" : "Try your Echo as it is")
        : ideasOnly && board ? copy.related(board) : copy.heading(board, projects.length)}</h2>
      {echo && <Link className={styles.trial} href={(locale === "ja" ? "/ja" : "") + "/use-cases/reuse-an-echo#speaker-test"}>
        {locale === "ja" ? "Bluetoothスピーカーとして試す" : "Try it as a Bluetooth speaker"} →
      </Link>}
      {projects.length > 0 && <ul className={styles.list}>
        {projects.map(({ useCase, alternative }) => (
          <li key={useCase.slug}>
            <Link
              className={styles.card}
              href={usePath(useCase.slug, locale) + (alternative ? `#compare-${alternative.device}` : "")}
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
                <span>{alternative ? alternative.note[locale] : useCase.tagline[locale]}</span>
                {alternative?.fit === "prototype" && <em>{copy.concept}</em>}
                <span className={styles.open}>{alternative ? copy.alternative : copy.open} →</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>}
    </ProjectLinksTracking>
  );
}
