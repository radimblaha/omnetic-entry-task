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

/** The page column, as the prototype's `.wrap`: 760px wide at most, centered. */
export const pageWrap = 'mx-auto max-w-[760px] px-4 pb-12';

/** A link in running text, as the prototype's `.sub a`: brand color, underlined on hover. */
export const textLink = cx(
  'rounded-sm font-alternative text-fill-brand hover:underline',
  focusRing
);

/** A page's `<h1>`, as the prototype's `h1`; a long word wraps instead of overflowing. */
export const pageHeading = 'min-w-0 text-heading-3 font-heading-1 wrap-anywhere';

/**
 * The prototype makes every `.btn` full width on narrow screens (`@media (max-width:480px)`),
 * except the one in the list's head; this is that rule for one button.
 */
export const fullWidthOnMobile = 'max-[480px]:w-full';

/**
 * A todo's key next to its title, as the prototype's `.key`, whose `font` shorthand also resets
 * the weight and the line height.
 */
export const todoKeyClass = 'font-mono text-tiny leading-[normal] font-base text-text-tertiary';

/** An error message in the prototype's `.hint` style: small, in the error color. */
export const errorText = 'text-caption text-text-danger';

/** Guidance or a notice in the hint style of the fields, in the secondary text color. */
export const hintText = 'text-caption text-text-secondary';
