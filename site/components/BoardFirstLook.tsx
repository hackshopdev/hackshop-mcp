import { lessonPath } from "@/lib/core/hardware-lessons";
import { directoryModelCheck } from "@/lib/core/directory-models";
import { directoryDevice } from "@/lib/directory";
import { REPLIES } from "@/lib/use-cases/replies";
import { DeviceModelHint } from "./DeviceModelHint";
import { LessonLink } from "@/components/lessons/LessonLinks";
import { FirstExampleLink } from "./FirstExampleLink";
import { waveshareModel } from "./WaveshareModelCheck";
import styles from "./BoardFirstLook.module.css";

/** The Muse board is often the first page a reader sees after a search. */
export function BoardFirstLook({ id, locale }: { id: string; locale: "en" | "ja" }) {
  const entry = directoryDevice(id);
  if (!entry || entry.support !== "build") return null;
  const demo = REPLIES.some(reply => reply.featured === id);
  // The Waveshare pages already compare the two models side by side.
  const check = waveshareModel(id) ? null : directoryModelCheck(entry, directoryDevice);
  if (!demo && !check?.other && !lessonPath(id, locale)) return null;
  return <div className={styles.look} data-board-look={id}>
    {check?.other && <DeviceModelHint check={check} locale={locale}/>}
    {demo && <div className={styles.preview}>
      <FirstExampleLink id={id} locale={locale}/>
      <span>{locale === "ja" ? "実機なしで試せます" : "No hardware needed"}</span>
    </div>}
    <LessonLink id={id} locale={locale} surface="muse" />
  </div>;
}
