import type {ComponentProps} from 'react';
import {cx, focusRing} from './styles';

// The prototype's `.btn.primary`, `.btn.ghost` and `.btn.del`. `not-disabled:` rather than
// `enabled:`, because a link (see `buttonClassName`) is never `:enabled`.
const variants = {
  primary: 'bg-fill-brand text-text-white not-disabled:hover:bg-fill-brandHover',
  ghost: 'bg-fill-gray text-text-primary not-disabled:hover:bg-fill-grayHover',
  danger: 'bg-fill-gray text-text-danger not-disabled:hover:bg-fill-grayHover',
};

type ButtonStyle = {
  variant?: keyof typeof variants;
  /** The prototype's `.btn.block`: the full width of its container. */
  fullWidth?: boolean;
};

/**
 * The classes of a button, also for a link that looks like one: an action that opens another
 * page, such as "Add task" or "Edit", is a link, so it can be opened in a new tab too.
 */
export function buttonClassName({variant = 'primary', fullWidth = false}: ButtonStyle = {}) {
  return cx(
    'inline-flex items-center justify-center gap-2 rounded-button px-5 py-2.5 text-small font-alternative disabled:opacity-50 aria-disabled:cursor-default aria-disabled:opacity-50',
    variants[variant],
    fullWidth && 'w-full',
    focusRing
  );
}

type ButtonProps = ComponentProps<'button'> & ButtonStyle;

/**
 * A button as the prototype's `.btn`. It is `type="button"` unless told otherwise. A button that
 * must keep the focus while it waits gets `aria-disabled` and ignores clicks itself; it looks
 * the same as a disabled one.
 */
export function Button({variant, fullWidth, type = 'button', className, ...props}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(buttonClassName({variant, fullWidth}), className)}
      {...props}
    />
  );
}
