import type {ComponentProps} from 'react';
import {Field, controlClass, fieldControlProps, useFieldIds, type FieldOwnProps} from './Field';
import {cx} from './styles';

type TextAreaProps = Omit<ComponentProps<'textarea'>, 'className' | 'required'> & FieldOwnProps;

/** A labelled multi-line input with an error message under it, as the prototype's description. */
export function TextArea({label, error, hint, required, id, ...props}: TextAreaProps) {
  const ids = useFieldIds(id);

  return (
    <Field label={label} error={error} hint={hint} required={required} ids={ids}>
      <textarea
        {...props}
        id={ids.inputId}
        // `.inp textarea`: at least 96px high, resizable only vertically.
        className={cx(controlClass, 'min-h-24 resize-y')}
        {...fieldControlProps(ids, {error, hint, required}, props)}
      />
    </Field>
  );
}
