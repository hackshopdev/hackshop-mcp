// Shared bits for the free tools under /tools. Every price on those pages
// comes from the 2026-10-05 fact sheet and carries its source URL.

export const PRICES_CHECKED_ISO = "2026-10-05";
export const PRICES_CHECKED_LABEL = "Prices checked October 5, 2026";

export interface SourceLink {
  label: string;
  url: string;
}

export const SDK_REPO_URL = "https://github.com/facebookincubator/muse-gadget-sdk";
export const SDK_ESP32_README_URL =
  "https://github.com/facebookincubator/muse-gadget-sdk/blob/main/esp32/README.md";
export const SDK_ESP32_AGENTS_URL =
  "https://github.com/facebookincubator/muse-gadget-sdk/blob/main/esp32/AGENTS.md";
export const SDK_DEVICES_README_URL =
  "https://github.com/facebookincubator/muse-gadget-sdk/blob/main/esp32/devices/README.md";
export const SDK_LINUX_README_URL =
  "https://github.com/facebookincubator/muse-gadget-sdk/blob/main/linux/README.md";

export const ESPRESSIF_SERIAL_GUIDE_URL =
  "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/get-started/establish-serial-connection.html";
export const ESPTOOL_TROUBLESHOOTING_URL =
  "https://docs.espressif.com/projects/esptool/en/latest/esp32/troubleshooting.html";
export const ARDUINO_NOT_DETECTED_URL =
  "https://support.arduino.cc/hc/en-us/articles/4412955149586-If-your-board-is-not-detected-by-Arduino-IDE";

export const SILABS_CP210X_DRIVER_URL =
  "https://www.silabs.com/developer-tools/usb-to-uart-bridge-vcp-drivers";
export const WCH_CH340_WINDOWS_DRIVER_URL =
  "https://www.wch-ic.com/downloads/CH341SER_EXE.html";
export const WCH_CH340_MAC_DRIVER_URL =
  "https://www.wch-ic.com/downloads/CH34XSER_MAC_ZIP.html";
export const FTDI_VCP_DRIVER_URL =
  "https://ftdichip.com/drivers/vcp-drivers/";

// Primary sources for the USB driver finder and the "Failed to connect" fixer,
// all read on 2026-12-14.
export const ESPRESSIF_USB_IDS_URL =
  "https://docs.espressif.com/projects/esp-iot-solution/en/latest/usb/usb_overview/usb_device_const_COM.html";
export const ESPRESSIF_USB_SERIAL_JTAG_DRIVER_URL =
  "https://docs.espressif.com/projects/esp-iot-solution/en/latest/usb/usb_overview/usb_serial_jtag.html";
export const ESPRESSIF_USB_SERIAL_JTAG_CONSOLE_URL =
  "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-guides/usb-serial-jtag-console.html";
export const ESPTOOL_BOOT_MODE_URL =
  "https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/boot-mode-selection.html";
export const ESPTOOL_V28_SOURCE_URL = "https://github.com/espressif/esptool/blob/v2.8/esptool.py";
export const ESPTOOL_V32_SOURCE_URL = "https://github.com/espressif/esptool/blob/v3.2/esptool.py";
export const ESPTOOL_V47_LOADER_SOURCE_URL = "https://github.com/espressif/esptool/blob/v4.7.0/esptool/loader.py";
/** WCH's site-wide download index. The per-driver pages could not be checked by script. */
export const WCH_DOWNLOADS_URL = "https://www.wch-ic.com/downloads";
export const WCH_MACOS_DRIVER_REPO_URL = "https://github.com/WCHSoftGroup/ch34xser_macos";
export const WCH_CH341_LINUX_DRIVER_URL = "https://github.com/WCHSoftGroup/ch341ser_linux";
export const WCH_CH341_LINUX_IDS_URL =
  "https://github.com/WCHSoftGroup/ch341ser_linux/blob/main/driver/ch341.c";
export const WCH_CH343_LINUX_DRIVER_URL = "https://github.com/WCHSoftGroup/ch343ser_linux";
export const WCH_CH343_LINUX_IDS_URL =
  "https://github.com/WCHSoftGroup/ch343ser_linux/blob/main/driver/ch343.c";
export const LINUX_CH341_SOURCE_URL =
  "https://github.com/torvalds/linux/blob/master/drivers/usb/serial/ch341.c";
export const LINUX_CP210X_SOURCE_URL =
  "https://github.com/torvalds/linux/blob/master/drivers/usb/serial/cp210x.c";
export const LINUX_FTDI_IDS_URL =
  "https://github.com/torvalds/linux/blob/master/drivers/usb/serial/ftdi_sio_ids.h";
export const MICROSOFT_USBSER_URL =
  "https://learn.microsoft.com/en-us/windows-hardware/drivers/usbcon/usb-driver-installation-based-on-compatible-ids";
export const MICROSOFT_USB_IDS_URL =
  "https://learn.microsoft.com/en-us/windows-hardware/drivers/install/standard-usb-identifiers";
export const MICROSOFT_DEVICE_MANAGER_DETAILS_URL =
  "https://learn.microsoft.com/en-us/windows-hardware/drivers/install/device-manager-details-tab";
export const APPLE_SYSTEM_INFORMATION_URL =
  "https://support.apple.com/guide/system-information/system-information-syspr35536/mac";
export const CHROME_WEB_SERIAL_URL = "https://developer.chrome.com/docs/capabilities/serial";

/** Format a dollar amount the way the tools show it: $21.50, $219, $1,202.78. */
export function formatUsd(value: number, { cents }: { cents?: boolean } = {}): string {
  const rounded = Math.round(value * 100) / 100;
  const showCents = cents ?? !Number.isInteger(rounded);
  return `$${rounded.toLocaleString("en-US", {
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  })}`;
}

/** "$21.50", "$21.50–$30" from a price range; "" when both ends are missing. */
export function formatUsdRange(min?: number | null, max?: number | null): string {
  const low = typeof min === "number" ? min : undefined;
  const high = typeof max === "number" ? max : undefined;
  if (low === undefined && high === undefined) return "";
  if (low !== undefined && high !== undefined && low !== high) return `${formatUsd(low)}–${formatUsd(high)}`;
  return formatUsd((low ?? high) as number);
}
