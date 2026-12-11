import index from "./tile-media.json";

const renders: Record<string, number[]> = index.renders;
const photos = new Set(index.photos);

export function originalTile(id: string) {
  if (id === "geekmagic-smalltv-ultra") {
    return { src: "/bench/signal/poster.webp", srcSet: undefined, width: 1920, height: 1080 };
  }
  if (!Object.hasOwn(renders, id)) return undefined;
  const [width, heroWidth] = renders[id];
  const base = "/renders/" + id;
  const src = base + "/poster.webp";
  return { src, srcSet: `${src} ${width}w, ${base}/hero.webp ${heroWidth}w`, width, height: width * 3 / 4 };
}

export function tileHasPhoto(id: string) { return photos.has(id); }
