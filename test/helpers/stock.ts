import type { DeviceEntry } from "../../src/catalog/schema.js";

/** The catalog as if every board were on sale, for tests about needs, size and price. */
export function allInStock(devices: DeviceEntry[]): DeviceEntry[] {
  return devices.map(({ stock: _stock, ...device }) => device as DeviceEntry);
}
