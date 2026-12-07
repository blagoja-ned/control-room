// Where to go after signing in. The page before the sign-in is carried in `?next=`, which anyone can write into a
// link, so only a path inside this site is followed; everything else goes to the Overview.

const PUBLIC_PAGES = ["/login", "/register"];

/** `raw` if it is a path of this site (not a sign-in page), else "/". */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || raw.length > 512) return "/";
  // One leading slash, then not a second slash or a backslash ("//host" and "/\host" leave the site in browsers);
  // no control characters (a browser drops tabs and newlines inside a URL, so "/\t/host" becomes "//host").
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return "/";
  // The same check by the browser's own parser: the result must stay on this origin.
  const base = "https://site.invalid";
  let parsed: URL;
  try {
    parsed = new URL(raw, base);
  } catch {
    return "/";
  }
  if (parsed.origin !== base) return "/";
  if (PUBLIC_PAGES.includes(parsed.pathname)) return "/";
  return parsed.pathname + parsed.search + parsed.hash;
}

/** The sign-in page's address that comes back to `here` (a path with its search) afterwards. */
export function loginPath(here: string): string {
  const next = safeNext(here);
  return next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
}
