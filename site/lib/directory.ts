import "server-only";
import { directoryEntries } from "./core/directory";
export { directoryEntries };
const devices = new Map(directoryEntries().map(entry => [entry.id, entry]));
export function directoryDevice(id: string) { return devices.get(id); }
export function isDirectoryDeviceId(id: string): boolean { return devices.has(id); }
export const newDevices = directoryEntries().filter(entry => entry.support === "reference");
