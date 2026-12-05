import {getFieldErrors, parseProblem, pointerToField} from './problem';

describe('pointerToField', () => {
  test.each([
    ['#/username', 'username'],
    ['/username', 'username'],
    ['#/profile/color', 'profile.color'],
    ['#/a~1b', 'a/b'],
    ['#/a~0b', 'a~b'],
    // `~01` is `~1` after decoding, not `/`: `~1` is decoded first (RFC 6901).
    ['#/a~01', 'a~1'],
    ['#/caf%C3%A9', 'café'],
  ])('%s is the field "%s"', (pointer, field) => {
    expect(pointerToField(pointer)).toBe(field);
  });

  test.each(['#', '', 'username', '#username', '#/%E0%A4%A'])('"%s" is not a field', (pointer) => {
    expect(pointerToField(pointer)).toBeNull();
  });
});

describe('parseProblem', () => {
  test('reads a validation problem', () => {
    const body = {
      type: 'about:blank',
      title: 'Unprocessable Content',
      status: 422,
      detail: 'The request is not valid.',
      errors: [{detail: 'This username is taken.', pointer: '#/username'}],
    };

    expect(parseProblem(body, 422)).toEqual(body);
  });

  test('takes the status from the response, not the body', () => {
    expect(parseProblem({status: 200, title: 'Not Found'}, 404).status).toBe(404);
  });

  test('falls back to the status text when the body is not a problem', () => {
    expect(parseProblem(null, 502, 'Bad Gateway')).toEqual({
      type: 'about:blank',
      title: 'Bad Gateway',
      status: 502,
    });
  });

  test('ignores members of the wrong type', () => {
    const problem = parseProblem(
      {
        type: 42,
        title: ['Conflict'],
        detail: {},
        errors: [{detail: 'ok', pointer: '#/title'}, {detail: 1, pointer: '#/x'}, 'invalid'],
      },
      409,
      'Conflict'
    );

    expect(problem).toEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      errors: [{detail: 'ok', pointer: '#/title'}],
    });
  });
});

describe('getFieldErrors', () => {
  test('maps each pointer to its field and keeps the first message of a field', () => {
    const problem = parseProblem(
      {
        title: 'Unprocessable Content',
        errors: [
          {detail: 'This value should not be blank.', pointer: '#/title'},
          {detail: 'This value is too long.', pointer: '#/title'},
          {detail: 'This value is too long.', pointer: '#/description'},
          {detail: 'The body is not valid.', pointer: '#'},
        ],
      },
      422
    );

    expect(getFieldErrors(problem)).toEqual({
      title: 'This value should not be blank.',
      description: 'This value is too long.',
    });
  });

  test('is empty for a problem without field errors', () => {
    expect(getFieldErrors(parseProblem({title: 'Not Found'}, 404))).toEqual({});
  });
});
