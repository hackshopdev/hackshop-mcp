import "server-only";
import { directoryEntries } from "./core/directory";
export { directoryEntries };
const devices = new Map(directoryEntries().map(entry => [entry.id, entry]));
export function directoryDevice(id: string) { return devices.get(id); }
export function isDirectoryDeviceId(id: string): boolean { return devices.has(id); }
export const newDevices = directoryEntries().filter(entry => entry.support === "reference");

/** Use the same product illustration when sharing either the device or its 3D view. */
export function directoryShareImage(id: string) {
  const entry = directoryDevice(id);
  if (entry?.support !== "reference") return undefined;
  return { url: "/og/directory/" + entry.id, width: 1200, height: 630, type: "image/png", alt: entry.name };
}
