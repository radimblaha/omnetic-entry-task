import type {ComponentProps} from 'react';
import {cx, focusRing} from './styles';

// The prototype's `.btn.primary`, `.btn.ghost` and `.btn.del`.
const variants = {
  primary: 'bg-fill-brand text-text-white enabled:hover:bg-fill-brandHover',
  ghost: 'bg-fill-gray text-text-primary enabled:hover:bg-fill-grayHover',
  danger: 'bg-fill-gray text-text-danger enabled:hover:bg-fill-grayHover',
};

type ButtonProps = ComponentProps<'button'> & {
  variant?: keyof typeof variants;
  /** The prototype's `.btn.block`: the full width of its container. */
  fullWidth?: boolean;
};

/** A button as the prototype's `.btn`. It is `type="button"` unless told otherwise. */
export function Button({
  variant = 'primary',
  fullWidth = false,
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-button px-5 py-2.5 text-small font-alternative disabled:opacity-50',
        variants[variant],
        fullWidth && 'w-full',
        focusRing,
        className
      )}
      {...props}
    />
  );
}
