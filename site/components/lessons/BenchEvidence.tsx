"use client";

import { useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { lessonEvidence, type LessonCitation } from "@/lib/core/lesson-evidence";
import styles from "./BenchEvidence.module.css";

type Locale = "en" | "ja";

function SourceLink({ source, locale, onClick }: { source: LessonCitation; locale: Locale; onClick: () => void }) {
  return <a href={source.url} target="_blank" rel="noopener noreferrer" onClick={onClick}>
    {source.label[locale]} <span aria-hidden="true">↗</span>
  </a>;
}

/** The clip illustrates the device. A cited report or specification supplies
 * the details. Neither establishes physical proof for a Hackshop project. */
export function BenchEvidence({ deviceId, locale }: { deviceId: string; locale: Locale }) {
  const report = lessonEvidence(deviceId);
  if (!report || (locale !== "en" && locale !== "ja")) return null;
  // The exact-ID lookup above is the allowlist. A tap says nothing about
  // whether a third-party video played or the visitor owns this hardware.
  function click(link_kind: "video" | "report" | "guide") {
    track("hardware_evidence_link_clicked", { device_id: deviceId, locale, link_kind });
  }
  const ja = locale === "ja";
  const stopWatch = deviceId === "m5stack-stopwatch";
  const reference = report.kind === "manufacturer_reference";
  const byline = reference ? (ja ? "メーカー仕様" : "Manufacturer specifications")
    : report.kind === "power_measurement" ? (ja ? "電力測定" : "Power test")
      : (ja ? "開発者の報告" : "Developer report");
  return <section id="on-hardware" data-lesson-evidence={deviceId} className={styles.bench}
    aria-labelledby="hardware-evidence-heading">
    <div className={styles.lead}>
      <div>
        <p className={styles.kicker}>{report.model}</p>
        <h2 id="hardware-evidence-heading">{reference ? (ja ? "実機のディスプレイ" : "Inside the display")
          : (ja ? "実機での動作" : "On the actual device")}</h2>
      </div>
      <a href={report.demo.url} className={styles.watch} data-lesson-video={deviceId} onClick={() => click("video")}
        target="_blank" rel="noopener noreferrer">
        <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="14" r="12.5" stroke="currentColor" strokeWidth="1.5"/>
          <path d="M11 8.5 20 14l-9 5.5Z" fill="currentColor"/>
        </svg>
        <span>{report.demo.label[locale]} <span aria-hidden="true">↗</span>
          <small>{report.demo.publisher} · YouTube</small>
        </span>
      </a>
    </div>
    <div className={styles.notes}>
      <div>
        <p className={styles.byline}>{report.source.publisher} · {byline}</p>
        <h3>{report.title[locale]}</h3>
        <p>{report.observation[locale]}</p>
        <p className={styles.conditions}>{report.conditions[locale]}</p>
        <SourceLink source={report.source} locale={locale} onClick={() => click("report")} />
      </div>
      <div>
        <p className={styles.byline}>{report.guide.publisher}</p>
        <h3>{reference ? (ja ? "文字の端が欠けるとき" : "If text gets cut off")
          : stopWatch ? (ja ? "電池端子の印字に注意" : "Check the battery label")
            : (ja ? "うまく動かないとき" : "If it doesn’t work")}</h3>
        <p>{report.recovery[locale]}</p>
        <SourceLink source={report.guide} locale={locale} onClick={() => click("guide")} />
        {stopWatch && ja && <a className={styles.inline} href="/ja/resources/muse-battery-shouhi#battery-observations">
          実機の電池使用例を比べる <span aria-hidden="true">→</span>
        </a>}
      </div>
    </div>
    <p className={styles.disclosure}>{ja
      ? "動画と資料は外部の公開情報です。Hackshopでの実機検証は未実施です。資料の確認日 "
      : "The video and references come from external sources. Hackshop has yet to run a physical test. Sources checked "}
      <time dateTime={report.checked}>{report.checked}</time>
    </p>
    {stopWatch && <details className={styles.fold} data-battery-disclosure="">
      <summary>{ja ? "StopWatchの電池使用例と測定ツール" : "Compare StopWatch battery tests and check your own readings"}</summary>
      <BatteryEvidence locale={locale} />
    </details>}
    <VisualComparison key={deviceId + locale} deviceId={deviceId} locale={locale} />
  </section>;
}

const comparisons = {
  "raspberry-pi-zero-2w": {
    en: "Does the board or box say Raspberry Pi Zero 2 W?",
    ja: "基板や箱に「Raspberry Pi Zero 2 W」とありますか？",
    part: "usb-otg", link: ["Find the USB data port", "通信用USB端子を見る"],
  },
  "raspberry-pi-4b": {
    en: "Does the board or box say Raspberry Pi 4 Model B?",
    ja: "基板や箱に「Raspberry Pi 4 Model B」とありますか？",
    part: "hdmi-0", link: ["Locate HDMI0", "HDMI0の位置を見る"],
  },
  "raspberry-pi-5": {
    en: "Does the board or box say Raspberry Pi 5?",
    ja: "基板や箱に「Raspberry Pi 5」とありますか？",
    part: "usb-c-power", link: ["Locate USB-C power", "給電用USB-C端子を見る"],
  },
  "m5stack-cardputer-adv": {
    en: "Does your Cardputer or its box say ADV or K132-ADV?",
    ja: "Cardputerの本体や箱に「ADV」または「K132-ADV」とありますか？",
    part: "keyboard", link: ["Inspect the ADV keyboard", "ADVのキーボードを見る"],
  },
  "m5stack-stopwatch": {
    en: "Is your M5Stack StopWatch marked C152 on the watch or box?",
    ja: "M5Stack StopWatchの本体や箱に型番「C152」とありますか？",
    part: "key-a", link: ["Find the yellow A button", "黄色のAボタンを見る"],
  },
  "m5stack-stackchan": {
    en: "Is your robot the Stack-Chan CoreS3 Edition with a motorized base?",
    ja: "お手元のロボットは電動台座付きのStack-Chan CoreS3版ですか？",
    part: "tilt-servo", link: ["Find the tilt servo", "チルト用サーボを見る"],
  },
  "brilliant-labs-halo": {
    en: "Does the box for your glasses say Brilliant Labs Halo?",
    ja: "メガネの箱に「Brilliant Labs Halo」とありますか？",
    part: "microdisplay", link: ["See the display in the drawing", "分解図でディスプレイを見る"],
  },
} as const;

type Choice = "matches" | "different_or_unsure";
function promptFor(deviceId: string) {
  return Object.hasOwn(comparisons, deviceId) && lessonEvidence(deviceId)
    ? comparisons[deviceId as keyof typeof comparisons] : undefined;
}

// Only the public lesson ID and a fixed self-assessment reach analytics. This
// path cannot mark the lesson complete, verify a build or create a review.
export function compareModel(deviceId: string, locale: Locale, state: Choice) {
  const item = promptFor(deviceId);
  if (!item || (locale !== "ja" && locale !== "en") ||
    (state !== "matches" && state !== "different_or_unsure")) return;
  track("hardware_model_comparison", { device_id: deviceId, locale, state, self_reported: true });
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  if (state === "matches") return {
    state, href: base + "/models/" + deviceId + "#drawing=" + item.part,
    label: item.link[ja ? 1 : 0],
    text: ja ? "分解図で部品の位置も見比べてみましょう。" : "Compare the part’s position with the drawing.",
  };
  const switchable = deviceId.startsWith("raspberry-pi-") || deviceId === "m5stack-cardputer-adv";
  if (switchable) return {
    state, href: "#practice", label: ja ? "機種を選び直す" : "Choose another model",
    text: ja ? "本体や箱の型番と一致する機種に切り替えてください。" : "Check the model on the case or box before using this layout.",
  };
  return {
    state, href: base + "/gadgets", label: ja ? "図鑑で機種を探す" : "Find your model in the directory",
    text: ja ? "メーカー名と型番を確かめて、お手元の機種の資料を使ってください。" : "Check the maker and model, then use the guide for your device.",
  };
}

function VisualComparison({ deviceId, locale }: { deviceId: string; locale: Locale }) {
  const [answer, setAnswer] = useState<ReturnType<typeof compareModel>>();
  const item = promptFor(deviceId);
  if (!item) return null;
  const ja = locale === "ja";
  function choose(state: Choice) {
    if (state !== answer?.state) setAnswer(compareModel(deviceId, locale, state));
  }
  return <fieldset className={styles.compare} data-model-comparison={deviceId}>
    <legend>{item[locale]}</legend>
    <p>{ja ? "任意の自己申告です。回答は公開されず、実機の検証や講座の完了には使いません。"
      : "Optional. Your answer isn’t public and doesn’t verify hardware or complete the lesson."}</p>
    <div className={styles.buttons}>
      <button type="button" data-model-choice="matches" aria-pressed={answer?.state === "matches"}
        onClick={() => choose("matches")}>{ja ? "機種が一致する" : "My model matches"}</button>
      <button type="button" data-model-choice="different_or_unsure" aria-pressed={answer?.state === "different_or_unsure"}
        onClick={() => choose("different_or_unsure")}>{ja ? "別の機種・分からない" : "Different model or unsure"}</button>
    </div>
    <div role="status" aria-atomic="true" data-model-response={answer?.state}>
      {answer && <p className={styles.followup}>{answer.text} <a href={answer.href}>{answer.label} <span aria-hidden="true">→</span></a></p>}
    </div>
  </fieldset>;
}

type Reading = { start: string; end: string; minutes: string };
const empty: Reading = { start: "", end: "", minutes: "" };
const example: Reading = { start: "99", end: "73", minutes: "1380" };

// Accept full-width digits from Japanese keyboards. Reject decimal points,
// exponents and signs rather than silently truncating or changing a reading.
function integer(value: string) {
  const digits = value.trim().replace(/[０-９]/g, c => String(c.charCodeAt(0) - 0xff10));
  return /^[0-9]{1,6}$/.test(digits) ? Number(digits) : NaN;
}

/** Only describe the recorded interval. No estimate of time left or capacity. */
export function discharge(reading: Reading) {
  const start = integer(reading.start);
  const end = integer(reading.end);
  const minutes = integer(reading.minutes);
  if (Object.values(reading).some(v => v.trim() === "")) return { state: "empty" } as const;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > 100 || end > 100) return { state: "percentage" } as const;
  if (!Number.isFinite(minutes) || minutes < 1) return { state: "time" } as const;
  if (end > start) return { state: "increase" } as const;
  const drop = start - end;
  if (drop === 0) return { state: "unchanged" } as const;
  return { state: "observed", drop, rate: 60 * drop / minutes } as const;
}

function ReadingResult({ reading, locale }: { reading: Reading; locale: Locale }) {
  const ja = locale === "ja";
  const result = discharge(reading);
  switch (result.state) {
    case "empty": return ja ? "3つの数値を入力してください。" : "Enter all three readings.";
    case "percentage": return ja ? "残量は0〜100の整数で入力してください。" : "Use whole percentages from 0 to 100.";
    case "time": return ja ? "経過時間は1分以上の整数で入力してください。" : "Use a whole number of minutes, at least one.";
    case "increase": return ja
      ? "終了時の残量が増えています。充電の有無と入力順を確認してください。"
      : "The reading rose. Check the order of the readings and whether the device was charging.";
    case "unchanged": return ja
      ? "表示に変化がありません。測定時間を延ばしてみてください。"
      : "The gauge didn’t change. Try a longer interval.";
    case "observed": {
      const decimal = result.rate.toFixed(2);
      const rate = result.rate < 0.01 ? (ja ? "0.01ポイント未満" : "under 0.01 percentage points")
        : decimal + (ja ? "ポイント" : decimal === "1.00" ? " percentage point" : " percentage points");
      return ja ? "この間に" + result.drop + "ポイント減少。1時間あたり平均" + rate + "です。"
        : "Down " + result.drop + (result.drop === 1 ? " percentage point" : " percentage points")
          + " over this interval. Average drop per hour was " + rate + ".";
    }
  }
}

/** Compare measured rates, even if the two intervals have different lengths. */
export function intervalChange(first: Reading, second: Reading, locale: Locale) {
  const a = discharge(first);
  const b = discharge(second);
  if (a.state !== "observed" || b.state !== "observed") return null;
  const ja = locale === "ja";
  if (first === example || second === example) {
    return ja ? "測定例は練習用です。差を調べるには、同じ端末で測った2回分を入力してください。"
      : "This example is for practice. Enter two intervals from your own device to see the difference.";
  }
  const difference = b.rate - a.rate;
  const magnitude = Math.abs(difference);
  if (magnitude === 0) {
    return ja ? "1時間あたりの減少量は1回目と同じです。"
      : "Both intervals had the same hourly drop.";
  }
  if (magnitude < 0.01) {
    return ja ? "1回目との差は1時間あたり0.01ポイント未満です。"
      : "The difference was under 0.01 percentage points per hour.";
  }
  const amount = magnitude.toFixed(2);
  if (ja) return `1時間あたりの減少量は、1回目より${amount}ポイント${difference > 0 ? "多く" : "少なく"}なりました。`;
  const unit = amount === "1.00" ? "percentage point" : "percentage points";
  return `The drop was ${amount} ${unit} ${difference > 0 ? "more" : "less"} per hour than in the first interval.`;
}

function ObservationForm({ locale }: { locale: Locale }) {
  const [reading, setReading] = useState<Reading>(empty);
  const [previous, setPrevious] = useState<Reading | null>(null);
  const startRef = useRef<HTMLInputElement>(null);
  const ja = locale === "ja";
  const labels = [
    ["start", ja ? "開始時 (%)" : "Start (%)"],
    ["end", ja ? "終了時 (%)" : "End (%)"],
    ["minutes", ja ? "経過時間 (分)" : "Time (min)"],
  ] as const;
  const hasEntry = Object.values(reading).some(value => value.trim() !== "");
  const canCompare = !previous && discharge(reading).state === "observed";
  const difference = previous && intervalChange(previous, reading, locale);

  function clear() {
    setPrevious(null);
    setReading(empty);
    startRef.current?.focus();
  }

  return <fieldset id="battery-readings" data-private="" className={styles.form + " ph-no-capture ph-mask"} data-battery-readings="">
    <legend>{ja ? "手元の端末で電池の減り方を比べる" : "Compare battery use on your device"}</legend>
    <p>{ja
      ? "充電せずに使った時間と、その前後の残量を入力します。同じ端末で明るさなどの条件を1つだけ変え、2回分の結果を比べられます。"
      : "Enter the battery levels before and after use without charging. Compare two intervals on the same device. Change one setting, such as brightness, between trials."}</p>
    {previous && <div className={styles.reference} data-battery-reference="">
      <strong>{previous === example ? (ja ? "測定例" : "Example") : (ja ? "1回目" : "First interval")}</strong>
      <span>{integer(previous.start)}% → {integer(previous.end)}% · {integer(previous.minutes)}{ja ? "分" : " min"}</span>
      <p><ReadingResult reading={previous} locale={locale} /></p>
    </div>}
    <div className={styles.fields} role="group" aria-label={previous
      ? (ja ? "2回目" : "Second interval") : (ja ? "1回目" : "First interval")}>
      {labels.map(([key, text]) => <label key={key}>{text}
        <input type="text" inputMode="numeric" maxLength={12}
          ref={key === "start" ? startRef : undefined}
          autoComplete="off" data-reading={key} value={reading[key]}
          onChange={e => setReading({ ...reading, [key]: e.currentTarget.value })} />
      </label>)}
    </div>
    <div className={styles.actions}>
      {!previous && !hasEntry && (
        <button type="button" data-battery-example="" onClick={() => {
          setReading(example);
          startRef.current?.focus();
        }}>{ja ? "23時間の例を試す" : "Try the 23-hour example"}</button>
      )}
      {canCompare && <button type="button" data-battery-compare="" onClick={() => {
        setPrevious(reading);
        setReading(empty);
        startRef.current?.focus();
      }}>
        {ja ? "この結果と比べる" : "Compare another interval"}
      </button>}
      {previous && <button type="button" data-battery-back="" onClick={() => {
        setReading(previous);
        setPrevious(null);
        startRef.current?.focus();
      }}>
        {ja ? "1回目に戻る" : "Edit first interval"}
      </button>}
      {(previous || hasEntry) && <button type="button" data-battery-reset="" onClick={clear}>
        {previous ? (ja ? "両方消す" : "Clear both") : (ja ? "入力を消す" : "Reset")}
      </button>}
    </div>
    <output className={styles.result} aria-live="polite" aria-atomic="true">
      {previous && <strong>{ja ? "2回目" : "Second interval"} </strong>}
      {reading === example && <strong>{ja ? "測定例" : "Example"} </strong>}
      <ReadingResult reading={reading} locale={locale} />
      {difference && <span data-battery-difference="">{difference}</span>}
    </output>
    <p className={styles.disclosure}>{ja
      ? "この区間だけの平均値です。残り時間は予測しません。入力内容は送信も保存もされません。"
      : "The average covers only this interval. It cannot predict remaining runtime. Readings stay on this page and aren’t saved."}</p>
  </fieldset>;
}

export function BatteryEvidence({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  return <section id="battery-observations" className={styles.battery} aria-labelledby="battery-observation-heading">
    <p className={styles.kicker}>M5Stack StopWatch C152</p>
    <h2 id="battery-observation-heading">{ja
      ? "使い方で変わる電池の減り方" : "How use changes battery drain"}</h2>
    <p>{ja ? "別々の作者が独自のファームウェアで試した例です。どちらもMuseの駆動時間を測ったものではありません。"
      : "Two makers tried different firmware on the same model. Muse battery life remains unmeasured here."}</p>
    <div className={styles.notes}>
      <div>
        <p className={styles.byline}>take20m · 2026-12-01</p>
        <h3>{ja ? "23時間で99%から73%に" : "99% to 73% in 23 hours"}</h3>
        <p>{ja
          ? "明るさは40%。手首を上げると最長6秒点灯し、午前1時から6時は自動点灯を停止。CPUの上限を80 MHzに設定し、電圧や点灯時間を15分ごとに記録しました。"
          : "The watch used 40% brightness and lit up for up to six seconds per wrist raise. Wake gestures were off from 1 to 6 a.m. The firmware capped the CPU at 80 MHz and logged voltage and screen time every 15 minutes."}</p>
        <a href="https://zenn.dev/jigjp_engineer/articles/m5stack-stopwatch-watch" target="_blank" rel="noopener noreferrer">
          {ja ? "測定記録を読む" : "Read the log (Japanese)"} <span aria-hidden="true">↗</span>
        </a>
        <a className={styles.inline} href="https://github.com/take20m/M5StopWatch-Watch" target="_blank" rel="noopener noreferrer">
          {ja ? "ファームウェア" : "Firmware"} <span aria-hidden="true">↗</span>
        </a>
      </div>
      <div>
        <p className={styles.byline}>ゆうさく · 2026-12-09</p>
        <h3>{ja ? "アバター常時表示で約5時間" : "About 5 hours with the avatar on"}</h3>
        <p>{ja
          ? "iPhoneとBluetoothで接続し、待機中は画面を暗くしてアバターを表示。明るさの数値とソフトウェアの版は記載されていません。"
          : "The device connected to an iPhone over Bluetooth. The avatar stayed visible with a dimmer screen at idle. The author gave no brightness value or software revision."}</p>
        <a href="https://note.com/fresh_sedum5880/n/n048b523ab8e7" target="_blank" rel="noopener noreferrer">
          {ja ? "作者の使用記録を読む" : "Read the account (Japanese)"} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </div>
    <ObservationForm locale={locale} />
  </section>;
}
