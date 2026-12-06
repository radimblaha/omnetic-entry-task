// The rules of the new and the edit form (ADR-023, ADR-027). The backend checks the same rules
// and stays the authority; the messages are the backend's, word for word.
import type {TFunction} from 'i18next';
import {z} from 'zod';

/** One line: no line feed and no carriage return. */
const SINGLE_LINE = /^[^\r\n]*$/;

/**
 * A todo (ADR-023). Both fields are trimmed (`String.prototype.trim`, which also removes
 * no-break and other Unicode spaces, as the backend's `mb_trim` does). The title gets one
 * message, the first rule it breaks: empty, then a line break, then the length (`abort` stops its
 * checks at the first failure). An empty description becomes `null`, as the API stores it.
 * Lengths are counted in Unicode code points (Zod 4.6 does, `codePointLength` in its
 * `checks.js`), so an emoji is one character, as for the backend.
 */
export function createTodoSchema(t: TFunction) {
  return z.object({
    title: z
      .string()
      .trim()
      .min(1, {error: t('validation.mandatory'), abort: true})
      .regex(SINGLE_LINE, {error: t('validation.singleLine'), abort: true})
      .max(255, t('validation.titleTooLong')),
    description: z
      .string()
      .trim()
      .max(5000, t('validation.descriptionTooLong'))
      .transform((description) => (description === '' ? null : description)),
  });
}

/** What the form's fields hold. */
export type TodoFormValues = z.input<ReturnType<typeof createTodoSchema>>;
/** What the form sends, trimmed, with `null` for no description. */
export type TodoValues = z.output<ReturnType<typeof createTodoSchema>>;
