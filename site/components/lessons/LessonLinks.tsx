import Image from "next/image";
import Link from "next/link";
import { lessonForDevice, lessonPath, type LessonSlug } from "@/lib/core/hardware-lessons";
import type { Locale } from "@/lib/ui/nav";
import { lessonCopy, lessonPoster, lessonsRoot } from "@/lib/lessons/catalog";
import { LessonEntry, type LessonSurface } from "./LessonEntry";
import styles from "./LessonLinks.module.css";

export function LessonLink({ id, locale, surface, privateView = false }: {
  id: string; locale: Locale; surface: LessonSurface; privateView?: boolean;
}) {
  const lesson = lessonForDevice(id);
  const href = lessonPath(id, locale);
  if (!lesson || !href) return null;
  return <LessonEntry {...{ href, locale, surface, privateView }} slug={lesson.id} className={styles.inline}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
      <circle cx="9" cy="9" r="7.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M7 5.5V12.5L12.5 9Z" fill="currentColor" />
    </svg>
    {lesson.label[locale]}
  </LessonEntry>;
}

const byGuide = new Map<string, LessonSlug>([
  ["muse-on-a-raspberry-pi", "raspberry-pi"],
  ["cardputer-adv-muse", "cardputer"],
  ["m5stack-stackchan-muse-body", "stack-chan"],
  ["m5stack-stopwatch-bench-counter", "stopwatch"],
  ["stopwatch-muse", "stopwatch"],
  ["stackchan-muse", "stack-chan"],
]);

/** The next step is an ordinary link, so the guide still works without JS. */
export function LessonInvite({ locale, guide }: { locale: Locale; guide?: string }) {
  const slug = guide ? byGuide.get(guide) : "raspberry-pi";
  if (!slug) return null;
  const copy = lessonCopy[slug];
  const root = lessonsRoot(locale);
  const ja = locale === "ja";
  return <div className={styles.invite}>
    <LessonEntry surface={guide ? "guide" : "home"} slug={slug} href={root + "/" + slug}
      locale={locale} className={styles.preview}>
      <Image src={lessonPoster(copy.image)} width={960} height={720} unoptimized alt="" />
      <span>
        <span className={styles.label}>{ja ? "実機なしで体験" : "Try in your browser"}</span>
        <span className={styles.title}>{guide ? copy.action[locale] : ja ? "ラズパイの電源端子はどれ？" : "Which port powers a Raspberry Pi?"}
          {" "}<span aria-hidden="true">→</span>
        </span>
      </span>
    </LessonEntry>
    {!guide && <Link prefetch={false} href={root}>{ja ? "全5講座を見る" : "All five lessons"} <span aria-hidden="true">→</span></Link>}
    {guide && slug === "raspberry-pi" && <LessonEntry href="#setup" slug={slug} surface="guide" setup locale={locale}>
      {ja ? "設定手順に進む" : "Skip to setup"} <span aria-hidden="true">↓</span>
    </LessonEntry>}
    {guide && slug === "cardputer" && <Link prefetch={false} href={(ja ? "/ja" : "") + "/gadgets#compare=m5stack-cardputer-adv,m5stack-cardputer-v1-1"}>
      {ja ? "ADVとv1.1を比較" : "Compare ADV and v1.1"} <span aria-hidden="true">→</span>
    </Link>}
  </div>;
}
