"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { SharePublic } from "@/components/SharePublic";
import type { LessonSlug } from "@/lib/core/hardware-lessons";
import type { Locale } from "@/lib/ui/nav";
import { boardForLesson, comparisonForLessonModel, selectedBoardQuery } from "@/lib/lessons/paths";
import { lessonsRoot } from "@/lib/lessons/catalog";
import { BenchEvidence } from "./BenchEvidence";
import { lessonEvent } from "./events";
import s from "./lessons.module.css";

type Props = { locale: Locale; slug: LessonSlug; initialDevice: string };

function subscribe(update: () => void) {
  const events = ["hackshop:lesson-device", "popstate", "pageshow"];
  events.forEach(event => window.addEventListener(event, update));
  return () => events.forEach(event => window.removeEventListener(event, update));
}

// The same allowlist drives the simulator, the evidence and the language switch.
// A model from a private project or a non-lesson page can never be inferred here.
function useModel({ slug, initialDevice }: Props) {
  return useSyncExternalStore(subscribe, () => {
    const query = selectedBoardQuery("/lessons/" + slug, window.location.search);
    return boardForLesson(slug, new URLSearchParams(query).get("device"));
  }, () => initialDevice);
}

export function LessonShare(props: Props) {
  const { locale, slug, initialDevice } = props;
  const current = useModel(props);
  const entry = useRef("");
  useEffect(() => {
    if (entry.current === locale + slug) return;
    entry.current = locale + slug;
    lessonEvent(slug, initialDevice, locale, "open");
  }, [initialDevice, locale, slug]);
  const base = lessonsRoot(locale) + "/" + slug;
  return <SharePublic path={base + selectedBoardQuery(base, "?device=" + current)}
    label={locale === "ja" ? "共有" : "Share"} />;
}

export function LessonEvidence(props: Props) {
  const { locale, slug } = props;
  const id = useModel(props);
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const isOlder = id === "m5stack-cardputer-v1-1";
  const profile = prefix + "/devices/" + id;
  const comparison = comparisonForLessonModel(id);
  return <>
    {!isOlder && <BenchEvidence deviceId={id} locale={locale} key={id}/>}
    <nav className={s.more} aria-label={ja ? "機種別の資料" : "Device resources"} data-lesson-related={id}>
      <a href={profile}>{ja ? "仕様と資料" : "Specs and sources"}</a>
      {comparison ? <a href={prefix + "/gadgets" + comparison}>{ja ? "機種を比較" : "Compare models"}</a>
        : <a href={prefix + "/gadgets#view=" + id}>{ja ? "図鑑で見る" : "View in directory"}</a>}
      <a href={profile + "#built-this"}>{ja ? "実機の製作記録を共有" : "Share a real build"}</a>
    </nav>
  </>;
}
