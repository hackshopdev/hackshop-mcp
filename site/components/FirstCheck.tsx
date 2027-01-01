import { directoryDevice } from "@/lib/directory";
import { checkExample, examples } from "@/lib/ui/first-examples";

/** Server-rendered so only the selected task and its optional example reach the browser. */
export function FirstCheck({ id, locale }: { id: string; locale: "en" | "ja" }) {
  const device = directoryDevice(id);
  if (device?.support !== "build") return null;
  const key = checkExample(id);
  const ja = locale === "ja";
  return <span data-first-check={id}>
    <strong>{ja ? "まず試すこと　" : "Try this first. "}</strong>
    {device.firstStep[locale]}
    {key && <>{" "}<a href={(ja ? "/ja" : "") + examples[key].href}
      data-first-example={key} data-example-device={id}>{examples[key][locale]} →</a></>}
  </span>;
}
