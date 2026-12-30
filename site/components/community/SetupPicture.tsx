import type { SetupBuild } from "@/lib/community/builds";
import { SETUP_PICTURES } from "@/lib/community/setup-pictures";
import { setupTile } from "@/lib/tile-media";
import type { Locale } from "@/lib/ui/nav";
import lead from "@/components/editorial/article-pictures.module.css";

const COPY = {
  en: { render: "3D render, not a photo.", shape: "Shape from the published design files by" },
  ja: { render: "3Dレンダリング画像です。", shape: "形状は公開されている設計データをもとにしています：" },
};

/** The large picture beside a setup page's title, with credit where the maker's drawings were used. */
export function SetupPicture({ build, locale }: { build: SetupBuild; locale: Locale }) {
  const tile = setupTile(build.id);
  const about = SETUP_PICTURES[build.id];
  if (!tile || !about) return null;
  const t = COPY[locale];
  return (
    <figure className={lead.lead}>
      <img src={tile.src} srcSet={tile.srcSet} sizes="(max-width: 900px) 94vw, 440px" width={tile.width} height={tile.height}
        alt={about.alt[locale]} fetchPriority="high" decoding="async" />
      <figcaption>
        {t.render}
        {about.shape && <>{" "}{t.shape} <a href={about.shape.url} rel="noopener">{about.shape.by}</a>{` (${about.shape.licence})`}{locale === "en" && "."}</>}
      </figcaption>
    </figure>
  );
}

/** The picture at the top of a setup's card. The card's title says what it is, so it has no alt text. */
export function SetupThumb({ id, className }: { id: string; className: string }) {
  const tile = setupTile(id);
  return tile ? <img className={className} src={tile.src} srcSet={tile.srcSet} sizes="(max-width: 700px) 92vw, 380px"
    width={tile.width} height={tile.height} alt="" loading="lazy" decoding="async" /> : null;
}
