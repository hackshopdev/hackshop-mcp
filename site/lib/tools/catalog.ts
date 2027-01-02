// The free tools under /tools, for the index page, related links and the
// sitemap.

export interface ToolInfo {
  slug: string;
  path: string;
  name: string;
  /** One line for cards and related links. */
  blurb: string;
  /** Meta description. */
  description: string;
  /** ISO date the tool went live, for the "New this week" feed. */
  added: string;
  /** ISO date the page last changed, for the sitemap. Omit to use the tools default. */
  updated?: string;
}

export const TOOLS: readonly ToolInfo[] = [
  {
    slug: "muse-board-picker",
    path: "/tools/muse-board-picker",
    added: "2026-10-05",
    updated: "2027-01-01",
    name: "Muse board picker",
    blurb: "Compare boards and parts costs. See which changes would make a build work.",
    description:
      "Choose a Muse board for your space and budget. Compare up to three options, see what each one can do and check the estimated parts cost before you build.",
  },
  {
    slug: "does-my-board-run-muse",
    path: "/tools/does-my-board-run-muse",
    added: "2026-10-05",
    updated: "2026-12-31",
    name: "Does my board run Muse?",
    blurb: "Check any board against the Muse Gadgets SDK list and see what works on it.",
    description:
      "Check whether your ESP32 board or Raspberry Pi runs Meta's Muse. See what works (screen, voice, camera), the build command and flashing tips for every board on the SDK list.",
  },
  {
    slug: "esp32-port-finder",
    path: "/tools/esp32-port-finder",
    added: "2026-10-05",
    name: "ESP32 port finder",
    blurb: "ESP32 not showing up in Arduino IDE or Device Manager? Compare port lists and find which port is your board.",
    description:
      "No ESP32 port in Arduino IDE? Compare COM, /dev/cu.* and ttyUSB* lists before and after plugging in, check Device Manager and find the port to select.",
    updated: "2026-12-29",
  },
  {
    slug: "esp32-usb-driver-finder",
    path: "/tools/esp32-usb-driver-finder",
    added: "2026-12-15",
    name: "ESP32 USB driver finder",
    blurb: "CH340, CP2102, CH9102 or FTDI? Read your board's USB ID and get the official driver for your computer.",
    description:
      "Plug in your ESP32 and let the browser read its USB ID. See if it uses a CH340, CP2102, CH9102 or FTDI chip and get the official driver for your OS.",
    updated: "2026-12-14",
  },
  {
    slug: "esp32-failed-to-connect",
    path: "/tools/esp32-failed-to-connect",
    added: "2026-12-15",
    name: "ESP32 \"Failed to connect\" fixer",
    blurb: "Paste the esptool or Arduino IDE upload error and get the cause and the fixes in order.",
    description:
      "ESP32 upload says Failed to connect? Paste the esptool or Arduino IDE error, or let the browser read the boot message, and get the cause and the fixes.",
    updated: "2026-12-14",
  },
  {
    slug: "3d-print-cost-calculator",
    path: "/tools/3d-print-cost-calculator",
    added: "2026-10-05",
    name: "3D printer cost calculator",
    blurb: "Buy a printer, use a print service, the library or a makerspace? See the yearly cost.",
    description:
      "Should you buy a 3D printer? Compare a year of printing on a Bambu Lab A1 mini, P1S or Prusa MINI+ with a print service, a public library and a makerspace, using checked prices.",
  },
];

export function toolBySlug(slug: string): ToolInfo {
  const tool = TOOLS.find((candidate) => candidate.slug === slug);
  if (!tool) throw new Error(`Unknown tool ${slug}`);
  return tool;
}

export function otherTools(slug: string): ToolInfo[] {
  return TOOLS.filter((tool) => tool.slug !== slug);
}
