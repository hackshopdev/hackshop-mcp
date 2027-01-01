import Link from "next/link";
import type { Locale } from "@/lib/ui/nav";
import { guidePath } from "@/lib/use-cases/guides";
import { storyTrial, type TrialSource } from "@/lib/use-cases/story-trials";
import { GuideTracking } from "./GuideTracking";
import s from "./first-example.module.css";

const actions = {
  speaker: { en: "Try the speaker test", ja: "音の出力先を試す" },
  assist: { en: "Try Assist on your phone", ja: "スマホでAssistを試す" },
  calendar: { en: "Try the sample calendar", ja: "予定の見本を試す" },
  bedside: { en: "Try a bedside schedule", ja: "枕元で予定の見本を試す" },
};

export function TeardownExample({ id, locale, source = "teardown" }: {
  id: string; locale: Locale; source?: TrialSource;
}) {
  const trial = storyTrial(id, source);
  if (!trial) return null;
  const ja = locale === "ja";
  const echo = trial.test === "speaker" || trial.test === "assist";
  const slug = echo ? "reuse-an-echo" : "calendar-displays";
  const guide = guidePath(slug, locale);
  const example = echo
    ? guide + (trial.test === "assist" ? "#assist" : "#speaker-test")
    : (ja ? "/ja" : "") + "/displays/kitchen-calendar#sample";
  return <GuideTracking locale={locale} guide={slug} source={source}>
    <aside data-try-first={slug} data-guide-intro className={s.try} aria-label={ja ? "改造せずに試す" : "Try it before you build"}>
      <p>{trial[locale]}</p>
      <div>
        <Link href={example} prefetch={false} data-guide-action="sample" data-guide-choice={id}>
          {actions[trial.test][locale]} <span aria-hidden="true">→</span>
        </Link>
        <Link href={guide + "#compare"} prefetch={false} data-guide-action="compare" data-guide-choice={id}>
          {echo ? (ja ? "Echoの使い道を比べる" : "Compare Echo uses") : (ja ? "予定の表示方法を比べる" : "Compare calendar setups")}
        </Link>
      </div>
    </aside>
  </GuideTracking>;
}
