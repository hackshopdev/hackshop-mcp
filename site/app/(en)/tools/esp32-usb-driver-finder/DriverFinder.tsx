"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { OPERATING_SYSTEMS, detectOs, type OsId } from "@/lib/tools/serial-ports";
import {
  NEED_LABEL,
  USB_ID_INPUT_LIMIT,
  bestUsbId,
  parseUsbIds,
  usbDriverAnswer,
  type UsbDriverAnswer,
} from "@/lib/tools/usb-drivers";
import { CopyCommand } from "../_components/CopyCommand";
import shared from "../tools.module.css";
import styles from "../esp32-port-finder/ports.module.css";

interface WebSerialPort {
  getInfo: () => { usbVendorId?: number; usbProductId?: number };
}

interface WebSerialNavigator extends Navigator {
  serial?: { requestPort: () => Promise<WebSerialPort> };
}

type DetectState = "idle" | "picking" | "cancelled" | "no-usb-id" | "error";
type Method = "web_serial" | "paste";

interface Result {
  answer: UsbDriverAnswer;
  method: Method;
  /** Other ids found in the pasted text, as vid:pid. */
  others: string[];
}

const hex = (value: number) => value.toString(16).padStart(4, "0");

const HOW_TO_READ: Record<OsId, { en: string; ja: string; command?: string }> = {
  windows: {
    en: "Open Device Manager, right-click the board (look under Other devices or Ports (COM & LPT)), choose Properties, open the Details tab and pick Hardware Ids from the Property list. Copy the first line. It looks like USB\\VID_10C4&PID_EA60.",
    ja: "デバイス マネージャーを開き、ボード（「ほかのデバイス」または「ポート (COM と LPT)」の中）を右クリックして「プロパティ」を選びます。「詳細」タブの「プロパティ」で「ハードウェア ID」を選び、1 行目をコピーします。USB\\VID_10C4&PID_EA60 のような形です。",
  },
  linux: {
    en: "Run lsusb with the board plugged in and paste the output. The board's line looks like Bus 001 Device 005: ID 10c4:ea60.",
    ja: "ボードを接続した状態で lsusb を実行し、出力を貼り付けます。ボードの行は Bus 001 Device 005: ID 10c4:ea60 のような形です。",
    command: "lsusb",
  },
  mac: {
    en: "Open System Information (hold Option and choose Apple menu > System Information), select USB under Hardware, click the board and copy the Vendor ID and Product ID lines. Output from system_profiler or ioreg works too.",
    ja: "「システム情報」を開き（Option キーを押しながら Apple メニュー >「システム情報」）、「ハードウェア」の「USB」でボードを選び、Vendor ID（製造元 ID）と Product ID（製品 ID）の行をコピーします。system_profiler や ioreg の出力も読み取れます。",
  },
};

export function DriverFinder({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const [os, setOs] = useState<OsId>("windows");
  const [supported, setSupported] = useState<boolean | null>(null);
  const [detectState, setDetectState] = useState<DetectState>("idle");
  const [pasted, setPasted] = useState("");
  const [pasteMissed, setPasteMissed] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    try {
      setSupported(typeof (navigator as WebSerialNavigator).serial?.requestPort === "function");
      const guessed = detectOs(navigator.userAgent);
      if (guessed) setOs(guessed);
    } catch {
      setSupported(false);
    }
  }, []);

  const show = (vid: number, pid: number | null, method: Method, others: string[] = []) => {
    const answer = usbDriverAnswer(vid, pid);
    setResult({ answer, method, others });
    // Ids of known chips only: never the pasted text.
    track("esp32_driver_identified", { chip: answer.group, method, os, locale });
  };

  const detect = async () => {
    const serial = (navigator as WebSerialNavigator).serial;
    if (typeof serial?.requestPort !== "function") {
      setSupported(false);
      return;
    }
    setDetectState("picking");
    try {
      const port = await serial.requestPort();
      const info = typeof port.getInfo === "function" ? port.getInfo() : {};
      if (typeof info.usbVendorId !== "number") {
        setDetectState("no-usb-id");
        return;
      }
      setDetectState("idle");
      show(info.usbVendorId, typeof info.usbProductId === "number" ? info.usbProductId : null, "web_serial");
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      setDetectState(name === "NotFoundError" || name === "AbortError" ? "cancelled" : "error");
    }
  };

  const readPaste = () => {
    const ids = parseUsbIds(pasted);
    const best = bestUsbId(ids);
    if (!best) {
      setPasteMissed(true);
      setResult(null);
      return;
    }
    setPasteMissed(false);
    const others = ids
      .filter((id) => id !== best && id.pid !== null)
      .map((id) => `${hex(id.vid)}:${hex(id.pid as number)}`)
      .slice(0, 8);
    show(best.vid, best.pid, "paste", others);
  };

  const answer = result?.answer ?? null;
  const forOs = answer ? answer.byOs[os] : null;
  const how = HOW_TO_READ[os];
  const title =
    answer && answer.group === "unknown" ? (ja ? "表にない USB 機器" : "Not a USB serial chip in our table") : answer?.chip.name;

  const osPicker = (
    <fieldset className={shared.segmented}>
      <legend>{ja ? "パソコンの OS" : "Your computer"}</legend>
      {OPERATING_SYSTEMS.map((option) => (
        <button
          type="button"
          key={option.id}
          className={shared.segmentButton}
          aria-pressed={os === option.id}
          onClick={() => setOs(option.id)}
          data-os={option.id}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );

  return (
    <div className={styles.finder} data-testid="driver-finder">
      <section className={`${shared.panel} ${styles.detector}`} aria-labelledby="driver-detect-title">
        <div className={styles.detectorHead}>
          <div>
            <p className={styles.detectorEyebrow}>{ja ? "ブラウザーで確認 · Web Serial" : "Browser check · Web Serial"}</p>
            <h2 id="driver-detect-title">{ja ? "接続したボードの USB チップを読み取る" : "Read the USB chip on your plugged-in board"}</h2>
            <p className={styles.detectorCopy}>
              {ja ? (
                <>
                  ボードを USB で接続してボタンを押し、表示された一覧からボードを選びます。ブラウザーが USB の識別子（<code>VID:PID</code>
                  ）を読み取り、このページがチップ名と必要なドライバーを表示します。ポートを開く操作や書き込みは行いません。
                </>
              ) : (
                <>
                  Plug the board in, press the button and pick the board in the browser&apos;s list. The browser reads its USB
                  ID (<code>VID:PID</code>) and this page names the chip and the driver it needs. The port is never opened
                  and nothing is written to the board.
                </>
              )}
            </p>
          </div>
          <div className={styles.detectorActions}>
            {supported === false ? (
              <p className={styles.detectorFallback} role="note">
                {ja
                  ? "このブラウザーでは Web Serial を利用できません（Chrome 89 以降などのデスクトップ版ブラウザーが対応しています）。下の欄に USB の ID を貼り付けてください。"
                  : "Web Serial isn't available in this browser (desktop Chrome 89 and later has it). Paste the USB ID below instead."}
              </p>
            ) : (
              <button
                type="button"
                className={styles.detectButton}
                onClick={() => void detect()}
                disabled={supported === null || detectState === "picking"}
                data-testid="driver-detect"
              >
                {detectState === "picking"
                  ? ja
                    ? "表示された一覧からボードを選んでください…"
                    : "Choose your board in the browser popup…"
                  : result?.method === "web_serial"
                    ? ja
                      ? "別のボードを調べる"
                      : "Detect another board"
                    : ja
                      ? "USB チップを調べる"
                      : "Detect my USB chip"}
              </button>
            )}
          </div>
        </div>

        {detectState === "cancelled" ? (
          <p className={styles.detectorNote} role="status" aria-live="polite">
            {ja ? (
              <>
                ポートは選択されませんでした。一覧にボードがなかった場合は、下の欄に USB の ID を貼り付けてください。OS 側でも何も表示されない場合は、
                <a href="#nothing-shows">「どこにも表示されないとき」</a>をご覧ください。
              </>
            ) : (
              <>
                No port was selected. If your board wasn&apos;t in the list, paste its USB ID below. If the computer shows
                nothing at all, see <a href="#nothing-shows">when nothing shows up anywhere</a>.
              </>
            )}
          </p>
        ) : null}
        {detectState === "no-usb-id" ? (
          <p className={styles.detectorWarn} role="status" aria-live="polite">
            {ja
              ? "選択したポートには USB の ID がありません。Bluetooth や内蔵のシリアルポートの可能性があります。もう一度ボタンを押して、ボードのポートを選んでください。"
              : "The port you picked has no USB ID, so it is probably a Bluetooth or built-in serial port. Press the button again and pick the board's port."}
          </p>
        ) : null}
        {detectState === "error" ? (
          <p className={styles.detectorWarn} role="status" aria-live="polite">
            {ja
              ? "ブラウザーがシリアルポートへのアクセスを許可しませんでした。下の欄に USB の ID を貼り付けて確認できます。"
              : "The browser did not allow serial access. You can paste the USB ID below instead."}
          </p>
        ) : null}
      </section>

      <section className={styles.compare} aria-labelledby="driver-paste-title">
        <h2 id="driver-paste-title">{ja ? "または USB の ID を貼り付ける" : "Or paste the USB ID"}</h2>
        <p>
          {ja
            ? "Web Serial を使えないブラウザーの場合や、ブラウザーの一覧にボードが出ない場合に使います。"
            : "Use this when your browser has no Web Serial, or when the board isn't in the browser's list."}
        </p>
        {osPicker}
        <p>{ja ? how.ja : how.en}</p>
        {how.command ? <CopyCommand locale={locale} command={how.command} label="USB device list" /> : null}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            readPaste();
          }}
        >
          <div className={styles.listings}>
            <label>
              {ja ? "ハードウェア ID、lsusb の出力、または製造元 ID と製品 ID" : "Hardware ID, lsusb output, or Vendor ID and Product ID"}
              <textarea
                className="ph-no-capture ph-mask"
                maxLength={USB_ID_INPUT_LIMIT}
                value={pasted}
                onChange={(event) => {
                  setPasted(event.target.value);
                  setPasteMissed(false);
                }}
                placeholder={"USB\\VID_10C4&PID_EA60"}
                spellCheck={false}
                data-testid="driver-paste"
              />
            </label>
          </div>
          <button type="submit" className={styles.detectButton}>
            {ja ? "ID からドライバーを調べる" : "Find the driver for this ID"}
          </button>
        </form>
        <p className={shared.hint}>
          {ja
            ? "貼り付けた内容はこのページの中だけで処理され、送信されません。"
            : "What you paste is read on this page only and is never sent anywhere."}
        </p>
        {pasteMissed ? (
          <p className={styles.detectorWarn} role="status" aria-live="polite">
            {ja ? (
              <>
                USB の ID が見つかりませんでした。<code>USB\VID_1A86&amp;PID_7523</code> や <code>ID 1a86:7523</code>{" "}
                のように、4 桁の ID が 2 つ並んだ行を貼り付けてください。
              </>
            ) : (
              <>
                No USB ID found in that text. Paste a line with two four-digit IDs, such as{" "}
                <code>USB\VID_1A86&amp;PID_7523</code> or <code>ID 1a86:7523</code>.
              </>
            )}
          </p>
        ) : null}
      </section>

      {answer && forOs ? (
        <section className={styles.detectedResult} role="status" aria-live="polite" data-testid="driver-result">
          <div className={styles.detectedTop}>
            <strong>{title}</strong>
            {answer.chip.vidHex ? (
              <code className={styles.vidPid}>
                {answer.chip.vidHex}:{answer.chip.pidHex ?? "????"}
              </code>
            ) : null}
          </div>
          <p className={styles.detectorCopy}>{ja ? answer.summary.ja : answer.summary.en}</p>
          {osPicker}
          <dl className={styles.detectedGrid}>
            <div>
              <dt>
                {ja ? "ドライバー" : "Driver"} ({OPERATING_SYSTEMS.find((item) => item.id === os)?.label})
              </dt>
              <dd>
                <strong>{ja ? NEED_LABEL[forOs.need].ja : NEED_LABEL[forOs.need].en}</strong>
              </dd>
            </div>
            <div>
              <dt>{ja ? "説明" : "What to do"}</dt>
              <dd>
                {ja ? forOs.text.ja : forOs.text.en}{" "}
                {forOs.download ? (
                  <a href={forOs.download.url} target="_blank" rel="noopener noreferrer">
                    {ja ? forOs.download.label.ja : forOs.download.label.en} ↗
                  </a>
                ) : null}
              </dd>
            </div>
            <div>
              <dt>{ja ? "表示されるポート名" : "Port name to expect"}</dt>
              <dd>{forOs.port ? <code>{forOs.port}</code> : ja ? "資料に記載がありません" : "Not given in the sources"}</dd>
            </div>
          </dl>
          {result && result.others.length > 0 ? (
            <p className={shared.hint}>
              {ja ? "貼り付けた内容にはほかの USB 機器も含まれていました：" : "Your text also listed other USB devices: "}
              <code>{result.others.join(", ")}</code>
              {ja
                ? "。ボードを抜いたときに消える行が、ボードの ID です。"
                : ". The line that disappears when you unplug the board is the board's."}
            </p>
          ) : null}
          {answer.sources.length > 0 ? (
            <p className={shared.hint}>
              {ja ? "出典：" : "Sources: "}
              {answer.sources.map((source, index) => (
                <span key={source.url}>
                  {index > 0 ? " · " : null}
                  <a className={styles.source} href={source.url} target="_blank" rel="noopener noreferrer">
                    {ja ? source.label.ja : source.label.en}
                  </a>
                </span>
              ))}
            </p>
          ) : null}
          <p className={styles.detectorCopy}>
            {ja ? (
              <>
                ドライバーを確認できたら、<Link href={`${prefix}/tools/esp32-port-finder`}>ESP32 のポートを探す</Link>
                でどのポートを選ぶか確認します。ポートはあるのに書き込みに失敗する場合は、
                <Link href={`${prefix}/tools/esp32-failed-to-connect`}>「Failed to connect」の原因を調べる</Link>へ進んでください。
              </>
            ) : (
              <>
                Driver sorted? <Link href={`${prefix}/tools/esp32-port-finder`}>Find which port is your ESP32</Link>. If the
                port is there but uploads fail, <Link href={`${prefix}/tools/esp32-failed-to-connect`}>decode the upload error</Link>.
              </>
            )}
          </p>
        </section>
      ) : null}

      <section className={styles.checklist} aria-labelledby="nothing-shows">
        <h2 id="nothing-shows">{ja ? "どこにも表示されないとき" : "When nothing shows up anywhere"}</h2>
        <ol>
          <li>
            <h3>{ja ? "OS 側で USB 機器として見えているか確認する" : "Check whether the computer sees a USB device at all"}</h3>
            <p>
              {ja
                ? "ボードを抜き差ししながら、Windows ではデバイス マネージャー、Linux では lsusb、macOS では「システム情報」の USB を確認します。接続したときに行が増えれば、USB 機器としては認識されています。その行の ID を上の欄に貼り付けてください。"
                : "Unplug and replug the board while watching Device Manager on Windows, lsusb on Linux, or USB in System Information on macOS. If a line appears when you plug in, the computer sees the device: paste that line's ID above."}
            </p>
          </li>
          <li>
            <h3>{ja ? "何も増えない場合はドライバーの問題ではありません" : "If no line appears, a driver won't help"}</h3>
            <p>
              {ja ? (
                <>
                  パソコンが USB 機器を検出できていない状態です。ドライバーは OS が検出した機器に対して読み込まれるものなので、この段階ではケーブルか差し込み口を確認します。データ通信に使えるとわかっているケーブルに替え、ハブを外してパソコン本体の USB
                  ポートに直接つなぎ、ボードに USB の差し込み口が 2 つある場合はもう一方も試してください。順番に確認する手順は
                  <Link href={`${prefix}/tools/esp32-port-finder#not-showing`}>ESP32 のポートを探す</Link>にあります。
                </>
              ) : (
                <>
                  The computer isn&apos;t detecting a USB device, and a driver only loads for a device the system has
                  detected. Look at the cable and the socket: swap to a cable you know carries data, plug straight into
                  the computer instead of a hub, and try the board&apos;s other USB socket if it has two. The{" "}
                  <Link href={`${prefix}/tools/esp32-port-finder#not-showing`}>ESP32 port finder</Link> walks through
                  these checks in order.
                </>
              )}
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}
