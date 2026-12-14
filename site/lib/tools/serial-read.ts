// Read-only serial listener for the "Failed to connect" fixer: open a port,
// collect what the board prints for a few seconds, close the port.
//
// It never writes and never changes the control lines after opening: the port
// type below has no `writable` and no `setSignals`, so this module cannot send
// a byte or toggle DTR and RTS the way esptool does to reset a board.
//
// Opening the port is not neutral, though. Opening a serial port switches DTR
// and RTS on, as any serial monitor does. Espressif's boot mode page says the
// auto-reset circuit on its boards does not reset the chip when both lines are
// asserted together, and that where RTS is wired straight to EN the chip is
// held in reset while the port is open:
// https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/boot-mode-selection.html

/** The part of a Web Serial `SerialPort` this reader is allowed to use. */
export interface ReadOnlySerialPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readonly readable: ReadableStream<Uint8Array> | null;
}

/** What Web Serial's `getInfo()` reports for a USB device. */
export interface SerialPortUsbInfo {
  usbVendorId?: number;
  usbProductId?: number;
}

/** Espressif's USB vendor id: the port is the chip's own USB, not a separate USB-to-serial chip. */
const ESPRESSIF_USB_VENDOR_ID = 0x303a;

/** True when `getInfo()` shows the port is an Espressif chip's built-in USB. */
export function isEspressifUsbPort(info: SerialPortUsbInfo | null | undefined): boolean {
  return info?.usbVendorId === ESPRESSIF_USB_VENDOR_ID;
}

export interface SerialReadOptions {
  /** How long to listen. Time is the only thing that ends a read early, apart from `signal`. */
  durationMs?: number;
  /** Keep at most this many characters, from the end of what arrived. */
  keepChars?: number;
  /** Lets the page stop early. */
  signal?: AbortSignal;
  /** Called with the kept text each time more arrives. */
  onText?: (text: string) => void;
}

export interface SerialReadResult {
  /** The end of what arrived, at most `keepChars` long. */
  text: string;
  /** Every byte that arrived, including any dropped from the start of `text`. */
  bytes: number;
  /** True when older text was dropped to stay within `keepChars`. */
  truncated: boolean;
  /** Read errors the stream recovered from (parity, framing, break, buffer overrun). */
  readErrors: number;
  /** True when the port went away while reading (unplugged, or the USB device reset). */
  disconnected: boolean;
}

/** Espressif's default console speed for the ESP32, and the speed its ROM prints the boot message at. */
export const BOOT_CONSOLE_BAUD = 115200;

/**
 * Default tail kept in memory. At 115200 baud a board can send 11,520 bytes a
 * second, so this holds everything from the default 10 second read and a reset
 * pressed at any point in it stays in the text.
 */
export const SERIAL_TEXT_TAIL = 131_072;

/** Stop re-reading a port that fails this many times in a row without delivering a byte. */
const MAX_READ_ERRORS_IN_A_ROW = 20;

/**
 * Open the port at 115200 baud, read text until the time is up, then close it.
 * A failure to open is thrown; anything after that is reported in the result
 * and the port is still closed.
 *
 * A read error does not end the read. The Web Serial spec errors the stream on
 * a parity, framing, break or buffer overrun error and then makes a new
 * `readable` available, so the reader carries on with that one. Only a
 * `readable` of null, which is what a lost device leaves, counts as a
 * disconnect.
 */
export async function readSerialText(
  port: ReadOnlySerialPort,
  { durationMs = 10_000, keepChars = SERIAL_TEXT_TAIL, signal, onText }: SerialReadOptions = {},
): Promise<SerialReadResult> {
  await port.open({ baudRate: BOOT_CONSOLE_BAUD });

  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  let truncated = false;
  let readErrors = 0;
  let disconnected = false;
  let stopped = false;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let cancelling: Promise<void> | null = null;
  const stop = () => {
    stopped = true;
    if (reader) cancelling = reader.cancel().catch(() => {});
  };
  const timer = setTimeout(stop, durationMs);
  signal?.addEventListener("abort", stop, { once: true });
  if (signal?.aborted) stop();

  const append = (chunk: string) => {
    if (chunk === "") return;
    text += chunk;
    if (text.length > keepChars) {
      text = text.slice(-keepChars);
      truncated = true;
    }
    onText?.(text);
  };

  try {
    let errorsInARow = 0;
    let failedStream: ReadableStream<Uint8Array> | null = null;
    while (!stopped) {
      const readable = port.readable;
      if (!readable) {
        disconnected = true;
        break;
      }
      // The same errored stream handed back means there is nothing to recover to.
      if (readable === failedStream) {
        disconnected = true;
        break;
      }
      reader = readable.getReader();
      let ended = false;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) {
            ended = true;
            break;
          }
          if (value && value.byteLength > 0) {
            errorsInARow = 0;
            bytes += value.byteLength;
            append(decoder.decode(value, { stream: true }));
          }
        }
      } catch {
        readErrors += 1;
        errorsInARow += 1;
        failedStream = readable;
      } finally {
        try {
          reader.releaseLock();
        } catch {
          // Already released.
        }
        reader = null;
      }
      // The stream ended: either this reader was cancelled or the port closed it.
      if (ended) break;
      if (errorsInARow >= MAX_READ_ERRORS_IN_A_ROW) break;
    }
    append(decoder.decode());
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
    // Let a cancel that is under way finish before the port is closed.
    await cancelling;
    try {
      await port.close();
    } catch {
      // The port is already gone.
    }
  }

  return { text, bytes, truncated, readErrors, disconnected };
}
