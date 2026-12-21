import { pageMetadata } from "@/lib/page-metadata";
import { Studio } from "./Studio";

const meta = pageMetadata(
  "Hackshop Studio | Interactive 3D hardware workshop",
  "Assemble a simulated tracking camera, test it with a blue cube and explore robot projects with parts lists, drawings and 3D print files.",
  "/studio",
  {
    url: "/robot-guides/tracking-camera/poster.jpg",
    width: 2048,
    height: 1152,
    type: "image/jpeg",
    alt: "A 3D model of a pan-tilt camera and its blue target on the workbench",
  },
);

// The Japanese wrapper (/ja/studio) is noindex, so no hreflang pair.
export const metadata = { ...meta, alternates: { canonical: "/studio" } };

export default function StudioPage() {
  return <Studio />;
}
