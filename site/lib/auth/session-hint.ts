// Decides, before any Clerk code runs, whether this page load needs Clerk.
// Logged-out visitors (most traffic, and every crawler) never load it; it
// loads for people with a Clerk session, for Clerk's own redirect callbacks,
// and once someone asks to sign in.

/** sessionStorage key set when someone clicks Sign in, so a redirect-based
 * sign-in (OAuth, email link) can finish on the page it returns to. */
export const SIGN_IN_INTENT_KEY = "hackshop:clerk-sign-in";

/**
 * Clerk keeps `__client_uat` (or `__client_uat_<suffix>`) on the app domain:
 * "0" when signed out, the last sign-in time otherwise. Its middleware uses the
 * same cookie to decide whether a request may have a session.
 */
export function hasClerkSessionCookie(cookie: string): boolean {
  return cookie.split(";").some((part) => {
    const eq = part.indexOf("=");
    if (eq === -1) return false;
    const name = part.slice(0, eq).trim();
    if (name !== "__client_uat" && !name.startsWith("__client_uat_")) return false;
    const value = part.slice(eq + 1).trim();
    return value !== "" && value !== "0";
  });
}

/** Clerk redirect callbacks: `__clerk_*` query params or a `#/…` virtual route. */
export function hasClerkRedirectMarker(search: string, hash: string): boolean {
  return /[?&]__clerk_/.test(search) || hash.startsWith("#/") || hash.includes("__clerk_");
}

export function shouldLoadClerk(input: {
  cookie: string;
  search: string;
  hash: string;
  signInIntent: boolean;
}): boolean {
  return (
    input.signInIntent ||
    hasClerkSessionCookie(input.cookie) ||
    hasClerkRedirectMarker(input.search, input.hash)
  );
}
