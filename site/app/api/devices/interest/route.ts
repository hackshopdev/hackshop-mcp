import { NextResponse } from "next/server";
import { feedbackWriter } from "@/lib/device-feedback/store";
import { isInterest } from "@/lib/device-interest/types";
import { isDirectoryDeviceId } from "@/lib/directory";
import { ideasJson, requireIdeasUser } from "@/lib/ideas/auth";

export const dynamic = "force-dynamic";

/** Only the caller's preferences. The public per-device route exposes counts. */
export async function GET() {
  const user = await requireIdeasUser();
  if (user instanceof NextResponse) return user;
  try {
    const { data, error, count } = await feedbackWriter().from("device_interest")
      .select("device_id,choice", { count: "exact" }).eq("account_id", user.userId);
    if (error || !Array.isArray(data) || data.length !== count) throw new Error("incomplete_library");
    const choices = data.flatMap(({ device_id, choice }) =>
      typeof device_id === "string" && isDirectoryDeviceId(device_id) && isInterest(choice)
        ? [{ id: device_id, choice }] : []);
    return ideasJson({ choices }, 200, { "Cache-Control": "private, no-store" });
  } catch {
    return ideasJson({ error: "unavailable" }, 503);
  }
}
