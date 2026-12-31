import { MUSE_STARTER_KIT } from "@/lib/hardware-kits";
import { resolvedLinks, sdkListBoards } from "./UtilitiesInputs";
import { pageMetadata } from "@/lib/page-metadata";
import {
  MUSE_WEB_FLASHER_URL,
  REPLIES_TEXT,
  SDK_BEKEN_README_URL,
  SDK_DEVICES_README_URL,
  SDK_ESP32_AGENTS_URL,
  SDK_ESP32_README_URL,
  SDK_LINUX_README_URL,
  SDK_ZEPHYR_README_URL,
  STATUS_LABEL,
  WAKE_WORD_TEXT,
  entryForSdkRow,
  sdkBoardCounts,
  sdkBoardRows,
} from "@/lib/tools/board-lookup";
import { BOARD_PRICES } from "@/lib/tools/board-prices";
import { toolBySlug } from "@/lib/tools/catalog";
import type { SourceLink } from "@/lib/tools/sources";
import platformsJson from "@/platforms.json";
import { ToolPage, type FaqItem } from "../_components/ToolPage";
import { HardwareKitStrip } from "@/components/HardwareKitStrip";
import { BoardChecker } from "./BoardChecker";


import shared from "../tools.module.css";

export const dynamic = "force-static";

const TOOL = toolBySlug("does-my-board-run-muse");
const TITLE = "Does my board run Meta's Muse?";

export const metadata = pageMetadata(`${TITLE} Muse Gadgets board checker · Hackshop`, TOOL.description, TOOL.path);

// The SDK's ESP32 board list, from platforms.json (muse-esp32.sdk_boards).
const SDK_ROWS = sdkBoardRows(platformsJson);
const SDK_COUNTS = sdkBoardCounts(platformsJson);
const SDK_LIST_BOARDS = sdkListBoards();
const SDK_STATUS_LABEL: Record<string, string> = { official: STATUS_LABEL.supported, experimental: STATUS_LABEL.experimental };

const FAQ: FaqItem[] = [
  {
    question: "Which boards does Meta's Muse support?",
    answer: `The ESP32 Device SDK lists ${SDK_COUNTS.esp32} boards, ${SDK_COUNTS.experimental} of them experimental. They range from the ESP32-C5 DevKitC-1 with a status light to full-UI boards like the SenseCAP Watcher, M5Stack StickS3 and Stack-Chan, e-paper boards like the reTerminal E1003, and ESP32-P4 touch screens from Waveshare. Meta's Beken and Zephyr SDKs cover two experimental Bluetooth gadgets, the BK7258 AI Toy dev board and the Seeed XIAO nRF54L15 Sense. The Linux SDK lists Raspberry Pi 3B+, 4, 5, Zero 2 W and Zero W. Other computers need Bluetooth LE and a supported Linux distribution.`,
  },
  {
    question: "Can the original Raspberry Pi Zero W run Muse?",
    answer: "Yes. Its ARMv6 processor requires 32-bit Raspberry Pi OS. The 64-bit image and Debian armhf are incompatible. Check the marking on the board and choose Zero W or Zero 2 W in the checker for the right setup.",
  },
  {
    question: "Does Muse work on an ESP32-C3 or an ESP8266?",
    answer:
      "Two ESP32-C3 boards are on the list: the ESP32-C3 with a 0.42\" OLED and the FoloToy AI Passport. Other C3 boards, such as the SuperMini, and the ESP8266 aren't. To add a board, the SDK says to copy the closest board's settings file and change the chip, button pin, status light and flash size.",
  },
  {
    question: "What does full UI mean?",
    answer:
      "Boards with the full UI run an animated avatar, push-to-talk and settings on their screen. The others show status on a light, an LED ring or a simple status screen.",
  },
  {
    question: "Why don't some boards get the home-network tunnel?",
    answer:
      "The tunnel needs more memory than boards without PSRAM have, such as the classic ESP32 and the ESP32-C6. Muse can still reach and control those boards.",
  },
  {
    question: "What computer do I need to flash a board?",
    answer:
      `The ESP32 SDK lists a computer running macOS or Linux, a USB cable that carries data, an SDK token and the Muse app. Many boards also install from your browser with Meta's web flasher (${MUSE_WEB_FLASHER_URL}) in Chrome or Edge, with no toolchain. The BOX-3 setup page also has PowerShell commands for Windows.`,
  },
  {
    question: "Which ESP-IDF version do I need?",
    answer:
      "Exactly ESP-IDF 6.0.3. The SDK says other versions aren't supported, so don't install the latest by default. The experimental ESP-Mosaico is the exception: its ESP32-S31 needs an ESP-IDF master build.",
  },
  {
    question: "Does Muse answer out loud on an ESP32?",
    answer: REPLIES_TEXT,
  },
  {
    question: "Is there a \"Hey Muse\" wake word?",
    answer: WAKE_WORD_TEXT,
  },
];

const SOURCES: SourceLink[] = [
  { label: "Muse ESP32 SDK README (board table)", url: SDK_ESP32_README_URL },
  { label: "Muse ESP32 devices README (features, flashing)", url: SDK_DEVICES_README_URL },
  { label: "Muse ESP32 AGENTS.md (ports, Watcher, Voice PE)", url: SDK_ESP32_AGENTS_URL },
  { label: "Muse Linux SDK README", url: SDK_LINUX_README_URL },
  { label: "Muse Beken SDK README (BK7258 AI Toy)", url: SDK_BEKEN_README_URL },
  { label: "Muse Zephyr SDK README (XIAO nRF54L15 Sense)", url: SDK_ZEPHYR_README_URL },
  { label: "Muse Gadget web flasher", url: MUSE_WEB_FLASHER_URL },
  ...Object.values(BOARD_PRICES).map((price) => ({ label: `${price.seller}: ${price.label}`, url: price.source })),
];

export default function DoesMyBoardRunMusePage() {
  const listed = SDK_ROWS.map((row) => ({ row, entry: entryForSdkRow(row) ?? SDK_LIST_BOARDS.find((board) => board.name === row.name) ?? null }));
  return (
    <ToolPage
      path={TOOL.path}
      crumb="Does my board run Muse?"
      eyebrow="Free tool · Muse Gadgets"
      title={TITLE}
      showPricesChecked
      app={{ name: "Muse board checker", description: TOOL.description }}
      intro={
        <>
          <p>
            Search the model printed on your board to check support, setup steps and backup requirements.
            Meta&apos;s Muse SDKs list <strong>{SDK_COUNTS.esp32} ESP32 boards</strong> and two experimental Bluetooth gadgets.
          </p>
          <p>
            The Linux SDK supports <strong>Raspberry Pi 3B+, 4, 5, Zero 2 W and Zero W</strong>.
            The original Zero W needs 32-bit Raspberry Pi OS.
          </p>
        </>
      }
      toolLabel="Muse board checker"
      extraSections={
        <HardwareKitStrip
          heading="Recommended Muse-ready ESP32 boards & flashing cable"
          intro="These boards are on the Muse Gadgets ESP32 SDK's list, and each has a full build plan here."
          items={MUSE_STARTER_KIT}
          surface="tool:does-my-board-run-muse"
        />
      }
      howItWorks={
        <>
          <p>
            The checker matches what you type against the board names, model numbers and chips in Meta&apos;s SDK
            docs, then shows what that board gets: the full on-screen UI or a status light, push-to-talk, images,
            touch, camera and the home-network tunnel. Flashing notes come from the SDK&apos;s own instructions,
            such as backing up the SenseCAP Watcher&apos;s factory data first.
          </p>
          <p>
            {SDK_COUNTS.experimental} of the {SDK_COUNTS.esp32} boards are marked experimental by the SDK. Boards
            that aren&apos;t on the list may still be added with a new settings file, so the checker tells you what to
            look for.
          </p>
          <h3>Every board on the ESP32 SDK list</h3>
          <table className={shared.dataTable}>
            <caption className="sr-only">Boards supported by the Muse Gadgets ESP32 SDK</caption>
            <thead>
              <tr>
                <th scope="col">Board</th>
                <th scope="col">Status</th>
                <th scope="col">Chip</th>
                <th scope="col">Display</th>
              </tr>
            </thead>
            <tbody>
              {listed.map(({ row, entry }) => (
                <tr key={row.name}>
                  <td>{entry ? <a href={`?board=${entry.id}#check`}>{row.name}</a> : row.name}</td>
                  <td>{SDK_STATUS_LABEL[row.status] ?? row.status}</td>
                  <td>{row.chip}</td>
                  <td>{row.display}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      }
      faq={FAQ}
      related={[
        { href: "/tools/esp32-port-finder", label: "ESP32 port finder", blurb: "Board not showing up? Find its serial port." },
        { href: "/tools/muse-board-picker", label: "Muse board picker", blurb: "Don't have a board yet? Get three picks." },
        { href: "/muse", label: "Compare Muse boards", blurb: "Features and prices side by side." },
        { href: "/resources/safe-firmware-flashing-a-preflight-and-recovery-checklist", label: "Safe flashing checklist", blurb: "Back up first and know how to recover." },
      ]}
      cta={{
        title: "Your board runs Muse. Now build it.",
        body: "Start a build to get the parts list, the steps and a prompt your agent can follow.",
        primary: { href: "/#start", label: "Start a build" },
        secondary: { href: "/muse", label: "Compare the boards" },
      }}
      sources={SOURCES}
    >
      <BoardChecker links={resolvedLinks()} sdkBoards={SDK_LIST_BOARDS} />
    </ToolPage>
  );
}
