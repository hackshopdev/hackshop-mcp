"use client";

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

function ComparePorts() {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const found = newSerialPorts(before, after);

  return (
    <details className={styles.compare}>
      <summary>Which port is my ESP32? Compare two listings</summary>
      <p>Run the port-list command above with the board unplugged, then run it again after connecting the board. Paste each result below. The comparison runs in your browser.</p>
      <div className={styles.listings}>
        <label>Before connecting
          <textarea className="ph-no-capture ph-mask" maxLength={16000} value={before} onChange={(e) => setBefore(e.target.value)} spellCheck={false} />
        </label>
        <label>After connecting
          <textarea className="ph-no-capture ph-mask" maxLength={16000} value={after} onChange={(e) => setAfter(e.target.value)} spellCheck={false} />
        </label>
      </div>
      <div aria-live="polite" className="ph-no-capture ph-mask">
        {after.trim() && (found.length > 0
          ? <p>Newly listed ports: <strong>{found.join(", ")}</strong>. Check the board guide if more than one appeared.</p>
          : <p>No new serial port found. Check the USB socket and data cable, then repeat the comparison.</p>)}
      </div>
    </details>
  );
}

export function PortFinder() {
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
        "The browser blocked serial access or no device responded. Check your USB data cable and try the OS commands below.",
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
      <section className={`${shared.panel} ${styles.detector}`} aria-labelledby="usb-detect-title">
        <div className={styles.detectorHead}>
          <div>
            <p className={styles.detectorEyebrow}>One-click browser check · Web Serial</p>
            <h2 id="usb-detect-title">Detect your plugged-in ESP32 USB chip</h2>
            <p className={styles.detectorCopy}>
              Plug your ESP32 into USB and let the browser read its USB Vendor/Product ID (<code>VID:PID</code>) to
              identify Native USB, CH340, CH342, CH9102, CP210x, or FTDI—without opening or flashing the port.
            </p>
          </div>
          <div className={styles.detectorActions}>
            {webSerialSupported === false ? (
              <p className={styles.detectorFallback} role="note">
                Web Serial isn&apos;t available in this browser (it works in desktop Chrome, Edge, and Opera). Use the
                OS commands and troubleshooting steps below instead.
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
                  ? "Choose your ESP32 in the browser popup…"
                  : detectedChip
                    ? "Detect another USB device"
                    : "Detect connected ESP32"}
              </button>
            )}
          </div>
        </div>

        {detectState === "cancelled" ? (
          <p className={styles.detectorNote} role="status" aria-live="polite">
            No port selected. If your board didn&apos;t show up in the browser list at all, skip straight to the USB
            cable and driver checklist below.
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
                <dt>Expected port ({OPERATING_SYSTEMS.find((item) => item.id === os)?.label})</dt>
                <dd>
                  <code>{detectedChip.portByOs[os]}</code>
                </dd>
              </div>
              <div>
                <dt>Driver advice</dt>
                <dd>
                  {detectedChip.driverAdvice}{" "}
                  {detectedChip.driverUrl && detectedChip.driverLabel ? (
                    <a href={detectedChip.driverUrl} target="_blank" rel="noopener noreferrer">
                      {detectedChip.driverLabel} ↗
                    </a>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt>Flashing tip</dt>
                <dd>{detectedChip.flashAdvice}</dd>
              </div>
            </dl>
          </div>
        ) : null}
      </section>

      <div className={`${shared.panel} ${styles.controls}`}>
        <fieldset className={shared.segmented}>
          <legend>Your computer</legend>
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
            Your board
          </label>
          <select
            id="port-board"
            className={shared.select}
            value={boardId}
            onChange={(event) => update(os, event.target.value)}
          >
            <option value="">Not sure, or not listed</option>
            <optgroup label="Native USB (ESP32-S3, C5, C6)">
              {NATIVE.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="USB bridge chip (CH340, CH342, CH9102)">
              {BRIDGE.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.name}
                </option>
              ))}
            </optgroup>
          </select>
          <p className={shared.hint}>
            {FAMILY_LABEL[family]}
            {!boardId && detectedChip && detectedChip.family !== "unknown" ? " (auto-filled from Web Serial)" : ""}
          </p>
        </div>
      </div>

      <div className={styles.answer} aria-live="polite">
        <section className={styles.card} aria-labelledby="port-run">
          <h2 id="port-run">1. Run this</h2>
          {guide.commands.map((command) => (
            <div key={command.command} className={styles.command}>
              <p className={styles.commandLabel}>{command.label}</p>
              <CopyCommand command={command.command} label={command.label.toLowerCase()} />
            </div>
          ))}
          {os === "windows" ? (
            <p className={shared.hint}>Or open Device Manager and expand Ports (COM &amp; LPT).</p>
          ) : null}
        </section>

        <ComparePorts key={os} />

        <section className={styles.card} aria-labelledby="port-look">
          <h2 id="port-look">2. Look for</h2>
          <ul className={styles.names}>
            {guide.looksLike.map((name) => (
              <li key={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
          <p className={styles.summary} data-testid="port-summary">
            {guide.summary}
          </p>
        </section>

        {flash ? (
          <section className={styles.card} aria-labelledby="port-flash">
            <h2 id="port-flash">3. Flash with that port</h2>
            <CopyCommand command={flash} label="flash command" />
            <p className={shared.hint}>
              Swap PORT for the name you found. Run it in the SDK&apos;s esp32 folder.{" "}
              {entry ? (
                <Link href={`/tools/does-my-board-run-muse?board=${entry.id}#check`}>More about this board</Link>
              ) : null}
            </p>
          </section>
        ) : null}
      </div>

      <section className={styles.checklist} aria-labelledby="not-showing">
        <h2 id="not-showing">Not showing up? Check these in order</h2>
        <ol>
          {checklist.map((item) => (
            <li key={item.id} data-check={item.id}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              {item.command ? <CopyCommand command={item.command} label={item.title.toLowerCase()} /> : null}
              <a className={styles.source} href={item.source} target="_blank" rel="noopener noreferrer">
                Source
                <span className="sr-only">: {item.title}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
