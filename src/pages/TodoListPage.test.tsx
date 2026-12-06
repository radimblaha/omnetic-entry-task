import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import type {Todo} from '../api/types';
import {
  loggedOut,
  networkFailure,
  problem,
  requestsTo,
  type MockResponse,
  type MockRoute,
} from '../test/apiMock';
import {findToast, renderApp} from '../test/render';
import {aTodo, completed, prototypeTodos, todoBackend} from '../test/todos';

// The list from the fake API, with the prototype's todos unless a test says otherwise:
// ZEN00001 and ZEN00002 open, ZEN00003 and ZEN00004 completed.

/** The list page against a fake API with `todos`; resolves once the list is shown. */
async function renderList(todos: Todo[] = prototypeTodos) {
  const backend = todoBackend(todos);
  const router = renderApp('/', {api: backend.routes});
  await screen.findByRole('heading', {level: 1, name: 'Hello anette.black!'});
  return {router, ...backend};
}

/** Opens a todo's quick actions menu, as the keyboard does (jsdom has no pointer events). */
async function openMenu(title: string) {
  fireEvent.keyDown(await screen.findByRole('button', {name: `More actions for ${title}`}), {
    key: 'Enter',
  });
  return screen.findByRole('menu');
}

/** The todo titles in one section, top to bottom. */
function titlesIn(section: string) {
  const region = screen.getByRole('region', {name: section});
  return within(region)
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('link').textContent);
}

/** A promise the test resolves when it wants the API to answer. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return {promise, resolve};
}

describe('loading', () => {
  test('shows "Loading…" in the card while the todos load', async () => {
    renderApp('/', {
      api: {...todoBackend([]).routes, 'GET /api/todos': () => new Promise(() => {})},
    });

    expect(await screen.findByRole('status', {}, {timeout: 3000})).toHaveTextContent('Loading…');
  });

  test('shows the todos from the API, grouped and ordered', async () => {
    await renderList();

    expect(titlesIn('To-do')).toEqual([
      'Meeting with the contributors',
      'Work on the first book chapter',
    ]);
    expect(titlesIn('Completed')).toEqual(['Lunch with Eddie', 'Meeting with Isabelle']);
    expect(requestsTo('GET /api/todos')).toHaveLength(1);
  });

  test('invites a user without todos to add one', async () => {
    await renderList([]);

    expect(screen.getByText('A fresh start!')).toBeInTheDocument();
  });

  test('praises a user whose todos are all completed', async () => {
    await renderList(prototypeTodos.filter((todo) => todo.completed));

    expect(screen.getByText('You are amazing!')).toBeInTheDocument();
  });

  describe('when the todos cannot be loaded', () => {
    // React and the router log the error that the page then shows.
    beforeEach(() => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      jest.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => jest.restoreAllMocks());

    test.each<[string, MockRoute, string]>([
      [
        'a network failure',
        networkFailure,
        "We couldn't reach Zentask. Check your connection and try again.",
      ],
      [
        'a server error',
        {status: 500, body: problem(500)},
        'Something went wrong. Please try again.',
      ],
    ])(
      '%s shows a toast and the same text in the card, without a retry button',
      async (_, answer, message) => {
        renderApp('/', {api: {...todoBackend([]).routes, 'GET /api/todos': answer}});

        expect(await findToast()).toHaveTextContent(message);
        // The card in the page, under the top bar, says the same.
        const main = screen.getByRole('main');
        expect(within(main).getByText(message)).toBeInTheDocument();
        expect(within(main).queryByRole('button')).not.toBeInTheDocument();
        // The top bar stays, so the user can still log out.
        expect(screen.getByRole('button', {name: 'anette.black'})).toBeInTheDocument();
      }
    );

    test('a 401 opens the login page, without a toast', async () => {
      const api = {...todoBackend([]).routes};
      api['GET /api/todos'] = () => {
        Object.assign(api, loggedOut);
        return {status: 401, body: problem(401)};
      };
      const router = renderApp('/', {api});

      await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
      expect(await screen.findByRole('status')).toHaveTextContent('logged out');
      expect(screen.queryByRole('region', {name: /^Notifications/})).not.toHaveTextContent(
        /went wrong|reach/
      );
    });
  });
});

describe('opening a todo', () => {
  test('a click on the row opens the detail', async () => {
    const {router} = await renderList();

    fireEvent.click(screen.getByText(/Vestibulum pulvinar fermentum/));
    await waitFor(() => expect(router.state.location.pathname).toBe('/todos/ZEN00002'));
  });

  test.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])(
    'a click on the row with %s does not open the detail',
    async (modifier) => {
      const {router} = await renderList();

      fireEvent.click(screen.getByText(/Vestibulum pulvinar fermentum/), {[modifier]: true});
      expect(router.state.location.pathname).toBe('/');
    }
  );

  test('a click that ends a text selection does not open the detail', async () => {
    const {router} = await renderList();
    const description = screen.getByText(/Vestibulum pulvinar fermentum/);

    window.getSelection()?.selectAllChildren(description);
    fireEvent.click(description);
    expect(router.state.location.pathname).toBe('/');
    window.getSelection()?.removeAllRanges();
  });

  test('Edit in the quick actions opens the edit page, not the detail', async () => {
    const {router} = await renderList();

    const menu = await openMenu('Meeting with the contributors');
    // The menu is in a portal, but React bubbles the click to the row anyway.
    fireEvent.click(within(menu).getByRole('menuitem', {name: 'Edit'}));

    expect(await screen.findByRole('button', {name: /Save changes/})).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/todos/ZEN00001/edit');
  });
});

describe('completing', () => {
  test('the checkbox completes the todo through the API, and it moves to Completed, on top', async () => {
    await renderList();

    fireEvent.click(
      screen.getByRole('checkbox', {name: 'Complete Work on the first book chapter'})
    );

    await waitFor(() => expect(titlesIn('Completed')[0]).toBe('Work on the first book chapter'));
    expect(requestsTo('PATCH /api/todos/ZEN00002')).toEqual([{body: {completed: true}}]);
    expect(titlesIn('To-do')).toEqual(['Meeting with the contributors']);
  });

  test('Complete in the quick actions does the same', async () => {
    await renderList();

    const menu = await openMenu('Work on the first book chapter');
    fireEvent.click(within(menu).getByRole('menuitem', {name: 'Complete'}));

    await waitFor(() => expect(titlesIn('Completed')[0]).toBe('Work on the first book chapter'));
    expect(requestsTo('PATCH /api/todos/ZEN00002')).toEqual([{body: {completed: true}}]);
  });

  test('"Mark as incomplete" moves a completed todo back to To-do', async () => {
    await renderList();

    const menu = await openMenu('Lunch with Eddie');
    fireEvent.click(within(menu).getByRole('menuitem', {name: 'Mark as incomplete'}));

    await waitFor(() => expect(titlesIn('To-do')).toContain('Lunch with Eddie'));
    expect(requestsTo('PATCH /api/todos/ZEN00003')).toEqual([{body: {completed: false}}]);
  });

  test('while the change runs, the todo cannot be changed again', async () => {
    const {routes} = await renderList();
    const answer = deferred<MockResponse>();
    routes['PATCH /api/todos/ZEN00002'] = () => answer.promise;

    const checkbox = screen.getByRole('checkbox', {
      name: 'Complete Work on the first book chapter',
    });
    fireEvent.click(checkbox);

    await waitFor(() => expect(checkbox).toHaveAttribute('aria-disabled', 'true'));
    // Why not `disabled`: a disabled checkbox loses the focus.
    fireEvent.click(checkbox);
    expect(requestsTo('PATCH /api/todos/ZEN00002')).toHaveLength(1);
    // Not optimistic: the todo stays where it is until the API answers.
    expect(checkbox).not.toBeChecked();
    expect(checkbox.closest('li')).toHaveAttribute('aria-busy', 'true');
    // The other todos can still be changed.
    expect(
      screen.getByRole('checkbox', {name: 'Complete Meeting with the contributors'})
    ).not.toHaveAttribute('aria-disabled');
    const menu = await openMenu('Work on the first book chapter');
    expect(within(menu).getByRole('menuitem', {name: 'Complete'})).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    fireEvent.keyDown(menu, {key: 'Escape'});

    await act(async () => answer.resolve({status: 200, body: completed(prototypeTodos[1])}));
    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', {name: 'Complete Work on the first book chapter'})
      ).not.toHaveAttribute('aria-disabled')
    );
  });

  test('a todo deleted elsewhere: the toast says so and the list is loaded again', async () => {
    const {todos} = await renderList();
    // Deleted in another tab.
    todos.delete('ZEN00002');

    fireEvent.click(
      screen.getByRole('checkbox', {name: 'Complete Work on the first book chapter'})
    );

    expect(await findToast()).toHaveTextContent('This task no longer exists.');
    await waitFor(() =>
      expect(screen.queryByText('Work on the first book chapter')).not.toBeInTheDocument()
    );
    expect(requestsTo('GET /api/todos')).toHaveLength(2);
  });

  test('a failed change shows a toast and leaves the todo as it was', async () => {
    const {routes} = await renderList();
    routes['PATCH /api/todos/ZEN00002'] = networkFailure;

    fireEvent.click(
      screen.getByRole('checkbox', {name: 'Complete Work on the first book chapter'})
    );

    expect(await findToast()).toHaveTextContent(
      "We couldn't reach Zentask. Check your connection and try again."
    );
    expect(titlesIn('To-do')).toContain('Work on the first book chapter');
  });
});

describe('deleting', () => {
  test('Delete asks for confirmation first, then deletes through the API', async () => {
    const {router} = await renderList();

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
    expect(requestsTo('DELETE /api/todos/ZEN00003')).toHaveLength(0);

    // Confirming deletes it, and the list stays on its page.
    menu = await openMenu('Lunch with Eddie');
    fireEvent.click(within(menu).getByRole('menuitem', {name: 'Delete'}));
    dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', {name: 'Delete'}));

    await waitFor(() =>
      expect(screen.queryByRole('link', {name: 'Lunch with Eddie'})).not.toBeInTheDocument()
    );
    expect(requestsTo('DELETE /api/todos/ZEN00003')).toHaveLength(1);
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
    await waitFor(() => expect(screen.queryByRole('link', {name: title})).not.toBeInTheDocument());
  }

  test('after deleting the last row, focus goes to the previous one, then to "Add task"', async () => {
    await renderList();

    await deleteTodo('Meeting with Isabelle');
    await waitFor(() =>
      expect(screen.getByRole('button', {name: 'More actions for Lunch with Eddie'})).toHaveFocus()
    );

    await deleteTodo('Lunch with Eddie');
    await deleteTodo('Work on the first book chapter');
    await deleteTodo('Meeting with the contributors');
    await waitFor(() => expect(screen.getByRole('link', {name: /Add task/})).toHaveFocus());
    expect(screen.getByText('A fresh start!')).toBeInTheDocument();
  });

  test('while a delete runs, the todo cannot be deleted or changed again', async () => {
    const {routes, todos} = await renderList([aTodo()]);
    const answer = deferred<MockResponse>();
    routes['DELETE /api/todos/ZEN00001'] = async () => {
      const response = await answer.promise;
      todos.delete('ZEN00001');
      return response;
    };

    let menu = await openMenu('Write the outline');
    fireEvent.click(within(menu).getByRole('menuitem', {name: 'Delete'}));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {name: 'Delete'})
    );
    await waitFor(() => expect(requestsTo('DELETE /api/todos/ZEN00001')).toHaveLength(1));

    // Why: a second delete would answer 404, "This task no longer exists.", for a todo the user
    // has just deleted.
    const checkbox = screen.getByRole('checkbox', {name: 'Complete Write the outline'});
    expect(checkbox).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(checkbox);
    menu = await openMenu('Write the outline');
    expect(within(menu).getByRole('menuitem', {name: 'Delete'})).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(within(menu).getByRole('menuitem', {name: 'Complete'})).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    fireEvent.keyDown(menu, {key: 'Escape'});
    expect(requestsTo('PATCH /api/todos/ZEN00001')).toHaveLength(0);

    await act(async () => answer.resolve({status: 204}));
    await waitFor(() => expect(screen.getByText('A fresh start!')).toBeInTheDocument());
  });

  test('a failed delete shows a toast and keeps the todo', async () => {
    const {routes} = await renderList([aTodo()]);
    routes['DELETE /api/todos/ZEN00001'] = {status: 500, body: problem(500)};

    await openMenu('Write the outline').then((menu) =>
      fireEvent.click(within(menu).getByRole('menuitem', {name: 'Delete'}))
    );
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {name: 'Delete'})
    );

    expect(await findToast()).toHaveTextContent('Something went wrong. Please try again.');
    expect(screen.getByRole('link', {name: 'Write the outline'})).toBeInTheDocument();
  });
});

test('a failed refetch in the background shows a toast and keeps the list', async () => {
  const {router, routes} = await renderList([aTodo()]);
  routes['GET /api/todos'] = {status: 500, body: problem(500)};

  // As when the window gets the focus again, or after a change.
  await act(() =>
    router.options.context.queryClient.invalidateQueries({queryKey: ['todos', 'list']})
  );

  // Why: the page keeps the data it has, so the load error page never shows; without the toast,
  // the user would see an out-of-date list with no word that it is (ADR-026).
  expect(await findToast()).toHaveTextContent('Something went wrong. Please try again.');
  expect(screen.getByRole('link', {name: 'Write the outline'})).toBeInTheDocument();
});
