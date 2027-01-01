import { checkExample, examples } from "@/lib/ui/first-examples";

/** Shared by the server-rendered first check and the interactive directory sheet. */
export function FirstExampleLink({ id, locale, privateView = false }: {
  id: string;
  locale: "en" | "ja";
  privateView?: boolean;
}) {
  const key = checkExample(id);
  if (!key) return null;
  const example = examples[key];
  return <a href={(locale === "ja" ? "/ja" : "") + example.href}
    data-first-example={privateView ? undefined : key}
    data-example-device={privateView ? undefined : id}>
    {example[locale]} <span aria-hidden="true">→</span>
  </a>;
}
