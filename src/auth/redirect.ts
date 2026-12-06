/**
 * Where to go after login: `target` (the page that asked for a login, from the address) when it
 * is a page of this app, otherwise the list.
 *
 * A check for "starts with `/` and not `//`" is not enough: the URL parser removes tabs and line
 * breaks and reads a backslash as a slash, so `/\t/evil.example` or `/\evil.example` would open
 * another site. The target is therefore resolved as the browser would resolve it, and kept only
 * when its origin is ours.
 */
export function safeRedirect(target: unknown): string {
  if (typeof target !== 'string') {
    return '/';
  }
  const {origin} = window.location;
  let url: URL;
  try {
    url = new URL(target, origin);
  } catch {
    return '/';
  }
  if (url.origin !== origin) {
    return '/';
  }
  return url.pathname + url.search + url.hash;
}
