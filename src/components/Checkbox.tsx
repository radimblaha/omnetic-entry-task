import type {ComponentProps} from 'react';
import {cx, focusRing} from './styles';

type CheckboxProps = Omit<ComponentProps<'input'>, 'type'>;

/**
 * The round checkbox from the prototype's `.chk`: a native checkbox, so it works with a label,
 * the keyboard and screen readers. Give it a `<label>` or an `aria-label`. `className` goes to
 * the wrapper, for placing it.
 */
export function Checkbox({className, ...props}: CheckboxProps) {
  return (
    <span className={cx('grid size-5 shrink-0 place-items-center', className)}>
      <input
        type="checkbox"
        className={cx(
          'peer col-start-1 row-start-1 size-5 cursor-pointer appearance-none rounded-full border-[1.5px] border-border-gray bg-fill-white checked:border-fill-brand checked:bg-fill-brand',
          focusRing
        )}
        {...props}
      />
      {/* The tick of `.chk.on::after`, as an element: not every browser draws pseudo-elements on an `<input>`. */}
      <span
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 hidden h-[9px] w-[5px] border-r-2 border-b-2 border-fill-white [transform:rotate(45deg)_translate(-1px,-1px)] peer-checked:block"
      />
    </span>
  );
}
