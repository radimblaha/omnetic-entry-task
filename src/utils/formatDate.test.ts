import {formatLongDate} from './formatDate';

// Dates are built from local date parts, so the tests pass in any time zone.
test.each([
  {date: new Date(2026, 11, 3), expected: '3 December 2026'},
  {date: new Date(2026, 0, 1), expected: '1 January 2026'},
  {date: new Date(2027, 1, 28, 23, 59), expected: '28 February 2027'},
])('formats as $expected', ({date, expected}) => {
  expect(formatLongDate(date)).toBe(expected);
});
