import { permanentRedirect } from "next/navigation";

// Kits are community-written in English for now; send /ja visitors to them.
// next.config.ts answers these URLs with a 308 first; this is the fallback.
export default function Page() {
  permanentRedirect("/kits/new");
}
