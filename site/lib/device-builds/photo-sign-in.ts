export const PHOTO_FORM_ID = "built-this-form";

/** The public device path is the entire redirect. The current query string,
 * project context and private submission fields never enter the request. */
export function photoSignIn(id: string, locale: "en" | "ja") {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return null;
  const path = `${locale === "ja" ? "/ja" : ""}/devices/${id}`;
  const fragment = "#" + PHOTO_FORM_ID;
  let requested = false;
  let handled = false;
  return {
    redirect: path + fragment,
    // Modal sign-in can finish in place without changing the hash.
    request() { requested = true; },
    resume(pathname: string, hash: string, form: HTMLDetailsElement) {
      if (path !== pathname || (!requested && (handled || hash !== fragment))) return;
      requested = false;
      handled = true;
      form.open = true;
      form.querySelector("summary")?.focus({ preventScroll: true });
      form.scrollIntoView({ block: "start", behavior: "instant" });
    },
  };
}
