import type {ComponentProps} from 'react';
import {cx, focusRing} from './styles';

// The circle of the prototype's `.chk` and `.chk.on`. Only one set of colors goes on an element:
// with both, the order of the rules in the generated CSS decides, not the order of the classes.
const circle = 'size-5 rounded-full border-[1.5px]';
const uncheckedColors = 'border-border-gray bg-fill-white';
const checkedColors = 'border-fill-brand bg-fill-brand';

// The tick of `.chk.on::after`, as an element: not every browser draws pseudo-elements on an
// `<input>`.
const tick =
  'pointer-events-none h-[9px] w-[5px] border-r-2 border-b-2 border-fill-white [transform:rotate(45deg)_translate(-1px,-1px)]';

type CheckboxProps = Omit<ComponentProps<'input'>, 'type'>;

/**
 * The round checkbox from the prototype's `.chk`: a native checkbox, so it works with a label,
 * the keyboard and screen readers. Give it a `<label>` or an `aria-label`. `className` goes to
 * the wrapper, for placing it.
 */
export function Checkbox({className, ...props}: CheckboxProps) {
  return (
    // Faded while it waits, as a disabled button (`disabled:opacity-50`), the tick included;
    // also with `aria-disabled`, which keeps the focus where `disabled` would drop it.
    <span
      className={cx(
        'grid size-5 shrink-0 place-items-center has-disabled:opacity-50 has-aria-disabled:opacity-50',
        className
      )}
    >
      <input
        type="checkbox"
        className={cx(
          // The `checked:` variants come after the plain colors in the CSS, so they win.
          'peer col-start-1 row-start-1 cursor-pointer appearance-none checked:border-fill-brand checked:bg-fill-brand disabled:cursor-default aria-disabled:cursor-default',
          circle,
          uncheckedColors,
          focusRing
        )}
        {...props}
      />
      <span
        aria-hidden="true"
        className={cx('col-start-1 row-start-1 hidden peer-checked:block', tick)}
      />
    </span>
  );
}

/**
 * The same round mark, only drawn: for a button whose text already says what it does, as the
 * detail's "Mark as completed" (the prototype's `.tog .chk`). Hidden from screen readers.
 */
export function CheckMark({checked}: {checked: boolean}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'grid shrink-0 place-items-center',
        circle,
        checked ? checkedColors : uncheckedColors
      )}
    >
      {checked && <span className={tick} />}
    </span>
  );
}
