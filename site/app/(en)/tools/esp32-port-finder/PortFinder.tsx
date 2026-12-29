"use client";

import { SharePublic } from "@/components/SharePublic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { track } from "@/lib/analytics";
import { boardById } from "@/lib/tools/board-lookup";
import {
  FAMILY_LABEL,
  OPERATING_SYSTEMS,
  detectOs,
  familyForBoard,
  flashCommandFor,
  identifyUsbSerialChip,
  isOsId,
  notShowingUpChecklist,
  newSerialPorts,
  portBoardChoices,
  portGuide,
  type OsId,
  type PortFamily,
  type UsbChipMatch,
} from "@/lib/tools/serial-ports";
import { CopyCommand } from "../_components/CopyCommand";
import shared from "../tools.module.css";
import { checkCopy, chipAdvice, familyNames, portExample, portSummary } from "../_components/UtilitiesPortCopy";
import styles from "./ports.module.css";

interface WebSerialPortInfo {
  usbVendorId?: number;
  usbProductId?: number;
}

interface WebSerialPort {
  getInfo: () => WebSerialPortInfo;
}

interface WebSerialNavigator extends Navigator {
  serial?: {
    requestPort: () => Promise<WebSerialPort>;
  };
}

const CHOICES = portBoardChoices();
const NATIVE = CHOICES.filter((choice) => choice.family === "native");
const BRIDGE = CHOICES.filter((choice) => choice.family !== "native");

const comparisonExamples: Record<OsId, { before: string; added: string }> = {
  windows: { before: "COM3", added: "COM14" },
  mac: { before: "/dev/cu.Bluetooth-Incoming-Port", added: "/dev/cu.usbmodem1101" },
  linux: { before: "/dev/ttyUSB0", added: "/dev/ttyACM0" },
};

function ComparePorts({ os, ja, boardId }: { os: OsId; ja: boolean; boardId?: string }) {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [result, setResult] = useState<string[] | null>(null);
  const example = comparisonExamples[os];

  return (
    <section className={styles.compare} aria-labelledby="compare-ports">
      <h2 id="compare-ports">{ja ? "接続前後のポートを比べる" : "Compare ports before and after USB"}</h2>
      <p>{ja ? "表示例" : "Example"} · {ja ? "接続前" : "Unplugged"} <code>{example.before}</code>
        {" → "}{ja ? "接続後" : "Plugged in"} <code>{example.before}</code> + <strong><code>{example.added}</code></strong></p>
      <p>{ja ? "この例では、Arduino IDE の「ツール」→「ポート」で " : "In this example, choose "}
        <strong><code>{example.added}</code></strong>{ja ? " を選びます。" : " in Arduino IDE under Tools → Port."}</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        const found = newSerialPorts(before, after);
        setResult(found);
        track("esp32_ports_compared", { os, locale: ja ? "ja" : "en", new_port_count: found.length });
      }}>
        <p>{ja ? "上の一覧表示コマンドを USB の接続前と接続後に実行し、結果を貼り付けてください。空の一覧は空欄のままで比較できます。" : "Run the port-list command above twice and paste the results. Leave a field blank if its command listed no ports."}</p>
        <div className={styles.listings}>
          <label>{ja ? "接続前" : "Before connecting"}
            <textarea className="ph-no-capture ph-mask" maxLength={16000} value={before} onChange={(e) => { setBefore(e.target.value); setResult(null); }} spellCheck={false} />
          </label>
          <label>{ja ? "接続後" : "After connecting"}
            <textarea className="ph-no-capture ph-mask" maxLength={16000} value={after} onChange={(e) => { setAfter(e.target.value); setResult(null); }} spellCheck={false} />
          </label>
        </div>
        <button type="submit" className={styles.detectButton}>{ja ? "自分のポートを比較する" : "Compare my ports"}</button>
      </form>
      <div role="status" className="ph-no-capture ph-mask">
        {result && (result.length === 0
          ? <p>{ja ? "新しく追加されたポートは見つかりませんでした。USB ハブを外し、データ通信に使えるケーブルでパソコンに直接接続して、もう一度比較してください。" : "No new port found. Connect directly to the computer using a known data cable, then compare again."}{" "}
              <a href="#not-showing">{ja ? "確認手順を見る" : "Check a missing port"}</a></p>
          : <p><strong>{result.join(", ")}</strong> · {result.length === 1
            ? (ja ? "USB を抜いてこのポートが消えることを確認し、接続し直して Arduino IDE の「ツール」→「ポート」で選びます。" : "Unplug once to confirm this port disappears, then reconnect and select it under Tools → Port in Arduino IDE.")
            : (ja ? "複数のポートが追加されました。機種の資料で書き込みに使うポートを確認してください。" : "Several ports appeared. Check your board guide for the programming interface before selecting one.")}</p>)}
        {result && result.length > 0 && (
          <p>
            <Link href={`${ja ? "/ja" : ""}/tools/does-my-board-run-muse${boardId ? "?board=" + boardId : ""}#check`}>
              {ja ? "このボードで使えるMuseの機能と注意点を確認" : "Check Muse compatibility and precautions for your board"}
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}

export function PortFinder({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const [os, setOs] = useState<OsId>("mac");
  const [boardId, setBoardId] = useState<string>("");
  const [webSerialSupported, setWebSerialSupported] = useState<boolean | null>(null);
  const [detectState, setDetectState] = useState<"idle" | "picking" | "detected" | "cancelled" | "error">("idle");
  const [detectedChip, setDetectedChip] = useState<UsbChipMatch | null>(null);
  const [detectError, setDetectError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const serialNav = navigator as WebSerialNavigator;
      setWebSerialSupported(typeof serialNav.serial?.requestPort === "function");
    } catch {
      setWebSerialSupported(false);
    }

    try {
      const params = new URLSearchParams(window.location.search);
      const osParam = params.get("os");
      if (isOsId(osParam)) setOs(osParam);
      else {
        const guessed = detectOs(navigator.userAgent);
        if (guessed) setOs(guessed);
      }
      const board = params.get("board");
      if (board && CHOICES.some((choice) => choice.id === board)) setBoardId(board);
    } catch {
      // keep defaults
    }
  }, []);

  const update = (nextOs: OsId, nextBoard: string) => {
    setOs(nextOs);
    setBoardId(nextBoard);
    try {
      const params = new URLSearchParams({ os: nextOs, ...(nextBoard ? { board: nextBoard } : {}) });
      window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
    } catch {
      // ignore
    }
  };

  const detectUsbChip = async () => {
    const serialNav = navigator as WebSerialNavigator;
    if (typeof serialNav.serial?.requestPort !== "function") {
      setWebSerialSupported(false);
      return;
    }

    setDetectState("picking");
    setDetectError(null);
    try {
      const port = await serialNav.serial.requestPort();
      const info = typeof port.getInfo === "function" ? port.getInfo() : {};
      const match = identifyUsbSerialChip(info.usbVendorId, info.usbProductId);
      setDetectedChip(match);
      setDetectState("detected");
      track("esp32_usb_detected", { chip_id: match.id, os });
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotFoundError" || name === "AbortError") {
        setDetectState("cancelled");
        return;
      }
      setDetectState("error");
      setDetectError(
        (ja ? "USB 機器から応答がないか、ブラウザーでアクセスが制限されています。データケーブルと上の OS 別手順を確認してください。" : "The browser blocked serial access or no device responded. Check your USB data cable and try the OS commands above."),
      );
    }
  };

  const boardFamily: PortFamily = familyForBoard(boardId);
  const family: PortFamily =
    boardId !== ""
      ? boardFamily
      : detectedChip && detectedChip.family !== "unknown"
        ? detectedChip.family
        : boardFamily;
  const guide = useMemo(() => portGuide(os, family), [os, family]);
  const checklist = useMemo(() => notShowingUpChecklist(os, family, boardId), [os, family, boardId]);
  const entry = boardById(boardId);
  const flash = os === "windows" ? null : flashCommandFor(entry?.build);

  return (
    <div className={styles.finder} data-testid="port-finder">
      <nav className={styles.jumps} aria-label={ja ? "ポートの確認方法" : "Port troubleshooting"}>
        <a href="#compare-ports">{ja ? "接続前後を比較" : "Compare port lists"}</a>
        <a href="#not-showing">{ja ? "ポートが出ない" : "Port missing in Arduino IDE?"}</a>
        <Link href={`${ja ? "/ja" : ""}/tools/esp32-usb-driver-finder`}>{ja ? "USBドライバーを探す" : "Find a USB driver"}</Link>
      </nav>
      <div className={`${shared.panel} ${styles.controls}`}>
        <fieldset className={shared.segmented}>
          <legend>{ja ? "パソコンの OS" : "Your computer"}</legend>
          {OPERATING_SYSTEMS.map((option) => (
            <button
              type="button"
              key={option.id}
              className={shared.segmentButton}
              aria-pressed={os === option.id}
              onClick={() => update(option.id, boardId)}
              data-os={option.id}
            >
              {option.label}
            </button>
          ))}
        </fieldset>
        <div>
          <label className={shared.fieldLabel} htmlFor="port-board">
            {ja ? "ボードの機種" : "Your board"}
          </label>
          <select
            id="port-board"
            className={shared.select}
            value={boardId}
            onChange={(event) => update(os, event.target.value)}
          >
            <option value="">{ja ? "機種が不明・一覧にない" : "Not sure, or not listed"}</option>
            <optgroup label={ja ? "ESP32 内蔵の USB（ネイティブ USB）" : "Native USB (the ESP32's own USB port)"}>
              {NATIVE.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.name}
                </option>
              ))}
            </optgroup>
            <optgroup label={ja ? "USB ブリッジ（CH340、CH342、CH9102）" : "USB bridge chip (CH340, CH342, CH9102)"}>
              {BRIDGE.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.name}
                </option>
              ))}
            </optgroup>
          </select>
          <p className={shared.hint}>
            {ja ? familyNames[family] : FAMILY_LABEL[family]}
            {!boardId && detectedChip && detectedChip.family !== "unknown" ? (ja ? "（Web Serial の検出結果）" : " (auto-filled from Web Serial)") : ""}
          </p>
        </div>
      </div>

      <div className={styles.answer}>
        <section className={styles.card} aria-labelledby="port-run">
          <h2 id="port-run">{ja ? "ポートの一覧を表示" : "List your ports"}</h2>
          {guide.commands.map((command) => (
            <div key={command.command} className={styles.command}>
              <p className={styles.commandLabel}>{ja ? (command.command === "lsusb" ? "USB チップを確認" : "ポート一覧を表示") : command.label}</p>
              <CopyCommand locale={locale} command={command.command} label={command.label.toLowerCase()} />
            </div>
          ))}
          {os === "windows" ? (
            <p className={shared.hint}>{ja ? "デバイス マネージャーの「ポート (COM と LPT)」でも確認できます。" : <>Or open Device Manager and expand Ports (COM &amp; LPT).</>}</p>
          ) : null}
        </section>

        <section className={styles.card} aria-labelledby="port-look">
          <h2 id="port-look">{ja ? "ポート名の例" : "Expected port names"}</h2>
          <ul className={styles.names}>
            {guide.looksLike.map((name) => (
              <li key={name}>
                <code>{ja ? portExample(name) : name}</code>
              </li>
            ))}
          </ul>
          <p className={styles.summary} data-testid="port-summary">
            {ja ? portSummary(os, family) : guide.summary}
          </p>
        </section>

        {flash ? (
          <section className={styles.card} aria-labelledby="port-flash">
            <h2 id="port-flash">{ja ? "SDK の書き込みコマンド" : "Flash with that port"}</h2>
            <CopyCommand locale={locale} command={flash} label="flash command" />
            <p className={shared.hint}>
              {ja ? "PORT を確認した名前に置き換えます。書き込む前に機種別の注意事項とバックアップ手順を確認し、SDK の esp32 フォルダーで実行してください。" : <>Swap PORT for the name you found. Run it in the SDK&apos;s esp32 folder.</>}{" "}
              {entry ? (
                <Link href={`${ja ? "/ja" : ""}/tools/does-my-board-run-muse?board=${entry.id}#check`}>{ja ? "このボードの対応状況を確認" : "More about this board"}</Link>
              ) : null}
            </p>
          </section>
        ) : null}
      </div>

      <ComparePorts key={os} os={os} ja={ja} boardId={entry?.id} />

      <SharePublic path={`${ja ? "/ja" : ""}/tools/esp32-port-finder`} label={ja ? "ツールのリンクだけを共有" : "Share tool without port data"} />

      <section className={`${shared.panel} ${styles.detector}`} aria-labelledby="usb-detect-title">
        <div className={styles.detectorHead}>
          <div>
            <p className={styles.detectorEyebrow}>{ja ? "ブラウザーで確認 · Web Serial" : "One-click browser check · Web Serial"}</p>
            <h2 id="usb-detect-title">{ja ? "接続中の ESP32 の USB チップを調べる" : "Detect your plugged-in ESP32 USB chip"}</h2>
            <p className={styles.detectorCopy}>
              {ja ? "接続した機器の USB 識別子（VID:PID）を読み取り、CH340、CH342、CP210x などを識別します。ポートを開いたり書き込んだりする操作はありません。" : <>Plug your ESP32 into USB and let the browser read its USB Vendor/Product ID (<code>VID:PID</code>) to
              identify Native USB, CH340, CH342, CH9102, CP210x, or FTDI—without opening or flashing the port.</>}
            </p>
          </div>
          <div className={styles.detectorActions}>
            {webSerialSupported === false ? (
              <p className={styles.detectorFallback} role="note">
                {ja ? "このブラウザーでは Web Serial を利用できません。上の OS 別コマンドで確認できます。" : <>Web Serial isn&apos;t available in this browser (it works in desktop Chrome, Edge, and Opera). Use the
                OS commands above to identify your port.</>}
              </p>
            ) : (
              <button
                type="button"
                className={styles.detectButton}
                onClick={() => void detectUsbChip()}
                disabled={webSerialSupported === null || detectState === "picking"}
                data-testid="web-serial-detect"
              >
                {detectState === "picking"
                  ? (ja ? "表示された一覧から ESP32 を選んでください…" : "Choose your ESP32 in the browser popup…")
                  : detectedChip
                    ? (ja ? "別の USB 機器を調べる" : "Detect another USB device")
                    : (ja ? "接続した ESP32 を調べる" : "Detect connected ESP32")}
              </button>
            )}
          </div>
        </div>

        {detectState === "cancelled" ? (
          <p className={styles.detectorNote} role="status" aria-live="polite">
            {ja ? "ポートは選択されませんでした。一覧に表示されない場合は、下のケーブルとドライバーの確認項目をご覧ください。" : <>No port selected. If your board didn&apos;t show up in the browser list at all, skip straight to the USB
            cable and driver checklist below.</>}
          </p>
        ) : null}

        {detectState === "error" && detectError ? (
          <p className={styles.detectorWarn} role="status" aria-live="polite">
            {detectError}
          </p>
        ) : null}

        {detectedChip ? (
          <div className={styles.detectedResult} role="status" aria-live="polite" data-testid="web-serial-result">
            <div className={styles.detectedTop}>
              <strong>{detectedChip.name}</strong>
              {detectedChip.vidHex && detectedChip.pidHex ? (
                <code className={styles.vidPid}>
                  {detectedChip.vidHex}:{detectedChip.pidHex}
                </code>
              ) : null}
            </div>
            <dl className={styles.detectedGrid}>
              <div>
                <dt>{ja ? "ポート名の例" : "Expected port"} ({OPERATING_SYSTEMS.find((item) => item.id === os)?.label})</dt>
                <dd>
                  <code>{ja ? portExample(detectedChip.portByOs[os]) : detectedChip.portByOs[os]}</code>
                </dd>
              </div>
              <div>
                <dt>{ja ? "ドライバーの確認" : "Driver advice"}</dt>
                <dd>
                  {ja ? chipAdvice[detectedChip.id][0] : detectedChip.driverAdvice}{" "}
                  {detectedChip.driverUrl && detectedChip.driverLabel ? (
                    <a href={detectedChip.driverUrl} target="_blank" rel="noopener noreferrer">
                      {ja ? "メーカーのドライバー資料" : detectedChip.driverLabel} ↗
                    </a>
                  ) : null}{" "}
                  {detectedChip.driverSourceUrl && detectedChip.driverSourceLabel ? (
                    <>
                      <a href={detectedChip.driverSourceUrl} target="_blank" rel="noopener noreferrer">
                        {ja ? "出典" : "Source"}: {detectedChip.driverSourceLabel} ↗
                      </a>{" "}
                    </>
                  ) : null}
                  <Link href={`${ja ? "/ja" : ""}/tools/esp32-usb-driver-finder`}>
                    {ja ? "OS 別のドライバーを確認" : "Check the driver for each OS"}
                  </Link>
                </dd>
              </div>
              <div>
                <dt>{ja ? "書き込み前の確認" : "Flashing tip"}</dt>
                <dd>{ja ? chipAdvice[detectedChip.id][1] : detectedChip.flashAdvice}</dd>
              </div>
            </dl>
          </div>
        ) : null}
      </section>

      <section className={styles.checklist} aria-labelledby="not-showing">
        <h2 id="not-showing">{ja ? "ポートが表示されないときの確認項目" : "Not showing up? Check these in order"}</h2>
        <ol>
          {checklist.map((item) => (
            <li key={item.id} data-check={item.id}>
              <h3>{ja ? checkCopy[item.id]?.[0] : item.title}</h3>
              <p>{ja ? checkCopy[item.id]?.[1] : item.body}</p>
              {item.command ? <CopyCommand locale={locale} command={item.command} label={item.title.toLowerCase()} /> : null}
              <a className={styles.source} href={item.source} target="_blank" rel="noopener noreferrer">
                {ja ? "資料" : "Source"}
                <span className="sr-only">: {ja ? checkCopy[item.id]?.[0] : item.title}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
