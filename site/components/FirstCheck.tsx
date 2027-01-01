import { directoryDevice } from "@/lib/directory";
import { directoryModelCheck, waveshareModels } from "@/lib/core/directory-models";
import { DeviceModelHint } from "./DeviceModelHint";
import { LessonLink } from "@/components/lessons/LessonLinks";
import { FirstExampleLink } from "./FirstExampleLink";

/** Server-rendered so only the selected task and its optional example reach the browser. */
export function FirstCheck({ id, locale }: { id: string; locale: "en" | "ja" }) {
  const device = directoryDevice(id);
  if (device?.support !== "build") return null;
  const ja = locale === "ja";
  // These two pages already show the complete Waveshare comparison table.
  const showHint = !waveshareModels.some(model => model.deviceId === id);
  return <span data-first-check={id}>
    <strong>{ja ? "まず試すこと　" : "Try this first. "}</strong>
    {showHint && <DeviceModelHint check={directoryModelCheck(device, directoryDevice)} locale={locale}/>}
    {device.firstStep[locale]} <FirstExampleLink id={id} locale={locale}/>{" "}
    <LessonLink id={id} locale={locale} surface="first_check" />
  </span>;
}
