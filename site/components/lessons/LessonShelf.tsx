import Image from "next/image";
import Link from "next/link";
import type { LessonSlug } from "@/lib/core/hardware-lessons";
import type { Locale } from "@/lib/ui/nav";
import { lessonCopy, lessonPoster, lessonsRoot } from "@/lib/lessons/catalog";
import { lessonSlugs } from "@/lib/lessons/paths";
import s from "./lessons.module.css";

export function LessonShelf({ locale, except, index = false }: {
  locale: Locale;
  except?: LessonSlug;
  index?: boolean;
}) {
  const ja = locale === "ja";
  const href = lessonsRoot(locale);
  return <section className={index ? s.index : s.shelf} aria-labelledby={index ? "lesson-title" : "lesson-shelf"}>
    {!index && <div className={s.shelfHeading}>
      <h2 id="lesson-shelf">{except ? (ja ? "ほかの機器を試す" : "Try another device")
        : (ja ? "実機なしで試してみる" : "Practice before you build")}</h2>
      <Link href={href} prefetch={false}>{ja ? "全講座を見る" : "All lessons"} <span aria-hidden="true">→</span></Link>
    </div>}
    <ol className={s.options}>
      {lessonSlugs.filter(slug => slug !== except).map((slug, i) => {
        const copy = lessonCopy[slug];
        return <li key={slug}>
          <Link href={href + "/" + slug} data-lesson-tile={slug} prefetch={false}>
            <div className={s.cover}>
              <Image src={lessonPoster(copy.image)} alt="" width={960} height={720}
                unoptimized loading={index && i < 2 ? "eager" : "lazy"} />
            </div>
            <div className={s.tileCaption}>
              <div className={s.kicker}>{copy.name}</div>
              <div className={s.action}>{copy.action[locale]} <span aria-hidden="true">→</span></div>
              {index && <p>{copy.description[locale]}</p>}
            </div>
          </Link>
        </li>;
      })}
    </ol>
  </section>;
}
