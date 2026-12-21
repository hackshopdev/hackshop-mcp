import { notFound } from "next/navigation";

// Any /ja URL no other route matches lands here, so the Japanese layout and
// app/ja/not-found.tsx render it (404 status) instead of the English global
// 404. Routes with dynamicParams = false (e.g. /ja/uses/[slug]) still 404
// through global-not-found for unknown params, since they match first.
export default function JapaneseUnknownPage(): never {
  notFound();
}
