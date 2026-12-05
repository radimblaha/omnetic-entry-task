import type {ComponentProps} from 'react';
import {Field, controlClass, fieldControlProps, useFieldIds, type FieldOwnProps} from './Field';

type TextFieldProps = Omit<ComponentProps<'input'>, 'className' | 'required'> & FieldOwnProps;

/** A labelled one-line input with an error message under it, as the prototype's fields. */
export function TextField({label, error, hint, required, id, ...props}: TextFieldProps) {
  const ids = useFieldIds(id);

  return (
    <Field label={label} error={error} hint={hint} required={required} ids={ids}>
      <input
        {...props}
        id={ids.inputId}
        className={controlClass}
        {...fieldControlProps(ids, {error, hint, required}, props)}
      />
    </Field>
  );
}
