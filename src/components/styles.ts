/** Joins class names, skipping the falsy ones: `cx('a', isOn && 'b')`. */
export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

/**
 * The keyboard focus ring of buttons and the checkbox. The prototype has no focus style of its
 * own; ADR-017 asks for a visible one, so it uses the brand border color.
 */
export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-brand';
