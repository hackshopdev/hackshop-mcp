"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { SharePublic } from "@/components/SharePublic";
import { examples, replyScope } from "@/lib/ui/first-examples";
import { StartBuildButton } from "@/components/StartBuildButton";
import { track } from "@/lib/analytics";
import type { Locale } from "@/lib/ui/nav";
import { REPLIES, replyAt } from "@/lib/use-cases/replies";
import { observeGuide } from "./GuideTracking";
import s from "./reply.module.css";

type Sample = typeof REPLIES[number];

const fontGuides: Partial<Record<Sample["id"], string>> = {
  remote: "sticks3-muse", charm: "muse-charm-jisaku", pocket: "stopwatch-muse",
};

function subscribe(update: () => void) {
  window.addEventListener("hashchange", update);
  window.addEventListener("popstate", update);
  return () => {
    window.removeEventListener("hashchange", update);
    window.removeEventListener("popstate", update);
  };
}

function choose(event: MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
  const hash = event.currentTarget.hash;
  if (!replyAt(hash)) return;
  event.preventDefault();
  if (hash === window.location.hash) return;
  // Keep the question visible and the language link current. Switching devices
  // in place shouldn't add five intermediate stops to the browser Back button.
  window.history.replaceState(window.history.state, "", hash);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

function Example({ item, locale }: { item: Sample; locale: Locale }) {
  const [second, setSecond] = useState(false);
  const ja = locale === "ja";
  const pair = item.pair[locale];
  const fontGuide = ja && fontGuides[item.id];
  const [question, answer] = pair[second ? 1 : 0];
  const next = pair[second ? 0 : 1][0];
  function change() {
    setSecond(!second);
    track("muse_example_changed", {
      use_case: item.slug, locale, device_id: item.featured, variant: second ? "first" : "second",
    });
  }
  return <div className={s.example} data-reply-example={item.id}>
    <div className={s.trial}>
      <div aria-live="polite" aria-atomic="true" className={s.exchange}>
        <p data-question>{question}</p>
        <div className={s.stage}>
          <div className={s.shell} data-shape={item.id}>
            <strong data-answer>{answer}</strong>
          </div>
        </div>
      </div>
      <button type="button" className={s.try} onClick={change} data-next-question>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>
        </svg>
        {next}
      </button>
    </div>
    <div className={s.detail}>
      <h3>{item.model}</h3>
      <p>{item.check[locale]}</p>
      {fontGuide && <Link href={"/ja/resources/" + fontGuide + "#japanese"} className={s.relatedLink}
        data-guide-action="related" data-guide-choice={item.id} prefetch={false}>実機で日本語を表示する設定</Link>}
      {item.id === "fridge" && <Link href={(ja ? "/ja" : "") + "/use-cases/print-your-calendar#sample"}
        className={s.relatedLink} data-guide-action="related" data-guide-choice="paper" prefetch={false}>
        {ja ? "紙の予定表も試す" : "Try a paper agenda"}
      </Link>}
      <div className={s.actions}>
        <StartBuildButton deviceId={item.featured} source={"use_page:" + item.slug}
          entrySurface="muse_example" locale={locale} className={s.start}
          label={ja ? "この機種の手順を保存" : "Save this checklist"}
          accessibleLabel={ja ? "この機種の手順を保存（" + item.model + "）" : "Save this checklist for " + item.model}
          busyLabel={ja ? "保存中…" : "Saving…"} />
        <Link href={(ja ? "/ja" : "") + "/uses/" + item.slug} prefetch={false}
          data-guide-action="project" data-guide-choice={item.id}>{ja ? "作例と部品を見る" : "See project and parts"}</Link>
        <SharePublic path={(ja ? "/ja" : "") + examples[item.id].href}
          label={ja ? "この作例を共有" : "Share this setup"} />
      </div>
    </div>
  </div>;
}

export function ReplyPreview({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const selected = useSyncExternalStore(subscribe,
    () => replyAt(window.location.hash) ?? REPLIES[0], () => REPLIES[0]);
  const panel = useRef<HTMLElement>(null);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    const key = locale + ":" + selected.id;
    if (seen.current.has(key)) return;
    return observeGuide(panel.current?.querySelector("[data-answer]"), () => {
      seen.current.add(key);
      track("muse_example_viewed", { locale, use_case: selected.slug, device_id: selected.featured });
    });
  }, [selected, locale]);
  return <section ref={panel} className={s.preview} aria-labelledby="reply-heading" data-replies>
    {REPLIES.map(item => <span key={item.id} className={s.anchor} aria-hidden="true" id={"reply-" + item.id} />)}
    <h2 id="reply-heading">{ja ? "小さな画面で返事を読んでみる" : "Try a reply on a small screen"}</h2>
    <p>{replyScope[locale]} {ja ? "画面は実寸と異なります。" : "The screens aren’t drawn to scale."}</p>
    <nav aria-label={ja ? "使い方を選ぶ" : "Choose a setup"}>
      {REPLIES.map(item => <a key={item.id} href={"#reply-" + item.id} onClick={choose}
        data-guide-action="example" data-guide-choice={item.id}
        aria-current={item === selected ? "location" : undefined}>
        {item.label[locale]}
      </a>)}
    </nav>
    <Example key={selected.id} item={selected} locale={locale} />
  </section>;
}
