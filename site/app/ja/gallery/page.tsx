import { GalleryPage, galleryMetadata } from "@/components/gallery/GalleryPage";

export const metadata = galleryMetadata("ja");
export default function Page() { return <GalleryPage locale="ja" />; }
