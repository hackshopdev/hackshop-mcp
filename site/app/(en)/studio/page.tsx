import { pageMetadata } from "@/lib/page-metadata";
import { Studio } from "./Studio";

export const metadata = pageMetadata(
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

export default function StudioPage() {
  return <Studio />;
}
