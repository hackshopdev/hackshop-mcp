import Link from "next/link";
import { pageMetadata } from "@/lib/page-metadata";
import { toolBySlug } from "@/lib/tools/catalog";
import {
  ESPRESSIF_USB_SERIAL_JTAG_DRIVER_URL,
  FTDI_VCP_DRIVER_URL,
  SILABS_CP210X_DRIVER_URL,
  WCH_CH340_WINDOWS_DRIVER_URL,
  WCH_DOWNLOADS_URL,
  WCH_MACOS_DRIVER_REPO_URL,
  type SourceLink,
} from "@/lib/tools/sources";
import { DRIVER_FINDER_SOURCES, DRIVER_REFERENCE_ROWS, NEED_LABEL, usbDriverAnswer } from "@/lib/tools/usb-drivers";
import { ToolPage, type FaqItem } from "../_components/ToolPage";
import { DriverFinder } from "./DriverFinder";
import styles from "../esp32-port-finder/ports.module.css";
import shared from "../tools.module.css";

export const dynamic = "force-static";

const TOOL = toolBySlug("esp32-usb-driver-finder");
const META_TITLE = "CH340 or CP2102 Driver? Detect Your USB Chip in the Browser | ESP32";
const HEADING = "CH340 or CP2102? Find the USB driver your ESP32 needs";

export const metadata = pageMetadata(META_TITLE, TOOL.description, TOOL.path);

const FAQ: FaqItem[] = [
  {
    question: "Do I need a CH340 driver for my ESP32?",
    answer:
      "Only if the board has a CH340 chip, which reports the USB ID 1a86:7523. On Linux there is nothing to install: the kernel's ch341 driver lists that ID, and WCH says it has been in the mainline kernel since version 2.6.24. On Windows or macOS, install WCH's driver if no port appears when you plug the board in. Boards that use the ESP32's own USB port (303a:1001) have no CH340 at all.",
  },
  {
    question: "What is the official CH340 driver download site?",
    answer:
      "WCH (Nanjing Qinheng Microelectronics) makes the CH340, so the official source is WCH's own site, wch-ic.com in English and wch.cn in Chinese. WCH also publishes its macOS and Linux drivers in the WCHSoftGroup account on GitHub. This page links to those and to nothing else.",
  },
  {
    question: "CP2102 vs CP210x: which driver do I install?",
    answer:
      "The same one. CP210x is Silicon Labs' name for the whole chip family, and the CP2102, CP2102N and CP2104 are members of it. All of them use the Silicon Labs CP210x VCP (Virtual COM Port) driver. On Linux the kernel's cp210x driver covers the family and lists 10c4:ea60 as the factory default ID.",
  },
  {
    question: "How do I install the CP2102 driver on Windows 11?",
    answer:
      "Plug the board in first. Espressif says the driver is normally bundled with the operating system and installs when the board is connected. Then open Device Manager: if the board is under Ports (COM & LPT), you are done. If it sits under Other devices, download the CP210x VCP driver from Silicon Labs, install it, and unplug and replug the board.",
  },
  {
    question: "Does the CH340 need a driver on Mac?",
    answer:
      "Plug the board in and list /dev/cu.* in Terminal. If no new port appears, install WCH's macOS driver, which WCH lists for OS X 10.9 through 10.15 and for macOS 11 and later. With that driver the port is named wchusbserial followed by a number. We found no statement from WCH or Apple that macOS includes a CH340 driver, so this page doesn't claim it does.",
  },
  {
    question: "What is the CH9102 and which driver does it use?",
    answer:
      "The CH9102 is a WCH USB-to-serial chip that reports the USB ID 1a86:55d4. WCH groups it with the CH342 and CH343 and says these chips follow the USB CDC standard, so Linux runs it with the standard cdc-acm driver as /dev/ttyACM*. WCH's macOS driver lists the CH9102. For Windows, look for the chip on WCH's own download page.",
  },
  {
    question: "My ESP32-S3 or C3 has no CH340 or CP2102 chip. Does it need a driver?",
    answer:
      "Usually not. Those chips have a USB-Serial/JTAG port built in, with the USB ID 303a:1001. Espressif says Linux and macOS need no manual driver install, and Windows 10 and later install the driver automatically when the computer is online. Only Windows 7 and 8 need a manual install.",
  },
  {
    question: 'Device Manager shows "USB2.0-Serial" or "CP2102 USB to UART Bridge Controller" under Other devices. What now?',
    answer:
      "Windows can see the board but has no driver for it, so the cable is fine. Right-click the entry, choose Properties, open the Details tab, pick Hardware Ids and paste the first line into this page. It names the chip and links the vendor's driver. Install it, then unplug and replug the board.",
  },
  {
    question: "Why doesn't my board appear in the browser list?",
    answer:
      "The browser's list offers serial ports. A board is missing from it when the computer hasn't created a serial port for it, or doesn't see the board at all. Check the operating system's own list: Device Manager on Windows, lsusb on Linux, System Information on macOS. If the board is there, paste its ID into this page. If it isn't, check the cable and the socket.",
  },
  {
    question: "Is it safe to download CH340 drivers from third-party sites?",
    answer:
      "Get drivers from the company that makes the chip: WCH for the CH340, CH343 and CH9102, Silicon Labs for the CP210x, FTDI for FTDI chips. Espressif's own guide links to Silicon Labs and FTDI directly. This page links only to those makers' own pages and to their accounts on GitHub.",
  },
];

const SOURCES: SourceLink[] = DRIVER_FINDER_SOURCES.map((source) => ({ label: source.label.en, url: source.url }));

const REFERENCE = DRIVER_REFERENCE_ROWS.map((row) => {
  const [vid, pid] = row.vidPid.split(":").map((part) => parseInt(part, 16));
  return { ...row, byOs: usbDriverAnswer(vid, pid).byOs };
});

export default function Esp32UsbDriverFinderPage() {
  return (
    <ToolPage
      path={TOOL.path}
      crumb="ESP32 USB driver finder"
      eyebrow="Free tool · ESP32"
      title={HEADING}
      app={{ name: TOOL.name, description: TOOL.description }}
      intro={
        <p>
          Plug in your ESP32 and let the browser read its USB ID, or paste the ID from Device Manager,{" "}
          <code>lsusb</code> or System Information. You get the chip&apos;s name (CH340, CP2102, CH9102, FTDI or the
          ESP32&apos;s own USB port), whether your computer needs a driver for it, and a link to the chip maker&apos;s
          download page.
        </p>
      }
      toolLabel="ESP32 USB driver finder"
      extraSections={
        <>
          <section className={shared.block} aria-labelledby="driver-by-usb-id">
            <h2 id="driver-by-usb-id">USB IDs and the driver each chip needs</h2>
            <div className={shared.prose}>
              <p>
                Every USB device reports a vendor ID and a product ID, each a four-digit hexadecimal number. Those two
                numbers identify the chip that sits between the USB socket and the ESP32, and the chip decides the
                driver. Chip names below follow the ID tables in the chip makers&apos; own drivers.
              </p>
            </div>
            <table className={shared.dataTable}>
              <caption className="sr-only">USB ID, chip and whether a driver is needed on Windows, macOS and Linux</caption>
              <thead>
                <tr>
                  <th scope="col">USB ID</th>
                  <th scope="col">Chip</th>
                  <th scope="col">Windows</th>
                  <th scope="col">macOS</th>
                  <th scope="col">Linux</th>
                </tr>
              </thead>
              <tbody>
                {REFERENCE.map((row) => (
                  <tr key={row.vidPid}>
                    <td>
                      <code>{row.vidPid}</code>
                    </td>
                    <td>{row.chip}</td>
                    <td>{NEED_LABEL[row.byOs.windows.need].en}</td>
                    <td>{NEED_LABEL[row.byOs.mac.need].en}</td>
                    <td>{NEED_LABEL[row.byOs.linux.need].en}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className={shared.prose}>
              <p>
                &ldquo;Install only if no port appears&rdquo; means: plug the board in first, and install the
                maker&apos;s driver only when no COM or <code>/dev/cu.*</code> port shows up. &ldquo;Check your
                board&apos;s guide&rdquo; means we found no statement from the chip maker to rely on.
              </p>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="official-driver-downloads">
            <h2 id="official-driver-downloads">Official driver downloads, from the chip makers only</h2>
            <div className={styles.driverGrid}>
              <article className={styles.driverCard}>
                <h3>Silicon Labs CP210x (CP2102, CP2102N, CP2104)</h3>
                <p>
                  USB vendor ID <code>10c4</code>. One driver covers the family: the CP210x VCP driver. Espressif&apos;s
                  serial connection guide sends you to Silicon Labs for it too.
                </p>
                <div className={styles.driverLinks}>
                  <a href={SILABS_CP210X_DRIVER_URL} target="_blank" rel="noopener noreferrer">
                    Silicon Labs CP210x VCP drivers ↗
                  </a>
                </div>
              </article>
              <article className={styles.driverCard}>
                <h3>WCH CH340, CH340K and CH341</h3>
                <p>
                  USB IDs <code>1a86:7523</code>, <code>1a86:7522</code> and <code>1a86:5523</code>. Linux has the
                  driver in the kernel. For Windows and macOS, WCH publishes its own.
                </p>
                <div className={styles.driverLinks}>
                  <a href={WCH_CH340_WINDOWS_DRIVER_URL} target="_blank" rel="noopener noreferrer">
                    WCH Windows driver (CH341SER) ↗
                  </a>
                  <a href={WCH_MACOS_DRIVER_REPO_URL} target="_blank" rel="noopener noreferrer">
                    WCH macOS driver ↗
                  </a>
                </div>
              </article>
              <article className={styles.driverCard}>
                <h3>WCH CH342, CH343 and CH9102</h3>
                <p>
                  USB IDs <code>1a86:55d2</code>, <code>1a86:55d3</code> and <code>1a86:55d4</code>. WCH says these
                  chips follow the USB CDC standard, so Linux uses its standard <code>cdc-acm</code> driver. WCH&apos;s
                  macOS driver is the same package as for the CH340.
                </p>
                <div className={styles.driverLinks}>
                  <a href={WCH_DOWNLOADS_URL} target="_blank" rel="noopener noreferrer">
                    WCH download page ↗
                  </a>
                  <a href={WCH_MACOS_DRIVER_REPO_URL} target="_blank" rel="noopener noreferrer">
                    WCH macOS driver ↗
                  </a>
                </div>
              </article>
              <article className={styles.driverCard}>
                <h3>FTDI (FT232, FT2232, FT-X)</h3>
                <p>
                  USB vendor ID <code>0403</code>. FTDI&apos;s serial port driver is the Virtual COM Port (VCP)
                  driver. Linux has the <code>ftdi_sio</code> driver in the kernel.
                </p>
                <div className={styles.driverLinks}>
                  <a href={FTDI_VCP_DRIVER_URL} target="_blank" rel="noopener noreferrer">
                    FTDI VCP drivers ↗
                  </a>
                </div>
              </article>
              <article className={styles.driverCard}>
                <h3>ESP32&apos;s own USB port: no driver to download</h3>
                <p>
                  ESP32-S3, C3, C5, C6, C61, H2 and P4 chips have a USB-Serial/JTAG port built in (
                  <code>303a:1001</code>). Espressif says macOS and Linux need no manual install and Windows 10 and
                  later fetch the driver themselves. A CH340 or CP210x driver does nothing for these boards.
                </p>
                <div className={styles.driverLinks}>
                  <a href={ESPRESSIF_USB_SERIAL_JTAG_DRIVER_URL} target="_blank" rel="noopener noreferrer">
                    Espressif USB-Serial-JTAG driver notes ↗
                  </a>
                </div>
              </article>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="after-the-driver">
            <h2 id="after-the-driver">After the driver: port and upload</h2>
            <div className={shared.prose}>
              <p>
                This page answers one question: which driver. Once a port appears, the{" "}
                <Link href="/tools/esp32-port-finder">ESP32 port finder</Link> shows which COM or{" "}
                <code>/dev/cu.*</code> port is your board and what to do when none shows up. If the port is there but
                the upload stops with <code>Failed to connect</code>, paste the error into the{" "}
                <Link href="/tools/esp32-failed-to-connect">ESP32 &ldquo;Failed to connect&rdquo; fixer</Link>.
              </p>
            </div>
          </section>
        </>
      }
      howItWorks={
        <>
          <p>
            The detect button uses the Web Serial API, which Chrome has had on desktop (ChromeOS, Linux, macOS and
            Windows) since version 89. When you press it, the browser shows its own list of serial ports. After you
            pick one, this page calls <code>port.getInfo()</code>, which returns two numbers: the USB vendor ID and
            the USB product ID. The page never opens the port, so it cannot reset the board or write to it.
          </p>
          <p>
            The paste box reads the same two numbers out of text. On Windows a hardware ID has the form{" "}
            <code>USB\VID_xxxx&amp;PID_xxxx</code>; <code>lsusb</code> prints <code>ID xxxx:xxxx</code>; macOS System
            Information prints <code>Vendor ID</code> and <code>Product ID</code> lines. It also reads the Linux
            kernel log (<code>idVendor=1a86, idProduct=7523</code>), udev&apos;s <code>ID_VENDOR_ID</code> and{" "}
            <code>ID_MODEL_ID</code>, and the <code>VID</code> and <code>PID</code> lines from Arduino IDE&apos;s Get
            Board Info.
          </p>
          <p>
            The lookup then matches the ID against tables taken from the chip makers&apos; own driver source and
            from Espressif&apos;s documentation, and shows what each maker says about your operating system. Nothing
            you paste leaves the page.
          </p>
        </>
      }
      faq={FAQ}
      related={[
        {
          href: "/tools/esp32-port-finder",
          label: "ESP32 port finder",
          blurb: "Compare port lists before and after plugging in to see which port is your board.",
        },
        {
          href: "/tools/esp32-failed-to-connect",
          label: 'ESP32 "Failed to connect" fixer',
          blurb: "Paste the esptool or Arduino IDE upload error and get the fixes in order.",
        },
        {
          href: "/tools/does-my-board-run-muse",
          label: "Does my board run Muse?",
          blurb: "Check your board against the Muse Gadgets SDK and get its build command.",
        },
      ]}
      cta={{
        title: "Driver sorted? Find the port next.",
        body: "List your ports before and after plugging the board in, and the port finder points at the one to select in Arduino IDE.",
        primary: { href: "/tools/esp32-port-finder", label: "Find my ESP32 port" },
        secondary: { href: "/tools/esp32-failed-to-connect", label: "Fix a failed upload" },
      }}
      sources={SOURCES}
    >
      <DriverFinder />
    </ToolPage>
  );
}
