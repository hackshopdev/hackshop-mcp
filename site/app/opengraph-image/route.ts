import { permanentRedirect } from "next/navigation";

// Preserve saved links to the original site-wide card.
export function GET() {
  permanentRedirect("/social/en/home.jpg");
}
