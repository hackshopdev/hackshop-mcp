import Link from "next/link";
import type { DeviceLocale, DeviceReference, SpecRow } from "@/lib/device-reference";
import { jsonForScript } from "@/lib/seo-schema";
import styles from "./device-reference.module.css";
import { EagerImage } from "@/components/renders/EagerImage";
import { renderCredit } from "@/lib/render-credits";

// Static reference sections of a device page. Server-rendered from
// lib/device-reference.ts: no client JavaScript.

type Props = { reference: DeviceReference; locale: DeviceLocale };

export function DeviceJsonLd({ reference }: { reference: DeviceReference }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(reference.jsonLd) }} />;
}

/** Category, chip and estimated price, when the catalog has them. */
export function DeviceFacts({ reference }: { reference: DeviceReference }) {
  return <p className={styles.facts}>{reference.facts.join(" · ")}</p>;
}

/**
 * The device's render as the page's main image. The image is not a link: the
 * caption's text link is the one way to the gallery. Renders nothing when there is no image.
 */
export function DeviceFigure({ reference, locale }: Props) {
  const { image, galleryHref, modelHref } = reference;
  if (!image) return null;
  const ja = locale === "ja";
  const credit = renderCredit(reference.device.id);
  return <figure className={styles.figure}>
    <EagerImage src={image.src} width={image.width} height={image.height} alt={image.alt}
      loading="eager" fetchPriority="high" decoding="async" />
    <figcaption>
      {image.caption && <span lang={image.caption.lang === locale ? undefined : image.caption.lang}>{image.caption.text}</span>}
      {credit && <a href={credit.href} rel="license noopener">{credit.text[locale]}</a>}
      <span className={styles.figureLinks}>
        <a href={galleryHref}>{ja ? "ギャラリーでこの機種を見る" : "Inspect this device in the gallery"} ↗</a>
        {modelHref && <Link href={modelHref}>{ja ? "分解できる 3D モデルを開く" : "Open the exploded 3D model"}</Link>}
      </span>
    </figcaption>
  </figure>;
}

function Value({ row, sourceLabel }: { row: SpecRow; sourceLabel: string }) {
  return <dd>
    <span lang={row.valueLang}>{row.value}</span>
    {row.href && <> <a href={row.href}>{sourceLabel}</a></>}
    {row.hint && <small>{row.hint}</small>}
  </dd>;
}

export function DeviceSpecs({ reference, locale }: Props) {
  const { specs, sources, device } = reference;
  if (specs.length === 0) return null;
  const ja = locale === "ja";
  return <section id="specs" className={styles.section} aria-labelledby="device-specs-title">
    <h2 id="device-specs-title">{ja ? `${device.name} の仕様` : `${device.name} specifications`}</h2>
    <p className={styles.lede}>{ja
      ? "Hackshop のカタログに記録のある項目だけを掲載しています。記録のない項目は表示していません。"
      : "Only what the Hackshop catalog records for this device. Fields without data are left out."}</p>
    <div className={styles.groups}>
      {specs.map(group => <div key={group.id} className={styles.group}>
        <h3>{group.title}</h3>
        <dl>{group.rows.map(row => <div key={row.id}>
          <dt>{row.label}</dt>
          <Value row={row} sourceLabel={ja ? "出典" : "Source"} />
        </div>)}</dl>
      </div>)}
    </div>
    {sources.length > 0 && <div className={styles.sources}>
      <h3>{ja ? "出典と参考資料" : "Sources"}</h3>
      {ja && <p className={styles.lede}>リンク先の多くは英語の資料です。</p>}
      <ul>{sources.map(source => <li key={source.url}>
        <span>{source.kindLabel}</span> <a href={source.url} data-shop-device={source.kind === "seller" ? device.id : undefined}>{source.label}</a>
      </li>)}</ul>
    </div>}
  </section>;
}

export function DeviceRelated({ reference, locale }: Props) {
  const { device } = reference;
  // Library examples are in the "how it has been used" section (components/device-uses).
  const related = reference.related.filter(link => link.kind !== "reverse-engineering");
  if (related.length === 0) return null;
  const ja = locale === "ja";
  return <section id="on-hackshop" className={styles.section} aria-labelledby="device-related-title">
    <h2 id="device-related-title">{ja ? `Hackshop で ${device.name} を活用する` : `What you can do with the ${device.name} on Hackshop`}</h2>
    <ul className={styles.related}>{related.map(link => <li key={link.href}>
      <span>{link.kindLabel}</span>
      <Link href={link.href} prefetch={false}>{link.title}</Link>
      <p>{link.description}</p>
    </li>)}</ul>
  </section>;
}
