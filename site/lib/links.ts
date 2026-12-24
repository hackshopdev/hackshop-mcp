import { searchName as cleanForSearch } from "./build-plan/buy-links";
import type { DeviceEntry, DeviceLinks } from "./types";

export { searchName as cleanForSearch } from "./build-plan/buy-links";

function ebayCondition(brick_risk: number | null): string {
  // Used + Refurbished is the broadest catch. Avoid hyper-specific filters.
  return brick_risk !== null && brick_risk >= 4 ? "working" : "";
}

export function buildEbayQuery(device: DeviceEntry): string {
  const base = cleanForSearch(device.name);
  const cond = ebayCondition(device.brick_risk);
  return cond ? `${base} ${cond}` : base;
}

export function buildLinks(device: DeviceEntry): DeviceLinks {
  const ebayQuery = buildEbayQuery(device);
  // eBay search params:
  //   _nkw       = search term
  //   _sop=12    = sort by best match (cheapest first puts cases and spare parts on top)
  //   LH_BIN=1   = Buy It Now only (no expired auctions)
  //   LH_ItemCondition=3000|2000  = used + refurbished (broad)
  return {
    ebay_search_url: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(ebayQuery)}&_sop=12&LH_BIN=1&LH_ItemCondition=3000%7C2000`,
    hackaday_search_url: `https://hackaday.com/?s=${encodeURIComponent(cleanForSearch(device.name))}`,
    reddit_search_url: `https://www.reddit.com/search/?q=${encodeURIComponent(cleanForSearch(device.name) + " hack")}&sort=new`,
    google_search_url: `https://www.google.com/search?q=${encodeURIComponent(cleanForSearch(device.name) + " custom firmware OR hack OR mod")}`,
  };
}
