import type {ComponentProps} from 'react';
import {cx} from './styles';

/** A white panel as the prototype's `.card`, with less padding on narrow screens. */
export function Card({className, ...props}: ComponentProps<'div'>) {
  return (
    <div
      className={cx('rounded-card bg-fill-white p-6 shadow-card max-[480px]:p-4', className)}
      {...props}
    />
  );
}
