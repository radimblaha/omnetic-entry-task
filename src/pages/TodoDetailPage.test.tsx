import {fireEvent, screen, waitFor, within} from '@testing-library/react';
import {renderApp} from '../test/render';

// The detail shows the static fixtures until it uses the API.

test('shows the full description, or says there is none', async () => {
  renderApp('/todos/ZEN00004');

  expect(await screen.findByRole('heading', {name: 'Meeting with Isabelle'})).toBeInTheDocument();
  expect(screen.getByText('No description.')).toBeInTheDocument();
});

test('the toggle button says what it will do', async () => {
  renderApp('/todos/ZEN00001');

  fireEvent.click(await screen.findByRole('button', {name: 'Mark as completed'}));
  fireEvent.click(screen.getByRole('button', {name: 'Mark as incomplete'}));
  expect(screen.getByRole('button', {name: 'Mark as completed'})).toBeInTheDocument();
});

test('Edit opens the edit page', async () => {
  renderApp('/todos/ZEN00001');

  const edit = await screen.findByRole('link', {name: 'Edit'});
  expect(edit).toHaveAttribute('href', '/todos/ZEN00001/edit');
});

test('Delete asks first, then goes back to the list', async () => {
  const router = renderApp('/todos/ZEN00001');

  fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));
  const dialog = await screen.findByRole('alertdialog', {name: 'Delete the task?'});
  expect(router.state.location.pathname).toBe('/todos/ZEN00001');

  fireEvent.click(within(dialog).getByRole('button', {name: 'Delete'}));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});
