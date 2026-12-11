import { NextStepBar } from "@/components/NextStepBar";
import { pageMetadata } from "@/lib/page-metadata";
import { toolBySlug } from "@/lib/tools/catalog";
import {
  ARDUINO_NOT_DETECTED_URL,
  ESPRESSIF_SERIAL_GUIDE_URL,
  ESPTOOL_TROUBLESHOOTING_URL,
  FTDI_VCP_DRIVER_URL,
  SDK_DEVICES_README_URL,
  SDK_ESP32_AGENTS_URL,
  SDK_ESP32_README_URL,
  SILABS_CP210X_DRIVER_URL,
  WCH_CH340_MAC_DRIVER_URL,
  WCH_CH340_WINDOWS_DRIVER_URL,
  type SourceLink,
} from "@/lib/tools/sources";
import { ToolPage, type FaqItem } from "../_components/ToolPage";
import { HardwareKitStrip, type HardwareKitItem } from "../_components/HardwareKitStrip";
import { PortFinder } from "./PortFinder";

const PORT_FIX_KIT: HardwareKitItem[] = [
  {
    name: "USB-C Data Sync Cable",
    estPrice: "~$8",
    why: "Fixes charge-only cables — the #1 cause of an ESP32 lighting up with no COM or /dev/cu port.",
    amazonQuery: "USB-C data sync cable braided 3ft",
    ebayQuery: "USB C data cable sync",
  },
  {
    name: "CP2102 USB-to-TTL Adapter",
    estPrice: "~$9",
    why: "Reliable Silicon Labs UART bridge for classic ESP32 boards and serial recovery without CH340 driver hassles.",
    amazonQuery: "CP2102 USB to TTL UART serial adapter 3.3V",
    ebayQuery: "CP2102 USB TTL UART 3.3V",
  },
  {
    name: "ESP32-S3 Native USB Dev Board",
    estPrice: "~$12",
    why: "Built-in native USB (303a:1001) with zero external bridge drivers required on macOS, Linux, or Windows.",
    amazonQuery: "ESP32-S3 DevKitC-1 N16R8",
    ebayQuery: "ESP32-S3 DevKitC N16R8",
    buildHref: "/muse",
    buildLabel: "Muse boards",
  },
  {
    name: "Seeed SenseCAP Watcher",
    estPrice: "~$69",
    why: "All-in-one ESP32-S3 board with screen, mic, speaker, and camera — ready for full-UI Muse gadget builds.",
    amazonQuery: "Seeed Studio SenseCAP Watcher",
    ebayQuery: "SenseCAP Watcher Seeed",
    buildHref: "/build/seeed-sensecap-watcher",
    buildLabel: "Full build plan",
  },
];
import styles from "./ports.module.css";
import shared from "../tools.module.css";

export const dynamic = "force-static";

const TOOL = toolBySlug("esp32-port-finder");
const META_TITLE = "Find Your ESP32 COM Port in Arduino IDE | ESP32 Port Finder";
const HEADING = "Which port is my ESP32 on?";

export const metadata = pageMetadata(META_TITLE, TOOL.description, TOOL.path);

const PORT_TABLE: Array<{ chip: string; vidPid: string; mac: string; linux: string; windows: string }> = [
  {
    chip: "Native USB (ESP32-S3, C5 and C6 boards, StickS3, Waveshare, AIPI Lite, Voice PE)",
    vidPid: "303a:1001",
    mac: "/dev/cu.usbmodem*",
    linux: "/dev/ttyACM*",
    windows: "COM port (USB Serial Device)",
  },
  {
    chip: "CH340 bridge (ideaspark, SenseCAP Indicator, reTerminal E1001 and E1002)",
    vidPid: "1a86:7523",
    mac: "/dev/cu.usbserial-* or /dev/cu.wchusbserial*",
    linux: "/dev/ttyUSB*",
    windows: "COM port (USB-SERIAL CH340)",
  },
  {
    chip: "CH342 bridge (SenseCAP Watcher)",
    vidPid: "1a86:55d3",
    mac: "Two /dev/cu.usbmodem* ports. Use the one ending in 3",
    linux: "Two ports. Use the second one",
    windows: "Two COM ports",
  },
  {
    chip: "CH9102 bridge (M5Stack StickC Plus2)",
    vidPid: "1a86:55d4",
    mac: "/dev/cu.usbserial-*",
    linux: "/dev/ttyACM*",
    windows: "COM port (CH9102)",
  },
  {
    chip: "CP210x bridge (CP2102 / CP2104 dev boards)",
    vidPid: "10c4:ea60",
    mac: "/dev/cu.SLAB_USBtoUART or /dev/cu.usbserial-*",
    linux: "/dev/ttyUSB*",
    windows: "COM port (Silicon Labs CP210x)",
  },
  {
    chip: "FTDI bridge (FT232R / FT2232 adapters)",
    vidPid: "0403:6001",
    mac: "/dev/cu.usbserial-*",
    linux: "/dev/ttyUSB*",
    windows: "COM port (USB Serial Port)",
  },
];

const FAQ: FaqItem[] = [
  {
    question: "Why is my ESP32 not showing up in Arduino IDE or Device Manager?",
    answer:
      "Start with the cable: a charge-only USB cable powers the LEDs but carries no data, so no COM or /dev/cu.* port appears. With a data cable, Windows still hides the COM port under Other devices if the CP210x, CH340, or CH9102 driver isn't installed yet.",
  },
  {
    question: "Why is Tools > Port grayed out in Arduino IDE for ESP32?",
    answer:
      "Arduino IDE 2 can hide Tools > Port when it detects no ports. Swap to a known USB data cable, install the board's bridge driver (CP210x or CH340/CH9102), close other serial monitors, and restart Arduino IDE after replugging.",
  },
  {
    question: "What is the ESP32 port name on macOS?",
    answer:
      "Run ls /dev/cu.* in Terminal. Native USB boards (ESP32-S3, C5, C6) appear as /dev/cu.usbmodem* followed by digits. CH340, CH9102, and CP210x bridge boards appear as /dev/cu.usbserial-*, /dev/cu.wchusbserial*, or /dev/cu.SLAB_USBtoUART.",
  },
  {
    question: "How do I fix Permission denied on /dev/ttyUSB0 or /dev/ttyACM0 on Linux?",
    answer:
      "Add your user to the dialout group with sudo usermod -a -G dialout $USER (uucp on Arch Linux), then log out and back in so the new group membership takes effect.",
  },
  {
    question: "What does holding BOOT and pressing RESET do?",
    answer:
      "It forces the ESP32 into ROM download mode so esptool or Arduino IDE can sync with it. Hold BOOT, tap RESET, let go of BOOT, then flash again. Reflashing Muse keeps pairing and Wi-Fi settings; only erase-flash wipes them.",
  },
  {
    question: "Which port do I use on the SenseCAP Watcher?",
    answer:
      "Its bottom USB-C port has a CH342 bridge (1a86:55d3) that shows up as two ports. The ESP32-S3 console is the second one, ending in 3; the first is the Himax camera chip. Back up nvsfactory first, then flash with tools/muse/board.sh flash watcher and wait about three minutes.",
  },
  {
    question: "Do I need to install CP210x or CH340 drivers?",
    answer:
      "Native USB boards (303a:1001) need no driver on macOS, Linux, or Windows 10/11. Linux includes CP210x, FTDI, and CH340 drivers in the kernel. On Windows, if Device Manager shows a yellow warning under Other devices, install the official Silicon Labs CP210x or WCH CH340/CH9102 driver.",
  },
];

const SOURCES: SourceLink[] = [
  { label: "Muse ESP32 SDK README", url: SDK_ESP32_README_URL },
  { label: "Muse ESP32 AGENTS.md (port names, Watcher, Voice PE)", url: SDK_ESP32_AGENTS_URL },
  { label: "Muse ESP32 devices README (StickS3, CoreS3, StickC Plus2)", url: SDK_DEVICES_README_URL },
  { label: "Espressif: establish a serial connection", url: ESPRESSIF_SERIAL_GUIDE_URL },
  { label: "esptool troubleshooting", url: ESPTOOL_TROUBLESHOOTING_URL },
  { label: "Arduino: board not detected", url: ARDUINO_NOT_DETECTED_URL },
  { label: "Silicon Labs CP210x VCP drivers", url: SILABS_CP210X_DRIVER_URL },
  { label: "WCH CH340/CH341/CH9102 Windows driver", url: WCH_CH340_WINDOWS_DRIVER_URL },
  { label: "WCH CH34x/CH9102 macOS driver", url: WCH_CH340_MAC_DRIVER_URL },
  { label: "FTDI VCP drivers", url: FTDI_VCP_DRIVER_URL },
];

export default function Esp32PortFinderPage() {
  return (
    <ToolPage
      path={TOOL.path}
      crumb="ESP32 port finder"
      eyebrow="Free tool · ESP32"
      title={HEADING}
      app={{ name: "ESP32 port finder", description: TOOL.description }}
      intro={
        <>
          <p>
            Plug in your board with a USB data cable. If Arduino IDE shows no COM port, use the chip detector or compare
            the ports your computer lists before and after connecting the board. Choose Windows, macOS, or Linux below.
          </p>
        </>
      }
      toolLabel="ESP32 serial port finder"
      extraSections={
        <>
          <details className={styles.compare}>
            <summary>Watch a Windows port comparison (12 seconds)</summary>
            <video controls playsInline preload="none" width={1080} height={900}
              style={{ maxWidth: "100%", height: "auto", marginTop: 12 }}
              poster="/media/esp32-port-finder/poster.webp">
              <source src="/media/esp32-port-finder/windows-ja.mp4" type="video/mp4" />
              <track kind="captions" src="/media/esp32-port-finder/windows-en.vtt" srcLang="en" label="English" default />
            </video>
            <p>In the example, Windows lists COM3 before the board is connected and adds COM14 afterward. Your port number will vary.</p>
          </details>
          <HardwareKitStrip
            heading="Hardware & cables that fix most ESP32 port issues"
            intro="Start with a data cable you already own. If you need a replacement, check the connector and bridge against your board guide."
            items={PORT_FIX_KIT}
          />
          <section className={shared.block} aria-labelledby="arduino-port-grayed-out">
            <h2 id="arduino-port-grayed-out">Arduino IDE port grayed out or ESP32 not showing up</h2>
            <div className={shared.prose}>
              <p>
                When <strong>Tools &gt; Port</strong> is grayed out in Arduino IDE (or only lists Bluetooth / COM1), the
                OS hasn&apos;t mounted a USB serial port for the board yet. Run through these four checks before touching
                IDE settings:
              </p>
              <ol>
                <li>
                  <strong>Swap to a known USB data cable.</strong> Most &ldquo;ESP32 powers on but no port&rdquo; cases
                  are charge-only cables from headphones, power banks, or desk lamps. Test the cable by connecting a
                  phone or external drive.
                </li>
                <li>
                  <strong>Match the USB socket on dual-port boards.</strong> Some ESP32-S3 dev kits have two USB-C ports
                  labeled <code>USB</code> (native USB) and <code>UART</code> (bridge chip). If one stays silent, try
                  the other socket.
                </li>
                <li>
                  <strong>Force ROM download mode on native-USB boards.</strong> If the previous sketch crashed USB CDC
                  (common on ESP32-S3/C3/C6), hold <strong>BOOT</strong>, tap <strong>RESET</strong>, and release{" "}
                  <strong>BOOT</strong>. A fresh <code>COM</code>, <code>/dev/cu.usbmodem*</code>, or{" "}
                  <code>/dev/ttyACM*</code> port should appear immediately.
                </li>
                <li>
                  <strong>Close any rival serial monitor and restart Arduino IDE.</strong> Only one app can hold a
                  serial port at a time. Close PlatformIO, VS Code serial monitors, Screen, or <code>idf.py monitor</code>,
                  then reopen Arduino IDE.
                </li>
              </ol>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="windows-device-manager">
            <h2 id="windows-device-manager">Windows Device Manager: &ldquo;Other devices&rdquo; or missing COM port</h2>
            <div className={shared.prose}>
              <p>
                Open <strong>Device Manager</strong> (press <code>Win + X</code>, then choose{" "}
                <strong>Device Manager</strong>) while plugging and unplugging the ESP32:
              </p>
              <ul>
                <li>
                  <strong>Appears under Ports (COM &amp; LPT):</strong> Note the port number (for example{" "}
                  <code>COM3</code> or <code>COM7</code>) and select it in Arduino IDE or esptool. You can also list
                  active ports in PowerShell with <code>Get-PnpDevice -Class Ports -PresentOnly</code>.
                </li>
                <li>
                  <strong>Appears under Other devices with a yellow warning triangle:</strong> Look for{" "}
                  <code>CP2102 USB to UART Bridge Controller</code>, <code>USB2.0-Serial</code>, or{" "}
                  <code>USB-Enhanced-SERIAL CH9102</code>. Windows sees the board over USB, so your cable is good—you
                  just need the official driver below, then unplug and replug.
                </li>
                <li>
                  <strong>Device Manager doesn&apos;t refresh at all when you plug in:</strong> Windows isn&apos;t seeing
                  a USB handshake. Swap the USB cable, try a direct motherboard USB port instead of an unpowered hub, or
                  hold BOOT while plugging in.
                </li>
              </ul>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="official-esp32-drivers">
            <h2 id="official-esp32-drivers">Official ESP32 USB drivers: Silicon Labs CP210x &amp; WCH CH340/CH9102</h2>
            <div className={shared.prose}>
              <p>
                Only download drivers from the chip vendor. Native USB ESP32-S3, C3, C5, and C6 boards (
                <code>303a:1001</code>) use built-in OS drivers and do not need any of these packages.
              </p>
            </div>
            <div className={styles.driverGrid}>
              <article className={styles.driverCard}>
                <h3>Silicon Labs CP210x (CP2102 / CP2104)</h3>
                <p>
                  USB VID <code>10c4</code>. Common on classic ESP32 DevKitC and older M5Stack boards. Install the
                  CP210x Universal Windows Driver if Windows lists the chip under Other devices.
                </p>
                <div className={styles.driverLinks}>
                  <a href={SILABS_CP210X_DRIVER_URL} target="_blank" rel="noopener noreferrer">
                    Silicon Labs CP210x VCP drivers ↗
                  </a>
                </div>
              </article>

              <article className={styles.driverCard}>
                <h3>WCH CH340 / CH341 / CH9102</h3>
                <p>
                  USB VID <code>1a86</code> (PID <code>7523</code> for CH340, <code>55d4</code> for CH9102). Used on
                  ideaspark, SenseCAP Indicator, reTerminal E1001/E1002, and M5Stack StickC Plus2.
                </p>
                <div className={styles.driverLinks}>
                  <a href={WCH_CH340_WINDOWS_DRIVER_URL} target="_blank" rel="noopener noreferrer">
                    WCH Windows driver (CH341SER) ↗
                  </a>
                  <a href={WCH_CH340_MAC_DRIVER_URL} target="_blank" rel="noopener noreferrer">
                    WCH macOS driver ↗
                  </a>
                </div>
              </article>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="macos-linux-dialout">
            <h2 id="macos-linux-dialout">macOS /dev/cu.* ports &amp; Linux dialout permissions</h2>
            <div className={shared.prose}>
              <p>
                <strong>macOS:</strong> Always pass the <code>/dev/cu.*</code> callout device (not{" "}
                <code>/dev/tty.*</code>) to esptool, Arduino IDE, and the Muse SDK. Native USB boards show up as{" "}
                <code>/dev/cu.usbmodem*</code>; CH340 and CH9102 boards appear as <code>/dev/cu.usbserial-*</code> or{" "}
                <code>/dev/cu.wchusbserial*</code>. On Apple Silicon Macs, confirm macOS didn&apos;t prompt &ldquo;Allow
                accessory to connect?&rdquo; when plugging in a new board.
              </p>
              <p>
                <strong>Linux:</strong> Native USB boards create <code>/dev/ttyACM0</code> and bridge chips create{" "}
                <code>/dev/ttyUSB0</code>. If flashing fails with <code>Permission denied</code>, add your user to the{" "}
                <code>dialout</code> group (<code>uucp</code> on Arch) with{" "}
                <code>sudo usermod -a -G dialout $USER</code>, then log out and back in. Run <code>lsusb</code> to
                verify the kernel sees the USB device (<code>303a:1001</code> for Espressif native USB,{" "}
                <code>1a86:7523</code> for CH340, <code>10c4:ea60</code> for CP210x).
              </p>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="find-board-socket">
            <h2 id="find-board-socket">Find the connector on your board</h2>
            <div className={shared.prose}>
              <p>The SenseCAP Watcher has two USB-C sockets. Use its bottom socket for programming.
                Inspect the <a href="/models/seeed-sensecap-watcher">Watcher connector layout in 3D</a> or open the
                {" "}<a href="/build/seeed-sensecap-watcher">Watcher setup guide</a> before selecting a port.</p>
              <p>For the M5StickC Plus2, find the USB-C port in the
                {" "}<a href="/models/m5stack-stickc-plus2">M5StickC Plus2 assembly</a> and select the CH9102 entry above.</p>
            </div>
          </section>
          <NextStepBar
            eyebrow="Next steps"
            heading="Port detected? Ready to flash"
            items={[
              {
                eyebrow: "Compatibility check",
                title: "Does my board run Muse?",
                description:
                  "Look up your ESP32 board in the Muse Gadgets SDK for its exact flash command and caveats.",
                href: "/tools/does-my-board-run-muse",
                cta: "Check board",
              },
              {
                eyebrow: "Hardware catalog",
                title: "Browse all Muse boards",
                description:
                  "Compare 24 supported ESP32 boards and Linux boxes by price, screen, mic, and difficulty.",
                href: "/muse",
                cta: "Browse boards",
              },
              {
                eyebrow: "Safe flashing",
                title: "Firmware playbooks",
                description:
                  "Inspect exact-model backup, recovery, and local-control playbooks before writing flash.",
                href: "/firmware",
                cta: "Open playbooks",
              },
            ]}
          />
        </>
      }
      howItWorks={
        <>
          <p>
            An ESP32 talks to your computer one of two ways. Newer chips (ESP32-S3, C3, C5, C6) expose the chip&apos;s{" "}
            <strong>own native USB port</strong>, which shows up as a modem-style port (<code>/dev/cu.usbmodem*</code>{" "}
            or <code>/dev/ttyACM*</code>). Other boards put a <strong>USB bridge chip</strong> (CH340, CH342, CH9102,
            CP210x, or FTDI) between the USB socket and the ESP32 UART pins.
          </p>
          <p>
            The Web Serial detector reads only the USB Vendor ID and Product ID from <code>port.getInfo()</code>, while
            the board selector looks up your board&apos;s port family and exact flash command from the Muse Gadgets SDK
            docs.
          </p>
          <h3>Port names and USB IDs by chip</h3>
          <table className={shared.dataTable}>
            <caption className="sr-only">ESP32 serial port names and USB VID:PID by chip and operating system</caption>
            <thead>
              <tr>
                <th scope="col">Connection</th>
                <th scope="col">USB ID</th>
                <th scope="col">macOS</th>
                <th scope="col">Linux</th>
                <th scope="col">Windows</th>
              </tr>
            </thead>
            <tbody>
              {PORT_TABLE.map((row) => (
                <tr key={row.chip}>
                  <td>{row.chip}</td>
                  <td>
                    <code>{row.vidPid}</code>
                  </td>
                  <td>
                    <code>{row.mac}</code>
                  </td>
                  <td>
                    <code>{row.linux}</code>
                  </td>
                  <td>{row.windows}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      }
      faq={FAQ}
      related={[
        {
          href: "/tools/does-my-board-run-muse",
          label: "Does my board run Muse?",
          blurb: "Check your board against the Muse Gadgets SDK and get its build command.",
        },
        {
          href: "/resources/safe-firmware-flashing-a-preflight-and-recovery-checklist",
          label: "Safe flashing checklist",
          blurb: "Back up first and know how to recover before writing firmware.",
        },
        {
          href: "/resources/brick-risk-field-guide-flash-recover-or-walk-away",
          label: "Brick-risk field guide",
          blurb: "When a failed flash is fixable and when it isn't.",
        },
      ]}
      cta={{
        title: "Port showing up? Turn your ESP32 into a Muse gadget.",
        body: "Check if your board is supported by the Muse Gadgets SDK to get its exact flash command and parts list, or browse all Muse-ready boards.",
        primary: { href: "/tools/does-my-board-run-muse", label: "Does my board run Muse?" },
        secondary: { href: "/muse", label: "Browse Muse boards" },
      }}
      sources={SOURCES}
    >
      <PortFinder />
    </ToolPage>
  );
}
