"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import {
  BOOT_GUIDES,
  ERROR_GUIDES,
  FIXES,
  LEGACY_WORDING_NOTE,
  LOG_INPUT_LIMIT,
  SERIAL_HINT_NOTE,
  classifyBootLog,
  decodeEsptoolLog,
  fixesForLog,
  type BootLogReading,
  type DecodedLog,
} from "@/lib/tools/esptool-errors";
import {
  isEspressifUsbPort,
  readSerialText,
  type ReadOnlySerialPort,
  type SerialPortUsbInfo,
} from "@/lib/tools/serial-read";
import { ESPTOOL_BOOT_MODE_URL } from "@/lib/tools/sources";
import { CopyCommand } from "../_components/CopyCommand";
import shared from "../tools.module.css";
import styles from "../esp32-port-finder/ports.module.css";

/** The port as the reader may use it, plus `getInfo()`, which only reports the USB ids. */
type PickedPort = ReadOnlySerialPort & { getInfo?: () => SerialPortUsbInfo };

interface WebSerialNavigator extends Navigator {
  serial?: { requestPort: () => Promise<PickedPort> };
}

type BootState = "idle" | "picking" | "listening" | "done" | "cancelled" | "open-failed";

const LISTEN_MS = 10_000;

const EXAMPLE_LOG = [
  "esptool.py v4.5.1",
  "Serial port COM5",
  "Connecting......................................",
  "",
  "A fatal error occurred: Failed to connect to ESP32: No serial data received.",
].join("\n");

const TOOL_LINKS = {
  "port-finder": { path: "/tools/esp32-port-finder", en: "Open the ESP32 port finder", ja: "ESP32 のポートを探す" },
  "driver-finder": { path: "/tools/esp32-usb-driver-finder", en: "Open the USB driver finder", ja: "USB ドライバーを調べる" },
} as const;

/** Keep what the board printed readable: anything that is not plain text becomes a dot. */
function printable(text: string): string {
  return text.slice(-4000).replace(/[^\x20-\x7e\r\n\t]/g, "·");
}

export function ConnectFixer({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const t = (text: { en: string; ja: string }) => (ja ? text.ja : text.en);

  const [log, setLog] = useState("");
  const [decoded, setDecoded] = useState<DecodedLog | null>(null);

  const [supported, setSupported] = useState<boolean | null>(null);
  const [bootState, setBootState] = useState<BootState>("idle");
  const [bootText, setBootText] = useState("");
  const [bootReading, setBootReading] = useState<BootLogReading | null>(null);
  const [disconnected, setDisconnected] = useState(false);
  // True when getInfo() shows the port is the chip's own USB (vendor id 303a).
  const [nativeUsb, setNativeUsb] = useState(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      setSupported(typeof (navigator as WebSerialNavigator).serial?.requestPort === "function");
    } catch {
      setSupported(false);
    }
    return () => abort.current?.abort();
  }, []);

  const decode = (text: string, sample = false) => {
    const next = decodeEsptoolLog(text);
    setDecoded(next);
    // The matched pattern id only: never the log text, port name or chip.
    track("esp32_error_decoded", { pattern: next.pattern ?? "none", legacy_wording: next.legacyWording, sample, locale });
  };

  const listen = async () => {
    const serial = (navigator as WebSerialNavigator).serial;
    if (typeof serial?.requestPort !== "function") {
      setSupported(false);
      return;
    }
    setBootState("picking");
    setBootText("");
    setBootReading(null);
    setDisconnected(false);
    setNativeUsb(false);
    let port: PickedPort;
    try {
      port = await serial.requestPort();
    } catch {
      setBootState("cancelled");
      return;
    }
    let native = false;
    try {
      native = isEspressifUsbPort(port.getInfo?.());
    } catch {
      native = false;
    }
    setNativeUsb(native);
    const controller = new AbortController();
    abort.current = controller;
    setBootState("listening");
    try {
      const result = await readSerialText(port, {
        durationMs: LISTEN_MS,
        signal: controller.signal,
        onText: setBootText,
      });
      const reading = classifyBootLog(result.text);
      setBootText(result.text);
      setBootReading(reading);
      setDisconnected(result.disconnected);
      setBootState("done");
      // The outcome only: never what the board printed.
      track("esp32_boot_message_read", {
        result: reading.mode,
        native_usb: native,
        port_dropped: result.disconnected,
        locale,
      });
    } catch {
      setBootState("open-failed");
    } finally {
      abort.current = null;
    }
  };

  const guide = decoded?.pattern ? ERROR_GUIDES[decoded.pattern] : null;
  const bootGuide = bootReading ? BOOT_GUIDES[bootReading.mode] : null;
  const pastedBoot = decoded?.bootLog ? BOOT_GUIDES[decoded.bootLog.mode] : null;
  const fixes = decoded ? fixesForLog(decoded) : [];
  // The chip's own USB port drops when the board resets, so a read that ended
  // that way with no boot line is not "nothing arrived, check the power".
  const droppedOnReset =
    disconnected && nativeUsb && (bootReading?.mode === "empty" || bootReading?.mode === "no-banner");

  return (
    <div className={styles.finder} data-testid="connect-fixer">
      <section className={styles.compare} aria-labelledby="fixer-paste-title">
        <h2 id="fixer-paste-title">{ja ? "書き込みエラーのログを貼り付ける" : "Paste the upload error"}</h2>
        <p>
          {ja
            ? "Arduino IDE の出力欄、PlatformIO のターミナル、または esptool の出力をそのまま貼り付けます。エラーの行だけでも、ログ全体でも構いません。"
            : "Copy the output from Arduino IDE's output panel, the PlatformIO terminal or esptool itself. One error line is enough, and a whole log works too."}
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            decode(log);
          }}
        >
          <div className={styles.listings}>
            <label>
              {ja ? "エラーログ" : "Error log"}
              <textarea
                className="ph-no-capture ph-mask"
                maxLength={LOG_INPUT_LIMIT}
                value={log}
                onChange={(event) => {
                  setLog(event.target.value);
                  setDecoded(null);
                }}
                placeholder="A fatal error occurred: Failed to connect to ESP32: No serial data received."
                spellCheck={false}
                data-testid="fixer-log"
              />
            </label>
          </div>
          <button type="submit" className={styles.detectButton} disabled={log.trim() === ""}>
            {ja ? "原因を調べる" : "Find the cause"}
          </button>{" "}
          <button
            type="button"
            className={shared.copyButton}
            onClick={() => {
              setLog(EXAMPLE_LOG);
              decode(EXAMPLE_LOG, true);
            }}
          >
            {ja ? "例を入れて試す" : "Try an example"}
          </button>
        </form>
        <p className={shared.hint}>
          {ja
            ? "貼り付けたログはこのページの中だけで処理され、送信されません。"
            : "The log is read on this page only and is never sent anywhere."}
        </p>
      </section>

      {decoded && !guide ? (
        <p className={styles.detectorWarn} role="status" aria-live="polite" data-testid="fixer-none">
          {ja ? (
            <>
              このテキストには、このページが対応している esptool のエラーが見つかりませんでした。<code>A fatal error occurred:</code>{" "}
              で始まる行を含めて貼り付けてください。ポート自体が表示されない場合は
              <Link href={`${prefix}/tools/esp32-port-finder`}>ESP32 のポートを探す</Link>を、ドライバーが不明な場合は
              <Link href={`${prefix}/tools/esp32-usb-driver-finder`}>USB ドライバーを調べる</Link>をご利用ください。
            </>
          ) : (
            <>
              None of the esptool errors this page knows is in that text. Paste the part that includes the line
              starting with <code>A fatal error occurred:</code>. If no port shows up at all, use the{" "}
              <Link href={`${prefix}/tools/esp32-port-finder`}>ESP32 port finder</Link>; if you don&apos;t know which
              driver the board needs, use the <Link href={`${prefix}/tools/esp32-usb-driver-finder`}>USB driver finder</Link>.
            </>
          )}
        </p>
      ) : null}

      {decoded && guide ? (
        <>
          <section className={styles.detectedResult} role="status" aria-live="polite" data-testid="fixer-result">
            <div className={styles.detectedTop}>
              <strong>{t(guide.title)}</strong>
            </div>
            <p className={styles.detectorCopy}>
              {ja ? "一致したメッセージ：" : "Matched message: "}
              <code>{guide.message}</code>
            </p>
            <p className={styles.detectorCopy}>{t(guide.cause)}</p>
            {decoded.legacyWording ? <p className={styles.detectorNote}>{t(LEGACY_WORDING_NOTE)}</p> : null}
            {decoded.serialHint ? <p className={styles.detectorNote}>{t(SERIAL_HINT_NOTE[decoded.serialHint])}</p> : null}
            {decoded.bootValue ? (
              <p className={styles.detectorNote}>
                {ja ? (
                  <>
                    かっこ内の <code>{decoded.bootValue}</code> は、ROM の起動ログに出る <code>boot:</code>{" "}
                    の値です。Espressif はこの値を、起動モードを決めるピンの状態を 16 進数で表したものと説明しています。
                  </>
                ) : (
                  <>
                    The <code>{decoded.bootValue}</code> in brackets is the <code>boot:</code> value from the ROM boot
                    log. Espressif describes it as the state of the boot-mode pins, written in hexadecimal.
                  </>
                )}
              </p>
            ) : null}
            {pastedBoot ? (
              <p className={styles.detectorNote}>
                <strong>{ja ? "ログ内の起動メッセージ：" : "Boot message in your log: "}</strong>
                {t(pastedBoot.title)}
                {ja ? "。" : ". "}
                {t(pastedBoot.body)}
              </p>
            ) : null}
            {decoded.esptoolVersion || decoded.chip || decoded.port ? (
              <dl className={`${styles.detectedGrid} ph-no-capture ph-mask`}>
                <div>
                  <dt>esptool</dt>
                  <dd>{decoded.esptoolVersion ? `v${decoded.esptoolVersion}` : ja ? "ログに記載なし" : "Not in the log"}</dd>
                </div>
                <div>
                  <dt>{ja ? "チップ" : "Chip"}</dt>
                  <dd>{decoded.chip ?? (ja ? "ログに記載なし" : "Not in the log")}</dd>
                </div>
                <div>
                  <dt>{ja ? "ポート" : "Port"}</dt>
                  <dd>{decoded.port ? <code>{decoded.port}</code> : ja ? "ログに記載なし" : "Not in the log"}</dd>
                </div>
              </dl>
            ) : null}
            {decoded.also.length > 0 ? (
              <p className={shared.hint}>
                {ja ? "同じログにほかのエラーもありました：" : "Your log also contains: "}
                {decoded.also.map((id, index) => (
                  <span key={id}>
                    {index > 0 ? " · " : null}
                    <code>{ERROR_GUIDES[id].message}</code>
                  </span>
                ))}
              </p>
            ) : null}
          </section>

          <section className={styles.checklist} aria-labelledby="fixer-fixes">
            <h2 id="fixer-fixes">{ja ? "上から順に試す対処" : "Fixes to try, in this order"}</h2>
            <ol>
              {fixes.map((id) => {
                const fix = FIXES[id];
                const link = fix.tool ? TOOL_LINKS[fix.tool] : null;
                return (
                  <li key={id} data-fix={id}>
                    <h3>{t(fix.title)}</h3>
                    <p>{t(fix.body)}</p>
                    {fix.command ? <CopyCommand locale={locale} command={fix.command} label={fix.title.en.toLowerCase()} /> : null}
                    {link ? (
                      <p>
                        <Link href={`${prefix}${link.path}`}>{ja ? link.ja : link.en}</Link>
                      </p>
                    ) : null}
                    <a className={styles.source} href={fix.source.url} target="_blank" rel="noopener noreferrer">
                      {ja ? "出典" : "Source"}: {t(fix.source.label)}
                    </a>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      ) : null}

      <section className={`${shared.panel} ${styles.detector}`} aria-labelledby="boot-read-title">
        <div className={styles.detectorHead}>
          <div>
            <p className={styles.detectorEyebrow}>{ja ? "読み取り専用 · Web Serial" : "Read-only · Web Serial"}</p>
            <h2 id="boot-read-title">{ja ? "ボードの起動メッセージを読み取る" : "Read your board's boot message"}</h2>
            <p className={styles.detectorCopy}>
              {ja ? (
                <>
                  ESP32 はリセット直後に、どのモードで起動したかを 1 行で出力します。このページは選んだポートを 115200 baud
                  で開き、10 秒間受信して閉じます。ボードには何も送信しません。リセットは、ボードの RESET（EN）ボタンをご自身で押してください。
                  ポートを開くと、シリアルモニターを開いたときと同じように DTR と RTS の信号が有効になります。Espressif
                  の自動リセット回路を備えたボードでは、通常これでチップがリセットされることはありません。ポートを開いたあと、このページがこの
                  2 本の信号を変更することはありません。
                </>
              ) : (
                <>
                  Right after a reset, an ESP32 prints one line that says which mode it started in. This page opens the
                  port you pick at 115200 baud, listens for 10 seconds and closes it. It sends nothing to the board: you
                  press the board&apos;s RESET (EN) button yourself. Opening the port switches the DTR and RTS lines on,
                  as any serial monitor does. On boards with Espressif&apos;s auto-reset circuit that normally does not
                  reset the chip, and the page never changes the two lines after opening.
                </>
              )}
            </p>
          </div>
          <div className={styles.detectorActions}>
            {supported === false ? (
              <p className={styles.detectorFallback} role="note">
                {ja
                  ? "このブラウザーでは Web Serial を利用できません（Chrome 89 以降などのデスクトップ版ブラウザーが対応しています）。上のログ貼り付けはどのブラウザーでも使えます。"
                  : "Web Serial isn't available in this browser (desktop Chrome 89 and later has it). The log box above works in every browser."}
              </p>
            ) : bootState === "listening" ? (
              <button type="button" className={styles.detectButton} onClick={() => abort.current?.abort()}>
                {ja ? "読み取りを止める" : "Stop listening"}
              </button>
            ) : (
              <button
                type="button"
                className={styles.detectButton}
                onClick={() => void listen()}
                disabled={supported === null || bootState === "picking"}
                data-testid="boot-read"
              >
                {bootState === "picking"
                  ? ja
                    ? "表示された一覧からボードを選んでください…"
                    : "Choose your board in the browser popup…"
                  : bootState === "done"
                    ? ja
                      ? "もう一度読み取る"
                      : "Read again"
                    : ja
                      ? "起動メッセージを読み取る"
                      : "Read the boot message"}
              </button>
            )}
          </div>
        </div>

        <div className={shared.prose}>
        <ol>
          <li>
            {ja
              ? "Arduino IDE のシリアルモニターなど、ポートを使っているアプリを閉じます。"
              : "Close anything else that uses the port, such as Arduino IDE's Serial Monitor."}
          </li>
          <li>
            {ja
              ? "ボタンを押してボードのポートを選び、読み取り中に RESET（EN）を 1 回押します。"
              : "Press the button, pick the board's port, then press RESET (EN) once while the page is listening."}
          </li>
          <li>
            {ja
              ? "ダウンロードモードに入れるか確かめるには、もう一度読み取り、BOOT を押したまま RESET を押します。"
              : "To test download mode, read again and hold BOOT while you press RESET."}
          </li>
        </ol>
        <p>
          {ja
            ? "USB シリアル変換チップを介さず、チップ内蔵の USB でつながるボード（USB ベンダー ID 303a）では、RESET を押すとポートが切断され、読み取りはその時点で終わります。これは想定どおりの動作です。"
            : "On a board that connects through the chip's own USB port instead of a separate USB-to-serial chip (USB vendor ID 303a), pressing RESET disconnects the port, so the read ends at that moment. That is expected."}
        </p>
        <p>
          {ja ? (
            <>
              EN と GPIO0 が DTR と RTS に直接つながっているボードでは、このページが受信している間、チップがリセット状態のままになることがあります（
              <a href={ESPTOOL_BOOT_MODE_URL} target="_blank" rel="noopener noreferrer">
                Espressif：起動モードの選択
              </a>
              ）。
            </>
          ) : (
            <>
              On a board wired with DTR and RTS straight to EN and GPIO0, the open port can hold the chip in reset
              while the page listens (
              <a href={ESPTOOL_BOOT_MODE_URL} target="_blank" rel="noopener noreferrer">
                Espressif: boot mode selection
              </a>
              ).
            </>
          )}
        </p>
        </div>

        {bootState === "listening" ? (
          <p className={styles.detectorNote} role="status" aria-live="polite">
            {ja ? "受信中です（最長 10 秒）。ボードの RESET（EN）を押してください。" : "Listening for up to 10 seconds. Press RESET (EN) on the board now."}
            {nativeUsb
              ? ja
                ? " このポートはチップ内蔵の USB です（ベンダー ID 303a）。RESET を押すとポートが切断され、読み取りはそこで終わります。これは想定どおりの動作です。"
                : " This port is the chip's own USB (vendor ID 303a). Pressing RESET disconnects it, so the read will end at that moment. That is expected."
              : null}
          </p>
        ) : null}
        {bootState === "cancelled" ? (
          <p className={styles.detectorNote} role="status" aria-live="polite">
            {ja ? (
              <>
                ポートは選択されませんでした。一覧にボードがない場合は、
                <Link href={`${prefix}/tools/esp32-port-finder`}>ESP32 のポートを探す</Link>で確認してください。
              </>
            ) : (
              <>
                No port was selected. If the board isn&apos;t in the list, start with the{" "}
                <Link href={`${prefix}/tools/esp32-port-finder`}>ESP32 port finder</Link>.
              </>
            )}
          </p>
        ) : null}
        {bootState === "open-failed" ? (
          <p className={styles.detectorWarn} role="status" aria-live="polite">
            {ja
              ? "ブラウザーがポートを開けませんでした。ほかのアプリがポートを開いている可能性があります。シリアルモニターや書き込み中の IDE を閉じてから、もう一度試してください。"
              : "The browser could not open the port. Another program probably has it open: close serial monitors and any IDE that is uploading, then try again."}
          </p>
        ) : null}

        {(bootState === "listening" || bootState === "done") && bootText !== "" ? (
          <div className={`${shared.codeRow} ph-no-capture ph-mask`}>
            <pre data-testid="boot-text">
              <code>{printable(bootText)}</code>
            </pre>
          </div>
        ) : null}

        {bootState === "done" && bootGuide && bootReading ? (
          <div className={styles.detectedResult} role="status" aria-live="polite" data-testid="boot-result">
            <div className={styles.detectedTop}>
              <strong>
                {droppedOnReset
                  ? ja
                    ? "リセットでポートが切断されました"
                    : "The port disconnected when the board reset"
                  : t(bootGuide.title)}
              </strong>
              {bootReading.bootValue ? <code className={styles.vidPid}>boot:{bootReading.bootValue}</code> : null}
            </div>
            <p className={styles.detectorCopy}>
              {droppedOnReset
                ? ja
                  ? "ポートが切断される前に、起動メッセージの行は届きませんでした。このポートはチップ内蔵の USB（ベンダー ID 303a）で、RESET を押すとポートが切断されるのは想定どおりの動作です。ボードの故障を示すものではありません。ダウンロードモードに入れるには、BOOT を押したまま RESET を押して離し、BOOT を離してから書き込んでください。"
                  : "No boot line arrived before the port disconnected. This port is the chip's own USB (vendor ID 303a), and it is expected to disconnect when you press RESET, so this does not point to a fault. To put the board in download mode, hold BOOT, press and release RESET, let go of BOOT, then upload."
                : t(bootGuide.body)}
            </p>
            {bootReading.modeName || bootReading.resetReason ? (
              <p className={shared.hint}>
                {bootReading.resetReason ? (
                  <>
                    {ja ? "リセット要因：" : "Reset reason: "}
                    <code>{bootReading.resetReason}</code>{" "}
                  </>
                ) : null}
                {bootReading.modeName ? (
                  <>
                    {ja ? "起動モード：" : "Boot mode: "}
                    <code>{bootReading.modeName}</code>
                  </>
                ) : null}
              </p>
            ) : null}
            {disconnected && !droppedOnReset ? (
              <p className={styles.detectorNote}>
                {nativeUsb
                  ? ja
                    ? "読み取り中にポートが切断されました。このポートはチップ内蔵の USB（ベンダー ID 303a）で、RESET を押すと切断されるのは想定どおりの動作です。上の結果は、切断される前に届いた内容から判定しています。"
                    : "The port disconnected while the page was listening. This port is the chip's own USB (vendor ID 303a), and it is expected to disconnect when you press RESET. The result above comes from what arrived before that."
                  : ja
                    ? "読み取り中にポートが切断されました。チップ内蔵の USB でつながるボードでは、RESET を押したときに切断されるのは想定どおりの動作です。それ以外のボードでは、ケーブルが抜けたか、USB の接続が切れています。Espressif は、USB Serial/JTAG を内蔵したチップでは、プログラムが USB のピン設定を変えた場合やディープスリープに入った場合にも、ポートがパソコンから見えなくなると説明しています。"
                    : "The port disconnected while the page was listening. On a board that connects through the chip's own USB port, that is expected when you press RESET. On other boards, the cable came out or the USB connection dropped. Espressif also notes that on chips with a built-in USB Serial/JTAG port, the port disappears from the computer when the program reconfigures the USB pins or goes into deep sleep."}
              </p>
            ) : null}
            {bootReading.mode === "empty" && !droppedOnReset ? (
              <p className={styles.detectorNote}>
                {ja
                  ? "もう 1 つの原因：ポートを開くと、シリアルモニターを開いたときと同じように DTR と RTS の信号が有効になります。Espressif の自動リセット回路を通さず、この 2 本が EN と GPIO0 に直接つながっているボードでは、このページが受信している間チップがリセット状態のままになり、何も出力されません。Espressif は起動モードのページでこの動作を説明しています。ポートを開いたあと、このページがこの 2 本の信号を変更することはありません。"
                  : "One more cause: opening the port switches DTR and RTS on, as any serial monitor does. On a board where those lines are wired straight to EN and GPIO0 instead of going through Espressif's auto-reset circuit, that holds the chip in reset while the page listens, so it prints nothing. Espressif describes this on its boot mode page. The page never changes the two lines after opening the port."}
              </p>
            ) : null}
            {droppedOnReset ? null : (
              <a className={styles.source} href={bootGuide.source.url} target="_blank" rel="noopener noreferrer">
                {ja ? "出典" : "Source"}: {t(bootGuide.source.label)}
              </a>
            )}
            <p className={shared.hint}>
              {ja
                ? "ポートは読み取りの終了と同時に閉じています。そのまま書き込みを試せます。"
                : "The port was closed as soon as reading stopped, so you can upload again right away."}
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
