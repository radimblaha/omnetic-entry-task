import {safeRedirect} from './redirect';

// jsdom's page is at http://localhost/.

test.each(['/todos/ZEN00001?x=1', '/todos/ZEN00001', '/new#top', '/'])('keeps %s', (target) => {
  expect(safeRedirect(target)).toBe(target);
});

test.each([
  ['a protocol-relative address', '//evil.example'],
  ['another origin', 'https://evil.example'],
  // The URL parser removes the tab, which makes it `//evil.example`.
  ['a tab after the slash', '/\t/evil.example'],
  ['a backslash, which the URL parser reads as a slash', '/\\evil.example'],
  // Dot segments are resolved away, which leaves a path starting with `//`: the browser would
  // read it as another host when it is used as an address again.
  ['a dot segment before `//`', '/.//evil.example'],
  ['a parent segment before `//`', '/..//evil.example'],
  ['an encoded dot segment before `//`', '/%2e//evil.example'],
  ['a script', 'javascript:alert(1)'],
  ['nothing', undefined],
  ['a number', 42],
])('goes to the list instead of %s', (_, target) => {
  expect(safeRedirect(target)).toBe('/');
});
