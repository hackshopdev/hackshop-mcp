import Link from "next/link";
import type { Locale } from "@/lib/ui/nav";
import { guidePath } from "@/lib/use-cases/guides";
import { GuideTracking } from "./GuideTracking";
import s from "./first-example.module.css";

// These records describe specific pieces of hardware. The exercise runs in a
// separate browser and must not imply that the software runs on that model.
const examples = {
  "skylight-calendar-15-local-dashboard": {
    en: "Try a day on your phone before changing the Skylight. Move practice to 5 pm. Can everyone still spot the piano lesson?",
    ja: "Skylightに手を加える前に、スマホで予定の見本を開いてみましょう。練習を17時にずらしても、ピアノの時間がひと目で分かりますか？",
  },
  "lenovo-smart-clock-2-helios": {
    en: "Would a bedside agenda be readable from your pillow? Put your phone where the Lenovo clock sits and try a day with long event names.",
    ja: "枕元のLenovoの時計と同じ位置にスマホを置き、長い予定名を表示してみましょう。横になったままでも読めますか？",
  },
  "aimor-pf1007l-photo-frame": {
    en: "Before changing the PF1007L, put your phone or tablet where the frame would go. Check whether you can read the next event from across the room.",
    ja: "PF1007Lを改造する前に、フォトフレームを置く場所にスマホやタブレットを置いてみましょう。離れた場所から次の予定が読めますか？",
  },
  "echo-dot-3rd-gen-localdot-board": {
    en: "Just want to use the speaker? Leave the Echo Dot intact. Pair your phone over Bluetooth, lower the volume and play a short test tone.",
    ja: "スピーカーとして使いたいだけなら、Echo Dotを分解せずに試せます。スマホとBluetoothで接続し、音量を下げてからテスト音を鳴らしてみましょう。",
  },
};

export function TeardownExample({ id, locale }: { id: string; locale: Locale }) {
  if (!Object.hasOwn(examples, id)) return null;
  const ja = locale === "ja";
  const audio = id === "echo-dot-3rd-gen-localdot-board";
  const slug = audio ? "reuse-an-echo" : "calendar-displays";
  const guide = guidePath(slug, locale);
  const example = audio ? guide + "#speaker-test" : (ja ? "/ja" : "") + "/displays/kitchen-calendar#sample";
  return <GuideTracking locale={locale} guide={slug} source="teardown">
    <aside data-try-first={slug} className={s.try} aria-label={ja ? "改造せずに試す" : "Try it before you build"}>
      <p>{examples[id as keyof typeof examples][locale]}</p>
      <div>
        <Link href={example} prefetch={false} data-guide-action="sample" data-guide-choice={id}>
          {audio ? (ja ? "音の出力先を試す" : "Try the speaker test") : (ja ? "予定の見本を試す" : "Try the sample calendar")} <span aria-hidden="true">→</span>
        </Link>
        <Link href={guide + "#compare"} prefetch={false} data-guide-action="compare" data-guide-choice={id}>
          {audio ? (ja ? "Echoの使い道を比べる" : "Compare Echo uses") : (ja ? "予定の表示方法を比べる" : "Compare calendar setups")}
        </Link>
      </div>
    </aside>
  </GuideTracking>;
}
