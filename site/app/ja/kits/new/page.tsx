import { permanentRedirect } from "next/navigation";

// Only the reading flow is localized. Submissions still use the English form.
export default function Page() {
  permanentRedirect("/kits/new");
}
