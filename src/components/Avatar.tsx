import type {ComponentProps} from 'react';
import {cx} from './styles';

/** A circle with the given text, the user's initials, as the prototype's `.avatar`. */
export function Avatar({className, ...props}: ComponentProps<'span'>) {
  return (
    <span
      className={cx(
        'grid size-6 shrink-0 place-items-center rounded-full bg-avatar text-tiny font-alternative text-text-white',
        className
      )}
      {...props}
    />
  );
}
