import {fireEvent, screen, waitFor, within} from '@testing-library/react';
import {renderApp} from '../test/render';

// The list shows the static fixtures until it uses the API: ZEN00001 and ZEN00002 open,
// ZEN00003 and ZEN00004 completed.

/** Opens a todo's quick actions menu, as the keyboard does (jsdom has no pointer events). */
async function openMenu(title: string) {
  fireEvent.keyDown(await screen.findByRole('button', {name: `More actions for ${title}`}), {
    key: 'Enter',
  });
  return screen.findByRole('menu');
}

test('a click on the row opens the detail', async () => {
  const router = renderApp('/');

  fireEvent.click(await screen.findByText(/Vestibulum pulvinar fermentum/));
  await waitFor(() => expect(router.state.location.pathname).toBe('/todos/ZEN00002'));
});

test.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])(
  'a click on the row with %s does not open the detail',
  async (modifier) => {
    const router = renderApp('/');

    fireEvent.click(await screen.findByText(/Vestibulum pulvinar fermentum/), {[modifier]: true});
    expect(router.state.location.pathname).toBe('/');
  }
);

test('a click that ends a text selection does not open the detail', async () => {
  const router = renderApp('/');
  const description = await screen.findByText(/Vestibulum pulvinar fermentum/);

  window.getSelection()?.selectAllChildren(description);
  fireEvent.click(description);
  expect(router.state.location.pathname).toBe('/');
  window.getSelection()?.removeAllRanges();
});

test('Edit in the quick actions opens the edit page, not the detail', async () => {
  const router = renderApp('/');

  const menu = await openMenu('Meeting with the contributors');
  // The menu is in a portal, but React bubbles the click to the row anyway.
  fireEvent.click(within(menu).getByRole('menuitem', {name: 'Edit'}));

  expect(await screen.findByRole('button', {name: /Save changes/})).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/todos/ZEN00001/edit');
});

test('Complete in the quick actions moves the todo to Completed, on top', async () => {
  renderApp('/');

  const menu = await openMenu('Work on the first book chapter');
  fireEvent.click(within(menu).getByRole('menuitem', {name: 'Complete'}));

  const completed = screen.getByRole('region', {name: 'Completed'});
  expect(within(completed).getAllByRole('link')[0]).toHaveTextContent(
    'Work on the first book chapter'
  );
});

test('Delete asks for confirmation first', async () => {
  const router = renderApp('/');

  let menu = await openMenu('Lunch with Eddie');
  fireEvent.click(within(menu).getByRole('menuitem', {name: 'Delete'}));
  let dialog = await screen.findByRole('alertdialog', {name: 'Delete the task?'});
  expect(dialog).toHaveAccessibleDescription(
    '“Lunch with Eddie” will be deleted. This cannot be undone.'
  );

  // Cancel keeps the todo, and focus goes back to its `⋮` button.
  fireEvent.click(within(dialog).getByRole('button', {name: 'Cancel'}));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(screen.getByRole('link', {name: 'Lunch with Eddie'})).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getByRole('button', {name: 'More actions for Lunch with Eddie'})).toHaveFocus()
  );

  // Confirming removes it, and the list stays on its page.
  menu = await openMenu('Lunch with Eddie');
  fireEvent.click(within(menu).getByRole('menuitem', {name: 'Delete'}));
  dialog = await screen.findByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', {name: 'Delete'}));

  await waitFor(() =>
    expect(screen.queryByRole('link', {name: 'Lunch with Eddie'})).not.toBeInTheDocument()
  );
  expect(router.state.location.pathname).toBe('/');
  // Its button is gone with it, so focus goes to the next row's.
  await waitFor(() =>
    expect(
      screen.getByRole('button', {name: 'More actions for Meeting with Isabelle'})
    ).toHaveFocus()
  );
});

/** Deletes a todo through its quick actions menu and the confirm dialog. */
async function deleteTodo(title: string) {
  const menu = await openMenu(title);
  fireEvent.click(within(menu).getByRole('menuitem', {name: 'Delete'}));
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', {name: 'Delete'}));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
}

test('after deleting the last row, focus goes to the previous one, then to "Add task"', async () => {
  renderApp('/');

  await deleteTodo('Meeting with Isabelle');
  await waitFor(() =>
    expect(screen.getByRole('button', {name: 'More actions for Lunch with Eddie'})).toHaveFocus()
  );

  await deleteTodo('Lunch with Eddie');
  await deleteTodo('Work on the first book chapter');
  await deleteTodo('Meeting with the contributors');
  await waitFor(() => expect(screen.getByRole('link', {name: /Add task/})).toHaveFocus());
});

test('the avatar menu logs out to the login page', async () => {
  const router = renderApp('/');

  const avatar = await screen.findByRole('button', {name: 'anette.black'});
  expect(avatar).toHaveTextContent('AB');
  fireEvent.keyDown(avatar, {key: 'Enter'});
  fireEvent.click(await screen.findByRole('menuitem', {name: 'Log out'}));

  await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
});
