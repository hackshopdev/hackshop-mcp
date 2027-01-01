import { StockPill } from "@/components/StockPill";
import Link from "next/link";
import { partNameJa } from "@/app/(en)/tools/_components/UtilitiesParts";
import { More } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { DifficultyBadge } from "@/components/DifficultyBadge";
import { ProductTile } from "@/components/ProductTile";
import { StartBuildButton } from "@/components/StartBuildButton";
import { StoreLinkOut } from "@/components/StoreLinkOut";
import { TellMyAgent } from "@/components/TellMyAgent";
import ui from "@/components/ui.module.css";
import { ASK_AGENT_TITLE, buildWithAgentPrompt } from "@/lib/agent-prompts";
import type { EbayListing } from "@/lib/ebay";
import { boardPromptJa } from "@/lib/japanese/PlannerCopy";
import { storeLabelJa } from "@/lib/japanese/store-labels";
import { amazonJapanFrom, japaneseDate, japanesePartSellersFor, japaneseSellersFor, yen } from "@/lib/japanese-sellers";
import { affiliateTagsFromEnv } from "@/lib/affiliate";
import { affiliateUrl, retailerLabel, sellerSelection } from "@/lib/store-links";
import { japaneseShoppingList, offerDetail } from "@/lib/japanese/shopping-list";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import type { StoreBoard } from "@/lib/store";
import { formatUsd } from "@/lib/tools/sources";
import { difficultyFor } from "@/lib/ui/difficulty";
import { humanNote, plainTierLabel } from "@/lib/ui/labels";
import { boardAndTotalLabel } from "@/lib/ui/price";
import styles from "./store-card.module.css";

type Locale = "en" | "ja";

/** Product selectors such as ?sku=27078 aren't referral parameters. */
function sponsored(href: string): boolean {
  if (!href.includes("?")) return false;
  const url = new URL(href);
  if (retailerLabel(href) === "eBay") return url.searchParams.has("campid");
  const tags = new URL(affiliateUrl(url.origin, affiliateTagsFromEnv())).searchParams;
  return tags.size > 0 && [...tags].every(([key, value]) => url.searchParams.get(key) === value);
}

const COPY = {
  en: {
    more: "More options",
    build: "Build it",
    busy: "Starting…",
    otherSellers: "Other sellers",
    used: "Used",
    newest: "Newest on eBay",
    seeAll: "See all",
    allListings: "See all listings",
    search: "Search eBay yourself",
    need: "You'll also need",
    optional: "optional",
    reviews: "Owner reviews",
    board: "Board details",
    steps: "Build steps",
    community: "Community path",
  },
  ja: {
    more: "ほかの選択肢",
    build: "工作を保存",
    busy: "保存中…",
    otherSellers: "ほかの販売店",
    used: "中古",
    newest: "eBay の新着",
    seeAll: "すべて見る",
    allListings: "すべての出品を見る",
    search: "eBay で中古を探す",
    need: "部品と数量",
    optional: "任意",
    reviews: "ユーザーの評価",
    board: "ボードのページ",
    steps: "製作手順",
    community: "コミュニティによる構成案",
  },
} as const;

/**
 * One board on /store and /ja/store. Closed: picture, name, price, the main
 * seller and "Build it". Everything else is in one <details>.
 */
export function StoreCard({
  board,
  listings,
  ebayLive,
  locale = "en",
}: {
  board: StoreBoard;
  listings: EbayListing[] | null;
  ebayLive: boolean;
  locale?: Locale;
}) {
  const t = COPY[locale];
  const ja = locale === "ja";
  const root = ja ? "/ja" : "";
  const name = ja ? storeLabelJa(board.name) : board.name;
  const hint = sellerSelection(board.device_id, locale);
  // Used mini PCs aren't sold new anymore, so lead with eBay for them.
  const usedFirst = board.group === "linux-community" && board.buy[0]?.kind === "search";
  const shops = ja ? japaneseSellersFor(board.device_id) : [];
  const domestic = shops.map((shop) => ({ label: shop.seller, url: shop.url, kind: "seller" as const, note: shop.product, detail: `${shop.alternative ? "別仕様 " : ""}${shop.product} ${offerDetail(shop)}` }));
  // Japanese readers get Amazon.co.jp in place of the Amazon.com search.
  const stores = ja
    ? board.buy.map((link) => (link.kind === "search" ? { ...link, label: "Amazon.co.jp", url: amazonJapanFrom(link.url) } : link))
    : board.buy;
  const links: Array<{ label: string; url: string; kind: string; note?: string; detail?: string }> = shops[0]?.inStock
    ? [...domestic, ...stores]
    : [...stores.slice(0, 1), ...domestic, ...stores.slice(1)];
  const [primary, ...others] = usedFirst
    ? [{ label: "eBay", url: board.ebay.newest_url, kind: "search", note: undefined }, ...links]
    : links;
  const parts = [
    ...board.parts.filter((part) => part.required && part.qty > 0),
    ...board.parts.filter((part) => !part.required && part.qty > 0),
  ];
  const pageHref = board.board_page ? `${root}/muse/${board.slug}` : `${root}/build/${board.device_id}`;
  const [price, total] = primary && retailerLabel(primary.url) === "Amazon"
    ? [ja ? "価格は販売店でご確認ください" : "Check the current price at the seller", null]
    : priceLines(board, locale);

  return (
    <article className={`${catalogue.card} ${catalogue.pictured}`} id={board.slug ?? board.device_id}>
      <ProductTile
        deviceId={board.device_id}
        name={name}
        hasPhoto={board.has_photo}
        className={catalogue.thumb}
        sizes="(max-width: 640px) 92px, 400px"
      />
      <div className={catalogue.body}>
        <h3 className={catalogue.title}>
          <Link href={pageHref}>{name}</Link>
        </h3>
        <p className={catalogue.price}>
          {price}
          {total ? <span className={catalogue.priceNote}>{total}</span> : null}
        </p>
        {shops[0]?.inStock && <p className={catalogue.meta}>{shops[0].product}（{japaneseDate(shops[0].checked)}確認）</p>}
        {!shops[0]?.inStock && board.board_price_checked && board.est_board_usd !== null &&
          primary && retailerLabel(primary.url) !== "Amazon" && <p className={catalogue.meta}>
            {ja ? `海外ショップの本体価格（${japaneseDate(board.board_price_checked)}確認）` : `Board price checked ${board.board_price_checked}`}
          </p>}
        {hint && !shops[0]?.inStock && <p className={catalogue.meta}>{hint}</p>}
        {board.support === "possible" || (board.stock && !shops[0]?.inStock) ? (
          <p className={catalogue.pills}>
            {board.support === "possible" ? <span className={ui.pillWarn}>{t.community}</span> : null}
            <StockPill deviceId={board.device_id} stock={shops[0]?.inStock ? null : board.stock} ja={locale === "ja"} />
          </p>
        ) : null}
      </div>

      <div className={catalogue.cardButtons}>
        {primary ? (
          <StoreLinkOut
            href={primary.url}
            sponsored={sponsored(primary.url)}
            className={ui.btnPrimary}
            title={primary.note}
            event={{ kind: "board", seller: primary.label, device_id: board.device_id }}
          >
            {buyLabel(primary, usedFirst, locale, Boolean(shops[0]?.inStock), Boolean(board.stock))}
          </StoreLinkOut>
        ) : (
          <span />
        )}
        <StartBuildButton
          className={ui.btnSecondary}
          deviceId={board.device_id}
          source="store"
          label={t.build}
          busyLabel={t.busy}
          locale={locale}
        />
      </div>

      <More label={t.more}>
        {ja ? null : (
          <div>
            <p className={catalogue.pills}>
              {board.muse_featured ? <span className={ui.pillAccent}>On gadgets.muse.ai</span> : null}
              <span className={ui.pill}>{plainTierLabel(board.tier_label) ?? board.tier_label}</span>
              <DifficultyBadge difficulty={difficultyFor(board.device_id)} compact />
            </p>
            <p className={styles.desc}>{humanNote(board.description) || board.description}</p>
            {board.capabilities.length > 0 ? (
              <p className={catalogue.meta}>{board.capabilities.join(" · ")}</p>
            ) : null}
          </div>
        )}
        {ja && board.support === "official" ? <p>公式 SDK 対応</p> : null}

        {others.length > 0 ? (
          <div>
            <h4>{t.otherSellers}</h4>
            <div className={catalogue.links}>
              {others.map((link) => (
                <StoreLinkOut
                  key={link.url}
                  href={link.url}
                  sponsored={sponsored(link.url)}
                  title={link.note}
                  event={{ kind: "board", seller: link.label, device_id: board.device_id }}
                >
                  {ja ? `${storeLabelJa(link.label)} で見る${link.detail ? `：${link.detail}` : ""}` : link.label}
                </StoreLinkOut>
              ))}
            </div>
          </div>
        ) : null}

        <Used board={board} listings={listings} ebayLive={ebayLive} locale={locale} />

        {parts.length > 0 ? (
          <div>
            <h4>{t.need}</h4>
            <ul className={styles.parts}>
              {parts.map((part) => {
                const shop = ja ? japanesePartSellersFor(part.name)[0] : undefined;
                const url = shop?.url ?? (ja && part.url_kind === "search" ? amazonJapanFrom(part.url!) : part.url);
                const seller = shop?.seller ?? (part.url_kind === "buy" ? part.seller : ja ? "Amazon.co.jp" : "Amazon");
                return <li key={part.name}>
                  <span>
                    {part.qty} × {ja ? partNameJa(part.name) : part.name}
                    {part.required ? "" : <span className={ui.muted}> ({t.optional})</span>}
                    {shop ? (
                      <span className={ui.muted}> · {yen(shop.priceJpy)}</span>
                    ) : part.est_price_usd !== null ? (
                      <span className={ui.muted}> · ~{formatUsd(part.est_price_usd)}</span>
                    ) : null}
                  </span>
                  <span className={catalogue.links}>
                    {url ? (
                      <StoreLinkOut
                        href={url}
                        event={{ kind: "part", seller: shop?.seller ?? part.seller ?? "seller", device_id: board.device_id }}
                      >
                        {partSeller(seller, locale)}
                      </StoreLinkOut>
                    ) : null}
                    {part.ebay_url ? (
                      <StoreLinkOut href={part.ebay_url} event={{ kind: "part", seller: "eBay", device_id: board.device_id }}>
                        eBay
                      </StoreLinkOut>
                    ) : null}
                  </span>
                </li>;
              })}
            </ul>
          </div>
        ) : null}

        <TellMyAgent
          className={styles.agent}
          locale={locale}
          prompt={ja ? boardPromptJa(board.name, board.device_id) : buildWithAgentPrompt({ name: board.name, deviceId: board.device_id })}
          surface="store_card"
          label={ja ? "エージェントに相談" : ASK_AGENT_TITLE}
        />
        <div className={catalogue.links}>
          {board.board_page ? <Link href={pageHref}>{t.board}</Link> : null}
          <Link href={`${root}/build/${board.device_id}`}>{t.steps}</Link>
          <Link href={`${root}/devices/${board.device_id}#reviews`}>{t.reviews}</Link>
        </div>
      </More>
    </article>
  );
}

function Used({
  board,
  listings,
  ebayLive,
  locale,
}: {
  board: StoreBoard;
  listings: EbayListing[] | null;
  ebayLive: boolean;
  locale: Locale;
}) {
  const t = COPY[locale];
  const ja = locale === "ja";
  const event = { kind: "ebay_search", seller: "eBay", device_id: board.device_id };
  const found = listings && listings.length > 0;
  return (
    <div>
      <h4>{ebayLive ? t.newest : t.used}</h4>
      {found ? (
        <ul className={styles.listings}>
          {listings.map((listing) => (
            <li key={listing.url}>
              <StoreLinkOut
                href={listing.url}
                className={styles.listing}
                event={{ kind: "ebay_listing", seller: "eBay", device_id: board.device_id }}
              >
                {listing.image_url ? (
                  <img src={listing.image_url} alt="" width={56} height={56} loading="lazy" />
                ) : (
                  <span className={styles.listingNoImg} aria-hidden="true" />
                )}
                <span className={styles.listingText}>
                  <span className={styles.listingTitle}>{listing.title}</span>
                  {ja ? null : (
                    <span className={ui.muted}>
                      {[listing.condition, listedAgo(listing.listed_at)].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
                <span className={styles.listingPrice}>
                  {listing.price_usd !== null ? formatUsd(Math.round(listing.price_usd)) : ""}
                </span>
              </StoreLinkOut>
            </li>
          ))}
        </ul>
      ) : ja ? null : (
        <p>
          {ebayLive && listings
            ? "No Buy It Now listings right now."
            : board.group === "featured" || board.group === "esp32"
              ? "Sometimes cheaper used or open-box."
              : "Often half the price used."}
        </p>
      )}
      <div className={catalogue.links}>
        <StoreLinkOut href={board.ebay.newest_url} sponsored={sponsored(board.ebay.newest_url)} event={event}>
          {found ? t.seeAll : ebayLive ? t.allListings : t.search}
        </StoreLinkOut>
      </div>
    </div>
  );
}

function buyLabel(link: { label: string; kind: string }, usedFirst: boolean, locale: Locale, domestic: boolean, unavailable: boolean): string {
  if (usedFirst) return locale === "ja" ? "eBay で中古を探す" : "Shop used on eBay";
  if (locale === "ja") {
    if (link.kind === "search") return `${link.label} で検索`;
    return `${storeLabelJa(link.label)} で見る${domestic ? "" : "（海外）"}`;
  }
  if (link.kind === "search") return `Find on ${link.label}`;
  return unavailable ? `View at ${link.label}` : `Buy at ${link.label}`;
}

/** The board price, and the estimate with cable and parts on its own line. */
function priceLines(board: StoreBoard, locale: Locale): [string, string | null] {
  if (locale === "ja") {
    const shop = japaneseSellersFor(board.device_id)[0];
    if (shop?.inStock) {
      const plan = buildPlanForDevice(board.device_id);
      const total = plan && japaneseShoppingList(plan).totalJpy;
      return [`${yen(shop.priceJpy)}（税込）`, total ? `必要部品を含む概算 ${yen(total)}（税込、送料別）` : null];
    }
    return [
      `本体 ${board.est_board_usd === null ? "価格未確認" : `約 ${formatUsd(board.est_board_usd)}`}`,
      board.est_total_usd === null ? null : `必要部品を含む概算 ${formatUsd(board.est_total_usd)}`,
    ];
  }
  const [price, total] = (boardAndTotalLabel(board.price_label, board.est_total_usd) ?? board.price_label).split(" · ");
  return [price.replace(/^Board /, ""), total ?? null];
}

function partSeller(seller: string | null, locale: Locale): string {
  if (!seller) return locale === "ja" ? "購入先" : "Buy";
  return locale === "ja" ? storeLabelJa(seller) : seller;
}

function listedAgo(iso: string | null): string | null {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return null;
  const hours = Math.max(0, (Date.now() - then) / 3_600_000);
  if (hours < 1) return "listed just now";
  if (hours < 24) return `listed ${Math.round(hours)}h ago`;
  const days = Math.round(hours / 24);
  return `listed ${days}d ago`;
}
