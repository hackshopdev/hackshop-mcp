"use client";

import { track } from "@/lib/analytics";

export function FieldJumps({ locale, guide, entries, title }: {
  locale: "en" | "ja"; guide: number; entries: { id: string; label: string }[]; title: string;
}) {
  return <nav aria-label={title}>
    {entries.map(({ id, label }, index) =>
      <a key={id} href={"#" + id}
        onClick={() => track("field_guide_section_clicked", { locale, guide_number: guide, section: index + 1 })}>
        {label}
      </a>)}
  </nav>;
}
