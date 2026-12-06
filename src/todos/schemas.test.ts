import i18n from '../i18n/i18n';
import {createTodoSchema} from './schemas';

// The todo rules of ADR-023, with the cases and messages of the backend's
// `backend/tests/Api/TodoCreateTest.php` (its field error data provider). Keep the two in sync.
// Lengths count Unicode code points, as the backend does.

const MANDATORY = 'The field is mandatory';
const SINGLE_LINE = 'Use a single line.';
const TITLE_TOO_LONG = 'Use at most 255 characters.';
const DESCRIPTION_TOO_LONG = 'Use at most 5,000 characters.';

const schema = createTodoSchema(i18n.t);

/** The messages for `field`, in order; the form shows one message per field. */
function messages(values: {title: string; description: string}, field: string) {
  const result = schema.safeParse(values);
  return result.success
    ? []
    : result.error.issues.filter((issue) => issue.path[0] === field).map((issue) => issue.message);
}

describe('title', () => {
  test.each([
    ['empty', '', MANDATORY],
    ['only spaces', '   ', MANDATORY],
    ['only no-break and ideographic spaces', ' 　', MANDATORY],
    ['with a line break', 'a\nb', SINGLE_LINE],
    ['with a carriage return', 'a\rb', SINGLE_LINE],
    ['256 characters', 'a'.repeat(256), TITLE_TOO_LONG],
    ['256 emoji', '😀'.repeat(256), TITLE_TOO_LONG],
    // One message: the line break comes before the length.
    ['256 characters with a line break', `${'a'.repeat(128)}\n${'a'.repeat(127)}`, SINGLE_LINE],
  ])('%s is refused with exactly one message: %s', (_, title, message) => {
    expect(messages({title, description: ''}, 'title')).toEqual([message]);
  });

  test.each([
    ['255 characters', 'a'.repeat(255)],
    ['255 emoji', '😀'.repeat(255)],
    ['255 characters between spaces', ` ${'a'.repeat(255)} `],
    ['a line break at the end, trimmed', 'Call the printer\n'],
  ])('%s is accepted', (_, title) => {
    expect(messages({title, description: ''}, 'title')).toEqual([]);
  });

  test('is trimmed', () => {
    expect(schema.parse({title: '  Call the printer  ', description: ''}).title).toBe(
      'Call the printer'
    );
  });
});

describe('description', () => {
  test.each([
    ['5,001 characters', 'a'.repeat(5001)],
    ['5,001 emoji', '😀'.repeat(5001)],
  ])('%s is refused', (_, description) => {
    expect(messages({title: 'a', description}, 'description')).toEqual([DESCRIPTION_TOO_LONG]);
  });

  test.each([
    ['5,000 characters', 'a'.repeat(5000)],
    ['5,000 emoji', '😀'.repeat(5000)],
    ['line breaks', 'First line\nSecond line\r\nThird line'],
  ])('%s is accepted', (_, description) => {
    expect(messages({title: 'a', description}, 'description')).toEqual([]);
  });

  test('is trimmed, and empty becomes null', () => {
    expect(schema.parse({title: 'a', description: '  Ask about the paper.\n'}).description).toBe(
      'Ask about the paper.'
    );
    expect(schema.parse({title: 'a', description: ''}).description).toBeNull();
    expect(schema.parse({title: 'a', description: ' \n '}).description).toBeNull();
  });
});
