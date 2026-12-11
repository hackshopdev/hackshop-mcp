import { DeviceDetail, directoryParams, deviceMetadata } from "@/components/device-feedback/DevicePages";

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = directoryParams;
export async function generateMetadata({ params }: Props) { return deviceMetadata((await params).id, "en"); }
export default async function Page({ params }: Props) { return <DeviceDetail id={(await params).id} locale="en" />; }
