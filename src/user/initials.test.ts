import {initials} from './initials';

test.each([
  // One part: its first character.
  ['anette', 'A'],
  ['a', 'A'],
  // Two parts, split at each of the three separators.
  ['anette.black', 'AB'],
  ['anette_black', 'AB'],
  ['anette-black', 'AB'],
  // More parts: the first and the last one.
  ['anna-maria_von.black', 'AB'],
  // Digits count as characters.
  ['r2.d2', 'RD'],
  ['007', '0'],
  ['agent.007', 'A0'],
  // Separators next to each other or at the ends leave empty parts, which are skipped.
  ['anette..black', 'AB'],
  ['.anette', 'A'],
  ['anette.', 'A'],
])('%s → %s', (username, expected) => {
  expect(initials(username)).toBe(expected);
});

test('returns an empty string when there is nothing to take', () => {
  expect(initials('')).toBe('');
  expect(initials('._-')).toBe('');
});
