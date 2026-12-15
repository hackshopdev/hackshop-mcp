import type { ImgHTMLAttributes } from "react";

/**
 * An above-the-fold image that still loads eagerly on its own page, without
 * React adding a `<link rel="preload">` for it. React emits that hint for any
 * non-lazy <img> outside <picture>, and the hint also travels in the RSC
 * payload: when another page prefetches this route, the browser preloads an
 * image that page never shows. `display: contents` keeps layout unchanged.
 */
export function EagerImage({ alt, ...props }: ImgHTMLAttributes<HTMLImageElement> & { alt: string }) {
  return (
    <picture style={{ display: "contents" }}>
      <img alt={alt} {...props} />
    </picture>
  );
}
