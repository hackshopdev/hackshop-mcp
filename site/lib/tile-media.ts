import index from "./tile-media.json";

const renders: Record<string, number[]> = index.renders;
const teardowns: Record<string, number[]> = index.teardowns;
const setups: Record<string, number[]> = index.setups;
const photos = new Set(index.photos);

export function originalTile(id: string) { return tile("/renders/", renders, id); }

/** The picture of a teardown whose device is not in the hardware catalogue, by teardown slug. */
export function teardownTile(slug: string) { return tile("/teardowns/", teardowns, slug); }

/** The picture of a full setup in community-builds.json, by its id. */
export function setupTile(id: string) { return tile("/setups/", setups, id); }

function tile(folder: string, sizes: Record<string, number[]>, id: string) {
  if (!Object.hasOwn(sizes, id)) return undefined;
  const [width, heroWidth] = sizes[id];
  const base = folder + id;
  const src = base + "/poster.webp";
  return { src, srcSet: `${src} ${width}w, ${base}/hero.webp ${heroWidth}w`, width, height: width * 3 / 4 };
}

export function tileHasPhoto(id: string) { return photos.has(id); }
