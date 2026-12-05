import {useState, type ComponentProps} from 'react';
import {useTranslation} from 'react-i18next';
import {Field, controlClass, fieldControlProps, useFieldIds, type FieldOwnProps} from './Field';
import {cx, focusRing} from './styles';

type PasswordFieldProps = Omit<ComponentProps<'input'>, 'className' | 'required' | 'type'> &
  FieldOwnProps;

/**
 * A password field with a button that shows or hides the password, as the prototype's
 * password field and its `.eye` button. Our own, not Radix (ADR-017).
 */
export function PasswordField({label, error, required, id, ...props}: PasswordFieldProps) {
  const {t} = useTranslation();
  const {inputId, errorId} = useFieldIds(id);
  const [visible, setVisible] = useState(false);

  return (
    <Field label={label} error={error} required={required} inputId={inputId} errorId={errorId}>
      <input
        {...props}
        id={inputId}
        type={visible ? 'text' : 'password'}
        className={controlClass}
        {...fieldControlProps(errorId, error, required, props)}
      />
      <button
        type="button"
        aria-label={t(visible ? 'passwordField.hide' : 'passwordField.show')}
        onClick={() => setVisible(!visible)}
        className={cx('grid px-3 text-text-primary', focusRing)}
      >
        {visible ? <HideIcon /> : <ShowIcon />}
      </button>
    </Field>
  );
}

// The two icons are inlined from `src/assets/icons/icon-show.svg` and `icon-hide.svg`, so that
// they take the text color (`currentColor`); Vite imports an SVG file as a URL.

function ShowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.00008 2.66667C4.66675 2.66667 1.82008 4.74001 0.666748 7.66667C1.82008 10.5933 4.66675 12.6667 8.00008 12.6667C11.3334 12.6667 14.1801 10.5933 15.3334 7.66667C14.1801 4.74001 11.3334 2.66667 8.00008 2.66667ZM8.00008 11C6.16008 11 4.66675 9.50667 4.66675 7.66667C4.66675 5.82667 6.16008 4.33334 8.00008 4.33334C9.84008 4.33334 11.3334 5.82667 11.3334 7.66667C11.3334 9.50667 9.84008 11 8.00008 11ZM6.00008 7.66667C6.00008 6.56 6.89341 5.66667 8.00008 5.66667C9.10675 5.66667 10.0001 6.56 10.0001 7.66667C10.0001 8.77334 9.10675 9.66667 8.00008 9.66667C6.89341 9.66667 6.00008 8.77334 6.00008 7.66667Z"
        fill="currentColor"
      />
    </svg>
  );
}

function HideIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M1.34008 2.58L2.28008 1.63333L14.1001 13.4667L13.1601 14.4067L10.8734 12.12C9.98008 12.4667 9.01341 12.6667 8.00008 12.6667C4.66675 12.6667 1.82008 10.5933 0.666748 7.66667C1.18008 6.35333 2.04008 5.22 3.12675 4.36666L1.34008 2.58ZM11.3334 7.66666C11.3334 5.82666 9.84008 4.33333 8.00008 4.33333C7.66008 4.33333 7.33342 4.4 7.02008 4.49333L5.57341 3.04666C6.34008 2.8 7.15341 2.66666 8.00008 2.66666C11.3334 2.66666 14.1801 4.74 15.3334 7.66C14.8734 8.83333 14.1401 9.86 13.2134 10.68L11.1734 8.64C11.2667 8.33333 11.3334 8.00666 11.3334 7.66666ZM8.00008 11C6.16008 11 4.66675 9.50666 4.66675 7.66666C4.66675 7.15333 4.78675 6.66666 4.99341 6.24L6.04008 7.28666C6.02008 7.40666 6.00008 7.53333 6.00008 7.66666C6.00008 8.77333 6.89341 9.66666 8.00008 9.66666C8.13341 9.66666 8.25341 9.64666 8.38008 9.62L9.42675 10.6667C8.99341 10.88 8.51341 11 8.00008 11ZM9.98008 7.44666C9.88008 6.51333 9.14675 5.78666 8.22008 5.68666L9.98008 7.44666Z"
        fill="currentColor"
      />
    </svg>
  );
}
