import {render, screen} from '@testing-library/react';
import {QueryClient} from '@tanstack/react-query';
import {RouterProvider, createMemoryHistory} from '@tanstack/react-router';
import './i18n/i18n';
import {createAppRouter} from './router';

function renderAt(path: string) {
  const router = createAppRouter(
    {queryClient: new QueryClient()},
    createMemoryHistory({initialEntries: [path]})
  );
  render(<RouterProvider router={router} />);
}

test.each([
  ['/login', 'Log in'],
  ['/register', 'Register'],
  ['/', 'Tasks'],
  ['/new', 'New task'],
  ['/todos/ZEN00001', 'Task ZEN00001'],
  ['/todos/ZEN00001/edit', 'Edit task ZEN00001'],
  ['/no-such-page', 'Page not found'],
])('%s shows the page "%s"', async (path, heading) => {
  renderAt(path);
  expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent(heading);
});

test('a page sets the document title', async () => {
  renderAt('/login');
  await screen.findByRole('heading', {level: 1});
  expect(document.title).toBe('Log in - Zentask');
});
