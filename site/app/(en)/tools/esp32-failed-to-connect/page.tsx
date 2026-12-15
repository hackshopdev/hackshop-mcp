import Link from "next/link";
import { pageMetadata } from "@/lib/page-metadata";
import { toolBySlug } from "@/lib/tools/catalog";
import { ERROR_GUIDES, ERROR_ORDER, FAILED_TO_CONNECT_SOURCES, FIXES } from "@/lib/tools/esptool-errors";
import { ESPTOOL_BOOT_MODE_URL, type SourceLink } from "@/lib/tools/sources";
import { ToolPage, type FaqItem } from "../_components/ToolPage";
import { ConnectFixer } from "./ConnectFixer";
import shared from "../tools.module.css";

export const dynamic = "force-static";

const TOOL = toolBySlug("esp32-failed-to-connect");
const META_TITLE = "ESP32 Failed to Connect: No Serial Data Received? Find the Fix";
const HEADING = "ESP32 “Failed to connect”: find the cause from your error";

export const metadata = pageMetadata(META_TITLE, TOOL.description, TOOL.path);

const FAQ: FaqItem[] = [
  {
    question: 'What does "Failed to connect to ESP32: No serial data received" mean?',
    answer:
      "esptool asked the chip to answer and got nothing back, not even one byte. Espressif says this usually points at hardware: the board isn't running, the RX/TX lines aren't connected, or the automatic reset into download mode failed. Start by holding BOOT, pressing RESET once and letting go of BOOT, then upload again.",
  },
  {
    question: 'Why does Arduino IDE say "Timed out waiting for packet header"?',
    answer:
      'It is the older wording for the same fault. esptool v2.8 prints "Timed out waiting for packet header" when the chip stops answering; from v3.2, esptool prints "No serial data received." instead. The fixes are the same. Updating the ESP32 board package in Arduino IDE brings a newer esptool with the clearer message.',
  },
  {
    question: "How do I put an ESP32 into download (boot) mode?",
    answer:
      "Hold the BOOT button, press and release RESET (labelled EN on many boards), then let go of BOOT. On the original ESP32, BOOT pulls GPIO0 low, and the chip checks GPIO0 at reset to decide whether to start the serial bootloader; other chips such as the ESP32-C3 and ESP32-C6 use a different pin. In download mode the ROM prints a boot line containing DOWNLOAD_BOOT at 115200 baud.",
  },
  {
    question: "Do I need to hold the BOOT button every time I upload?",
    answer:
      "Not on most development boards. esptool resets the board by itself through the USB chip's DTR and RTS lines, which are wired to GPIO0 and EN. If you have to hold BOOT every time, that automatic reset isn't working. Espressif notes that some third-party boards leave out the capacitor on EN, which makes automatic reset unreliable, especially on Windows.",
  },
  {
    question: 'What does "Wrong boot mode detected (0x13)" mean?',
    answer:
      "esptool could read the chip's boot log, so the serial link works, but the chip did not start in download mode. The number in brackets is the boot: value from that log, which is the state of the boot-mode pins in hexadecimal. In Espressif's own example log, boot:0x13 appears with SPI_FAST_FLASH_BOOT, the normal start from flash. Enter download mode by hand with BOOT and RESET.",
  },
  {
    question: 'Why do I get "Invalid head of packet"?',
    answer:
      "esptool received bytes, but not the start of a valid reply. Espressif lists three usual causes: a bad quality USB cable, a breadboard shorting the SPI flash pins, and the chip browning out during flashing. Swap the cable, take the board off the breadboard, check the 3.3 V supply, then retry at a low speed such as 9600 baud.",
  },
  {
    question: "Why does my ESP32-S3 or C3 USB port disappear after uploading?",
    answer:
      "On chips with a built-in USB Serial/JTAG port, the port is run by the chip itself. Espressif documents for the ESP32-S3 that it disappears from the computer if the program reconfigures the USB pins, switches the USB controller off, or goes into deep sleep. To get it back, hold BOOT (which pulls GPIO0 low on the ESP32-S3) and reset the chip so it starts in download mode, then upload a fixed program.",
  },
  {
    question: "What capacitor fixes the auto-reset problem?",
    answer:
      "Espressif says a capacitor between the EN pin and GND, in the 1 µF to 10 µF range, is needed for the automatic reset circuit to work reliably. For third-party boards that have the circuit but no capacitor on EN, it says adding 1 µF or more may make automatic reset more reliable.",
  },
  {
    question: 'Can a USB cable cause "Failed to connect"?',
    answer:
      'Yes. Espressif lists a bad quality USB cable first among the usual causes of "Invalid head of packet", and for timeouts while writing it suggests a shorter, properly shielded cable with no USB hub in between. If no port appears at all, that is a different problem: use the ESP32 port finder.',
  },
];

const SOURCES: SourceLink[] = FAILED_TO_CONNECT_SOURCES.map((source) => ({ label: source.label.en, url: source.url }));

export default function Esp32FailedToConnectPage() {
  return (
    <ToolPage
      path={TOOL.path}
      crumb="ESP32 Failed to connect fixer"
      eyebrow="Free tool · ESP32"
      title={HEADING}
      app={{ name: TOOL.name, description: TOOL.description }}
      intro={
        <p>
          Paste the error from Arduino IDE, PlatformIO or esptool, such as{" "}
          <code>Failed to connect to ESP32: No serial data received</code> or{" "}
          <code>Timed out waiting for packet header</code>. You get what that exact message means and the fixes to
          try, in order, each with its source in Espressif&apos;s documentation. In Chrome you can also let this page
          read the board&apos;s boot message to see whether it reaches download mode.
        </p>
      }
      toolLabel="ESP32 Failed to connect fixer"
      extraSections={
        <>
          <section className={shared.block} aria-labelledby="esptool-errors">
            <h2 id="esptool-errors">esptool upload errors and what each one means</h2>
            <table className={shared.dataTable}>
              <caption className="sr-only">esptool error messages, their meaning and the first fix to try</caption>
              <thead>
                <tr>
                  <th scope="col">Message</th>
                  <th scope="col">What it means</th>
                  <th scope="col">Try first</th>
                </tr>
              </thead>
              <tbody>
                {ERROR_ORDER.map((id) => {
                  const guide = ERROR_GUIDES[id];
                  return (
                    <tr key={id}>
                      <td>
                        <code>{guide.message}</code>
                      </td>
                      <td>{guide.title.en}</td>
                      <td>{FIXES[guide.fixes[0]!].title.en}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className={shared.prose}>
              <p>
                <code>Timed out waiting for packet header</code> is not in the table because it is the same fault as{" "}
                <code>No serial data received.</code> under an older name: esptool v2.8 prints the first, and from
                v3.2 esptool prints the second.
              </p>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="download-mode">
            <h2 id="download-mode">How to put an ESP32 into download mode by hand</h2>
            <div className={shared.prose}>
              <ol>
                <li>
                  Hold the <strong>BOOT</strong> button. On the original ESP32 it pulls GPIO0 low.
                </li>
                <li>
                  Press and release <strong>RESET</strong> (labelled <strong>EN</strong> on many boards).
                </li>
                <li>
                  Let go of <strong>BOOT</strong> and start the upload.
                </li>
              </ol>
              <p>
                If the upload still fails, keep BOOT held down while the upload starts. On the original ESP32, GPIO2
                must also be unconnected or low for the chip to enter the serial bootloader, so remove anything wired
                to it while you flash. Other chips, such as the ESP32-C3 and ESP32-C6, use different strapping pins:{" "}
                <a href={ESPTOOL_BOOT_MODE_URL} target="_blank" rel="noopener noreferrer">
                  Espressif&apos;s boot mode page
                </a>{" "}
                lists them for each chip.
              </p>
              <h3>What the boot line tells you</h3>
              <p>
                After every reset the ESP32 ROM prints a line at 115200 baud. Espressif&apos;s example of a board in
                download mode is{" "}
                <code>rst:0x1 (POWERON_RESET),boot:0x3 (DOWNLOAD_BOOT(UART0/UART1/SDIO_REI_REO_V2))</code>.{" "}
                <code>DOWNLOAD_BOOT</code> means the chip is waiting for esptool. <code>SPI_FAST_FLASH_BOOT</code>{" "}
                means it started your program from flash instead. The reader above looks for exactly these words.
              </p>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="no-port">
            <h2 id="no-port">No port to upload to?</h2>
            <div className={shared.prose}>
              <p>
                These fixes assume the board has a serial port. If none appears when you plug it in, use the{" "}
                <Link href="/tools/esp32-port-finder">ESP32 port finder</Link> to check the cable and find the port.
                If Windows lists the board under Other devices, the{" "}
                <Link href="/tools/esp32-usb-driver-finder">ESP32 USB driver finder</Link> names the chip and the
                driver it needs.
              </p>
            </div>
          </section>
        </>
      }
      howItWorks={
        <>
          <p>
            The log box looks for the error messages esptool prints. The messages come from esptool&apos;s own source
            code, and the cause and fixes for each come from Espressif&apos;s esptool troubleshooting and boot mode
            pages. When a log holds more than one message, the most specific one wins: a serial port error or a
            &ldquo;Wrong boot mode&rdquo; line says more than the general &ldquo;Failed to connect&rdquo;.
          </p>
          <p>
            The boot message reader uses the Web Serial API in desktop Chrome 89 or later. It opens the port you
            pick at 115200 baud, reads for up to 10 seconds and closes the port. It never sends a byte to the board
            and cannot flash anything. You reset the board with its own button.
          </p>
          <p>
            Opening a serial port is not invisible to a board, though. Opening a port switches the DTR and RTS lines
            on, as any serial monitor does. On boards with Espressif&apos;s auto-reset circuit this normally does not
            reset the chip:{" "}
            <a href={ESPTOOL_BOOT_MODE_URL} target="_blank" rel="noopener noreferrer">
              Espressif&apos;s boot mode page
            </a>{" "}
            says the circuit does not reset the chip when both lines are asserted together. On boards where the lines
            are wired straight to EN and GPIO0, it can hold the chip in reset for as long as the page is listening,
            so nothing is printed. After opening the port, the page never changes the two lines.
          </p>
          <p>
            If the port is the chip&apos;s own USB (USB vendor ID <code>303a</code>), pressing RESET disconnects that
            port, so the read ends at that moment. The page tells you this before it starts and treats the dropped
            port as expected.
          </p>
          <p>
            There are things it can&apos;t tell you. It can&apos;t see a wiring fault directly, and a board that
            prints nothing may be healthy: on the original ESP32, GPIO15 driven low silences the ROM&apos;s boot
            messages.
          </p>
        </>
      }
      faq={FAQ}
      related={[
        {
          href: "/tools/esp32-port-finder",
          label: "ESP32 port finder",
          blurb: "No port showing up? Compare port lists and check the cable first.",
        },
        {
          href: "/tools/esp32-usb-driver-finder",
          label: "ESP32 USB driver finder",
          blurb: "Read the board's USB ID and get the chip maker's driver.",
        },
        {
          href: "/resources/safe-firmware-flashing-a-preflight-and-recovery-checklist",
          label: "Safe flashing checklist",
          blurb: "Back up first and know how to recover before writing firmware.",
        },
      ]}
      cta={{
        title: "Upload working? Check what your board can run.",
        body: "Look your board up in the Muse Gadgets SDK for its exact flash command and caveats, or browse every supported board.",
        primary: { href: "/tools/does-my-board-run-muse", label: "Does my board run Muse?" },
        secondary: { href: "/muse", label: "Browse Muse boards" },
      }}
      sources={SOURCES}
    >
      <ConnectFixer />
    </ToolPage>
  );
}
