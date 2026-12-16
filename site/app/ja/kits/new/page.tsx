import { redirect } from "next/navigation";

// Kits are community-written in English for now; send /ja visitors to them.
export default function Page() {
  redirect("/kits/new");
}
