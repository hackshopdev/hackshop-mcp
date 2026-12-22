import { PORT_FIX_KIT } from "@/lib/hardware-kits";
import { NextStepBar } from "@/components/NextStepBar";
import { pageMetadata } from "@/lib/page-metadata";
import { toolBySlug } from "@/lib/tools/catalog";
import {
  ARDUINO_NOT_DETECTED_URL,
  ESPRESSIF_SERIAL_GUIDE_URL,
  ESPRESSIF_USB_IDS_URL,
  ESPTOOL_TROUBLESHOOTING_URL,
  FTDI_VCP_DRIVER_URL,
  SDK_DEVICES_README_URL,
  SDK_ESP32_AGENTS_URL,
  SDK_ESP32_README_URL,
  SILABS_CP210X_DRIVER_URL,
  WCH_CH340_MAC_DRIVER_URL,
  WCH_CH343_LINUX_IDS_URL,
  type SourceLink,
} from "@/lib/tools/sources";
import { ToolPage, type FaqItem } from "../_components/ToolPage";
import { HardwareKitStrip } from "@/components/HardwareKitStrip";
import { LeadPicture } from "@/components/editorial/LeadPicture";
import { UsbSocketPicture } from "@/components/tools/UsbSocketPicture";
import { PORT_FINDER_LEAD } from "@/lib/article-pictures";
import { PortFinder } from "./PortFinder";


import { PortText } from "./PortText";
import styles from "./ports.module.css";
import shared from "../tools.module.css";

export const dynamic = "force-static";

const TOOL = toolBySlug("esp32-port-finder");
const META_TITLE = "Which Port Is My ESP32 Connected To? | Arduino IDE Port Finder";
const HEADING = "Which port is my ESP32 connected to?";

export const metadata = pageMetadata(META_TITLE, TOOL.description, TOOL.path);

const PORT_TABLE: Array<{ chip: string; vidPid: string; mac: string; linux: string; windows: string }> = [
  {
    chip: "Native USB (ESP32-S3, C3, C5, C6, C61, H2 and P4 chips; StickS3, Waveshare, AIPI Lite, Voice PE)",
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
    chip: "CH342 bridge, two ports (the chip the Muse SDK names on the SenseCAP Watcher)",
    vidPid: "1a86:55d2",
    mac: "Two /dev/cu.usbmodem* ports. Use the one ending in 3",
    linux: "Two ports. Use the second one",
    windows: "Two COM ports",
  },
  {
    chip: "CH343 bridge, one port",
    vidPid: "1a86:55d3",
    mac: "/dev/cu.wchusbserial* (with WCH's driver)",
    linux: "/dev/ttyACM*",
    windows: "COM port",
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
      "Start with the cable. A charge-only USB cable powers the LEDs but carries no data, so no COM or /dev/cu.* port appears. With a data cable, Windows still hides the COM port under Other devices if the CP210x, CH340, or CH9102 driver isn't installed yet.",
  },
  {
    question: "Why is Tools > Port grayed out in Arduino IDE for ESP32?",
    answer:
      "Arduino IDE 2 can hide Tools > Port when it detects no ports. Swap to a known USB data cable, install the board's bridge driver (CP210x or CH340/CH9102), close other serial monitors, and restart Arduino IDE after replugging.",
  },
  {
    question: "What is the ESP32 port name on macOS?",
    answer:
      "Run ls /dev/cu.* in Terminal. Native USB boards (ESP32-S3, C3, C5, C6, H2, P4) appear as /dev/cu.usbmodem* followed by digits. CH340, CH9102, and CP210x bridge boards appear as /dev/cu.usbserial-*, /dev/cu.wchusbserial*, or /dev/cu.SLAB_USBtoUART.",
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
      "Its bottom USB-C port has a CH342 bridge that shows up as two ports. The ESP32-S3 console is the second one, ending in 3; the first is the Himax camera chip. Back up nvsfactory first, then flash with tools/muse/board.sh flash watcher and wait about three minutes. WCH's own driver lists the two-port CH342 as 1a86:55d2 and 1a86:55d3 as the one-port CH343. We haven't read the ID from a Watcher ourselves, so go by the two ports rather than the number.",
  },
  {
    question: "Do I need to install CP210x or CH340 drivers?",
    answer:
      "Often not. Boards on the ESP32's own USB port need no manual install on macOS or Linux, and Linux has the CP210x, CH340 and FTDI drivers built in. If Windows lists the board under Other devices, the ESP32 USB driver finder reads its USB ID and names the driver to get.",
  },
];

const SOURCES: SourceLink[] = [
  { label: "Muse ESP32 SDK README", url: SDK_ESP32_README_URL },
  { label: "Muse ESP32 AGENTS.md (port names, Watcher, Voice PE)", url: SDK_ESP32_AGENTS_URL },
  { label: "Muse ESP32 devices README (StickS3, CoreS3, StickC Plus2)", url: SDK_DEVICES_README_URL },
  { label: "Espressif: establish a serial connection", url: ESPRESSIF_SERIAL_GUIDE_URL },
  { label: "Espressif: USB IDs built into each ESP32 chip", url: ESPRESSIF_USB_IDS_URL },
  { label: "WCH ch343ser_linux ID table (CH342 is 55d2, CH343 is 55d3)", url: WCH_CH343_LINUX_IDS_URL },
  { label: "esptool troubleshooting", url: ESPTOOL_TROUBLESHOOTING_URL },
  { label: "Arduino: board not detected", url: ARDUINO_NOT_DETECTED_URL },
  { label: "Silicon Labs CP210x VCP drivers", url: SILABS_CP210X_DRIVER_URL },
  { label: "WCH macOS driver (the /dev/cu.wchusbserial* port name)", url: WCH_CH340_MAC_DRIVER_URL },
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
            List the ports with your ESP32 unplugged. Connect it with a USB data cable, then list them again.
            The port that appears is the one to check in Arduino IDE under <strong>Tools → Port</strong>.
            Choose your computer below to see the command and a worked example.
          </p>
        </>
      }
      picture={<LeadPicture lead={PORT_FINDER_LEAD} />}
      toolLabel="ESP32 serial port finder"
      extraSections={
        <>
          <details className={styles.compare}>
            <summary>Watch a Windows port comparison with sample data (15 seconds)</summary>
            <video controls playsInline preload="none" width={900} height={720} aria-label="Compare sample Windows ports in the ESP32 port finder"
              style={{ maxWidth: "100%", height: "auto", marginTop: 12 }}
              poster="/media/esp32-port-finder/poster-en.webp">
              <source src="/media/esp32-port-finder/windows-en.mp4" type="video/mp4" />
              <track kind="captions" src="/media/esp32-port-finder/windows-en.vtt" srcLang="en" label="English" default />
              <track kind="captions" src="/media/esp32-port-finder/windows-ja.vtt" srcLang="ja" label="日本語" />
            </video>
            <p>In the example, Windows lists COM3 before the board is connected and adds COM14 afterward. Your port number will vary.</p>
          </details>
          <HardwareKitStrip
            heading="Hardware & cables that fix most ESP32 port issues"
            intro="Start with a data cable you already own. If you need a replacement, check the connector and bridge against your board guide."
            items={PORT_FIX_KIT}
            surface="tool:esp32-port-finder"
          />
          <section className={shared.block} aria-labelledby="arduino-port-grayed-out">
            <h2 id="arduino-port-grayed-out">Arduino IDE port grayed out or ESP32 not showing up</h2>
            <div className={shared.prose}>
              <p>
                When <strong>Tools &gt; Port</strong> is grayed out in Arduino IDE (or only lists Bluetooth / COM1), the
                OS listing above will tell you where to start. If a port appeared there, close and reopen the
                <strong> Tools &gt; Port</strong> menu to refresh it. If the OS list stayed the same, check the USB connection.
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
              <UsbSocketPicture />
              <p>
                Port shows up but the upload stops with <code>Failed to connect</code>? Paste the error into the{" "}
                <a href="/tools/esp32-failed-to-connect">ESP32 &ldquo;Failed to connect&rdquo; fixer</a>.
              </p>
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
                  <code>USB-Enhanced-SERIAL CH9102</code>. Windows sees the board over USB, so your cable is good. The
                  board&apos;s USB chip needs a driver: the{" "}
                  <a href="/tools/esp32-usb-driver-finder">ESP32 USB driver finder</a> names it. Install it, then
                  unplug and replug.
                </li>
                <li>
                  <strong>Device Manager doesn&apos;t refresh at all when you plug in:</strong> Windows isn&apos;t seeing
                  a USB handshake. Swap the USB cable, try a direct motherboard USB port instead of an unpowered hub, or
                  hold BOOT while plugging in.
                </li>
              </ul>
            </div>
          </section>

          <section className={shared.block} aria-labelledby="port-does-not-appear">
            <h2 id="port-does-not-appear">What to do when the port does not appear</h2>
            <div className={shared.prose}>
              <p>
                If the port list does not change when you plug the board in, swap the cable for one you know carries
                data and try a USB socket on the computer itself. If the computer sees the board but gives it no port
                (on Windows, an entry under Other devices), the board&apos;s USB chip needs a driver. The{" "}
                <a href="/tools/esp32-usb-driver-finder">ESP32 USB driver finder</a> reads the board&apos;s USB ID,
                names the chip and links the chip maker&apos;s driver for your operating system.
              </p>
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
                  "Compare ESP32 boards and Linux boxes by price, screen, mic, and difficulty, and see every board on the SDK list.",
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
            An ESP32 talks to your computer one of two ways. Newer chips (ESP32-S3, C3, C5, C6, C61, H2 and P4) expose the
            chip&apos;s{" "}
            <strong>own native USB port</strong>, which shows up as a modem-style port (<code>/dev/cu.usbmodem*</code>{" "}
            or <code>/dev/ttyACM*</code>). Other boards put a <strong>USB bridge chip</strong> (CH340, CH342, CH343, CH9102,
            CP210x, or FTDI) between the USB socket and the ESP32 UART pins. Espressif lists <code>303a:1001</code>{" "}
            for the native USB port of those chips; the ESP32-S2&apos;s built-in USB reports a different ID,{" "}
            <code>303a:0002</code>.
          </p>
          <p>
            The Web Serial detector reads only the USB Vendor ID and Product ID from <code>port.getInfo()</code>, while
            the board selector looks up your board&apos;s port family and exact flash command from the Muse Gadgets SDK
            docs.
          </p>
          <h3>Port names and USB IDs by chip</h3>
          <table className={`${shared.dataTable} ${styles.portTable}`}>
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
                    <code><PortText text={row.vidPid} /></code>
                  </td>
                  <td>
                    <code><PortText text={row.mac} /></code>
                  </td>
                  <td>
                    <code><PortText text={row.linux} /></code>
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
          href: "/tools/esp32-usb-driver-finder",
          label: "ESP32 USB driver finder",
          blurb: "CH340, CP2102, CH9102 or FTDI? Read the board's USB ID and get the chip maker's driver.",
        },
        {
          href: "/tools/esp32-failed-to-connect",
          label: 'ESP32 "Failed to connect" fixer',
          blurb: "Port is there but the upload fails? Paste the error and get the fixes in order.",
        },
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
