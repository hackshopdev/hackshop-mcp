"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { track } from "@/lib/analytics";

type Locale = "ja" | "en";

function cardFields(card: HTMLElement, locale: Locale) {
  const { templateId, templateDevice } = card.dataset;
  if (!templateId || !/^[a-z0-9-]{1,85}$/.test(templateId)) return null;
  return {
    locale,
    template_slug: templateId,
    ...(templateDevice && /^[a-z0-9-]{1,85}$/.test(templateDevice) ? { device_id: templateDevice } : {}),
  };
}

/** Public catalog keys only. Never read the planner query, visible text or URL. */
export function TemplateTracking({ children, locale, className }: {
  children: ReactNode;
  locale: Locale;
  className: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio < 0.5) continue;
        observer.unobserve(entry.target);
        const fields = cardFields(entry.target as HTMLElement, locale);
        if (fields) track("template_card_visible", fields);
      }
    }, { threshold: 0.5 });
    root.current.querySelectorAll("[data-template-id]").forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, [locale]);

  function click(event: MouseEvent<HTMLDivElement>) {
    if (event.button > 1 || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[data-template-action]");
    const action = link?.dataset.templateAction;
    const card = link?.closest<HTMLElement>("[data-template-id]");
    if (!card || !action || !/^(hardware|compare|scout|recipe|use-case)$/.test(action)) return;
    const fields = cardFields(card, locale);
    if (fields) track("template_action_clicked", { ...fields, action });
  }

  return (
    <div className={className} ref={root} onClickCapture={click} onAuxClickCapture={click}>
      {children}
    </div>
  );
}
