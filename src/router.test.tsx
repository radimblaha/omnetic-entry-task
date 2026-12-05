import {screen} from '@testing-library/react';
import {renderApp} from './test/render';

// The headings and the todos come from the static fixtures until the pages use the API.
test.each([
  ['/login', 'It’s good to have you back!', 'Log in - Zentask'],
  ['/register', 'Create your account!', 'Register - Zentask'],
  ['/', 'Hello anette.black!', 'Tasks - Zentask'],
  ['/new', 'New task', 'New task - Zentask'],
  ['/todos/ZEN00001', 'Meeting with the contributors', 'Task ZEN00001 - Zentask'],
  ['/todos/ZEN00001/edit', 'Meeting with the contributors', 'Edit task ZEN00001 - Zentask'],
  ['/todos/ZEN99999', 'Page not found', 'Page not found - Zentask'],
  ['/no-such-page', 'Page not found', 'Page not found - Zentask'],
])('%s shows "%s" titled "%s"', async (path, heading, title) => {
  renderApp(path);
  expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent(heading);
  expect(document.title).toBe(title);
});
