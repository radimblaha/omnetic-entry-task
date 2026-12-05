import type {ComponentProps} from 'react';
import {Field, controlClass, fieldControlProps, useFieldIds, type FieldOwnProps} from './Field';
import {cx} from './styles';

type TextAreaProps = Omit<ComponentProps<'textarea'>, 'className' | 'required'> & FieldOwnProps;

/** A labelled multi-line input with an error message under it, as the prototype's description. */
export function TextArea({label, error, required, id, ...props}: TextAreaProps) {
  const {inputId, errorId} = useFieldIds(id);

  return (
    <Field label={label} error={error} required={required} inputId={inputId} errorId={errorId}>
      <textarea
        {...props}
        id={inputId}
        // `.inp textarea`: at least 96px high, resizable only vertically.
        className={cx(controlClass, 'min-h-24 resize-y')}
        {...fieldControlProps(errorId, error, required, props)}
      />
    </Field>
  );
}
