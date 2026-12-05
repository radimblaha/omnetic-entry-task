import {useId, type AriaAttributes, type ReactNode} from 'react';
import {cx} from './styles';

/** The props every field takes on top of its native element's. */
export type FieldOwnProps = {
  label: string;
  /** The message under the field, as the prototype's "The field is mandatory". */
  error?: string;
  /**
   * Shows the red `*` before the label and sets `aria-required`. It does not set the native
   * `required`, so the browser's own validation stays out of the way of the form's (ADR-027).
   */
  required?: boolean;
};

/** The control's `id` (given or generated) and the `id` of its error message. */
export function useFieldIds(id?: string) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return {inputId, errorId: `${inputId}-error`};
}

type ControlAria = Pick<AriaAttributes, 'aria-required' | 'aria-invalid' | 'aria-describedby'>;

/**
 * The accessibility attributes of a field's control: required, invalid and its error. They are
 * merged with the ones the caller gave (`given`), which would otherwise be lost, as the field
 * spreads these after its other props.
 */
export function fieldControlProps(
  errorId: string,
  error?: string,
  required?: boolean,
  given: ControlAria = {}
) {
  return {
    'aria-required': required || given['aria-required'],
    'aria-invalid': error ? true : given['aria-invalid'],
    'aria-describedby':
      [error && errorId, given['aria-describedby']].filter(Boolean).join(' ') || undefined,
  };
}

// The prototype's `.inp input, .inp textarea`.
export const controlClass =
  'min-w-0 flex-1 bg-transparent px-3 py-2.5 text-small text-text-primary outline-none';

type FieldProps = FieldOwnProps & {
  inputId: string;
  errorId: string;
  children: ReactNode;
};

/**
 * The frame shared by the text fields: the label, the bordered box around the control and the
 * error under it. Follows the prototype's `.field`, `label`, `.inp`, `.err .inp` and `.hint`.
 * The box takes the brand color while the control has focus, as `.inp:focus-within`.
 */
export function Field({label, error, required, inputId, errorId, children}: FieldProps) {
  return (
    <div className="mb-4">
      <label htmlFor={inputId} className="mb-1 block text-caption">
        {/* Hidden from screen readers, which announce `aria-required` instead. */}
        {required && (
          <span aria-hidden="true" className="text-text-danger">
            *{' '}
          </span>
        )}
        {label}
      </label>
      <div
        className={cx(
          'flex items-center rounded-input border bg-fill-white',
          error ? 'border-border-danger' : 'border-border-gray focus-within:border-border-brand'
        )}
      >
        {children}
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-caption text-text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
