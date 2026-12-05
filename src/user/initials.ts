/**
 * The avatar's initials from a username (ADR-022): split it at `.`, `_` and `-`; one part gives
 * its first character, more parts the first character of the first and the last part. Upper case,
 * as in the prototype: `anette` → `A`, `anette.black` → `AB`, `anna-maria_von.black` → `AB`.
 */
export function initials(username: string): string {
  // Empty parts come from separators next to each other or at the ends; the username rules
  // (ADR-021) do not allow the ends, but the function should not return `undefined` for them.
  const parts = username.split(/[._-]/).filter((part) => part !== '');
  if (parts.length === 0) {
    return '';
  }
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}
