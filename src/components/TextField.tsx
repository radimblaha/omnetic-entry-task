import type {ComponentProps} from 'react';
import {Field, controlClass, fieldControlProps, useFieldIds, type FieldOwnProps} from './Field';

type TextFieldProps = Omit<ComponentProps<'input'>, 'className' | 'required'> & FieldOwnProps;

/** A labelled one-line input with an error message under it, as the prototype's fields. */
export function TextField({label, error, required, id, ...props}: TextFieldProps) {
  const {inputId, errorId} = useFieldIds(id);

  return (
    <Field label={label} error={error} required={required} inputId={inputId} errorId={errorId}>
      <input
        {...props}
        id={inputId}
        className={controlClass}
        {...fieldControlProps(errorId, error, required, props)}
      />
    </Field>
  );
}
