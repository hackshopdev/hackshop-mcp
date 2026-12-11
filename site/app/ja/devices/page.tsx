import { DeviceIndex, directoryMetadata } from "@/components/device-feedback/DevicePages";

export const metadata = directoryMetadata("ja");
export default function Page() { return <DeviceIndex locale="ja" />; }
