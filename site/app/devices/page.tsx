import { DeviceIndex, directoryMetadata } from "@/components/device-feedback/DevicePages";

export const metadata = directoryMetadata("en");
export default function Page() { return <DeviceIndex locale="en" />; }
