// British English gives the prototype's day-month order, "3 December 2026"; the prototype formats
// it with `toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'})`.
const longDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** A date as the list shows it under the greeting: "3 December 2026", in the local time zone. */
export function formatLongDate(date: Date): string {
  return longDate.format(date);
}
