import { hardwareComparison } from "@/lib/core/hardware-comparison";
import { directoryEntries } from "@/lib/core/directory";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { directoryHeaders } from "../http";

export { directoryOptions as OPTIONS } from "../http";
export const dynamic = "force-static";

// A private list must never put the selected devices into a request URL.
// Download only public prices and checks, once when the cost view opens.
export function GET() {
  const devices = directoryEntries().map(device => hardwareComparison(
    device, device.support === "build" ? buildPlanForDevice(device.id) : null,
  ));
  return Response.json({ devices }, { headers: directoryHeaders });
}
