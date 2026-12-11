import { GalleryPage, galleryMetadata } from "@/components/gallery/GalleryPage";

export const metadata = galleryMetadata("en");
export default function Page() { return <GalleryPage locale="en" />; }
