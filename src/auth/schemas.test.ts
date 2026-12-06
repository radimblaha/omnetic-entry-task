import i18n from '../i18n/i18n';
import {createLoginSchema, createRegisterSchema} from './schemas';

// The registration rules of ADR-021, with the same cases and messages as the backend's
// `backend/tests/Api/RegisterTest.php` (`testAnInvalidUsernameIsAFieldError` and its password
// data provider). Keep the two tables in sync.

const MANDATORY = 'The field is mandatory';
const USERNAME_LENGTH = 'Use 3 to 32 characters.';
const USERNAME_CHARACTERS =
  'Use only lowercase letters a–z, digits and . _ -, starting and ending with a letter or digit.';
const PASSWORD_TOO_SHORT = 'Use at least 15 characters.';
const PASSWORD_TOO_LONG = 'Use at most 128 characters.';

const VALID_USERNAME = 'anna.b';
const VALID_PASSWORD = 'correct horse battery';

const registerSchema = createRegisterSchema(i18n.t);

/** The messages for `field`, in order; the form shows one message per field. */
function messages(values: {username: string; password: string}, field: string) {
  const result = registerSchema.safeParse(values);
  return result.success
    ? []
    : result.error.issues.filter((issue) => issue.path[0] === field).map((issue) => issue.message);
}

describe('registration, username', () => {
  test.each([
    ['', MANDATORY],
    ['   ', MANDATORY],
    ['ab', USERNAME_LENGTH],
    ['a'.repeat(33), USERNAME_LENGTH],
    ['Anna', USERNAME_CHARACTERS],
    ['anna b', USERNAME_CHARACTERS],
    ['.anna', USERNAME_CHARACTERS],
    ['anna-', USERNAME_CHARACTERS],
    ['añna', USERNAME_CHARACTERS],
  ])('%j is refused with exactly one message: %s', (username, message) => {
    expect(messages({username, password: VALID_PASSWORD}, 'username')).toEqual([message]);
  });

  test.each(['abc', 'a'.repeat(32), 'anna.b', 'a_b-c.9', '007'])('%j is accepted', (username) => {
    expect(messages({username, password: VALID_PASSWORD}, 'username')).toEqual([]);
  });

  test('is trimmed', () => {
    expect(registerSchema.parse({username: '  anna.b  ', password: VALID_PASSWORD})).toEqual({
      username: 'anna.b',
      password: VALID_PASSWORD,
    });
  });
});

describe('registration, password (Unicode code points, after NFC)', () => {
  test.each([
    ['empty', '', MANDATORY],
    ['14 ASCII characters', 'a'.repeat(14), PASSWORD_TOO_SHORT],
    ['14 emoji', '😀'.repeat(14), PASSWORD_TOO_SHORT],
    ['129 code points', 'a'.repeat(128) + '😀', PASSWORD_TOO_LONG],
    // 16 code points as typed (NFD), 8 after NFC: counted after normalizing.
    ['8 accented letters in NFD', 'e\u0301'.repeat(8), PASSWORD_TOO_SHORT],
  ])('%s is refused with exactly one message: %s', (_, password, message) => {
    expect(messages({username: VALID_USERNAME, password}, 'password')).toEqual([message]);
  });

  test.each([
    ['15 emoji', '😀'.repeat(15)],
    ['128 code points', 'a'.repeat(127) + '😀'],
    ['15 spaces (not trimmed)', ' '.repeat(15)],
  ])('%s is accepted', (_, password) => {
    expect(messages({username: VALID_USERNAME, password}, 'password')).toEqual([]);
  });

  test('is normalized to NFC and not trimmed', () => {
    const typed = ` ${'e\u0301'.repeat(15)} `;
    expect(registerSchema.parse({username: VALID_USERNAME, password: typed}).password).toBe(
      ` ${'\u00e9'.repeat(15)} `
    );
  });
});

describe('login', () => {
  const loginSchema = createLoginSchema(i18n.t);

  test('needs both fields, and checks nothing else', () => {
    const result = loginSchema.safeParse({username: ' ', password: ''});
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
      ['username', MANDATORY],
      ['password', MANDATORY],
    ]);
    expect(loginSchema.safeParse({username: 'A', password: 'x'}).success).toBe(true);
  });
});
