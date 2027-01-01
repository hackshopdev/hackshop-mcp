import { JAPANESE_STARTER_SLUG } from "../kits/editions";

/** Only named sections in the shared public guides survive a change of language.
 * A pasted URL, query string or private document fragment must not cross routes. */
export function sharedFragment(path: string, hash: string, hasSection: (id: string) => boolean) {
  if (path.replace(/^\/ja\//, "/") === "/kits/" + JAPANESE_STARTER_SLUG) {
    return /^#kit-(?:what|how|parts|steps|wiring|diagram|agent|software|safety|tips)$/.test(hash)
      && hasSection(hash.slice(1)) ? hash : "";
  }
  if (/^\/(?:ja\/)?lessons\/[a-z-]+$/.test(path)) {
    return (hash === "#on-hardware" || hash === "#practice") && hasSection(hash.slice(1)) ? hash : "";
  }
  if (!/^\/(?:ja\/)?(?:templates|use-cases\/[a-z-]+|community\/builds\/[a-z0-9-]+|guides\/[a-z0-9-]+|body|muse)$/.test(path)) return "";
  if (!/^#[a-z][a-z0-9-]{0,85}$/.test(hash)) return "";
  return hasSection(hash.slice(1)) ? hash : "";
}
