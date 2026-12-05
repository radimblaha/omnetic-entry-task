import {fireEvent, screen, within} from '@testing-library/react';
import type {Todo} from '../api/types';
import {renderWithRouter} from '../test/render';
import {TodoList} from './TodoList';

function todo(key: string, title: string, completedAt: string | null = null): Todo {
  return {
    key,
    title,
    description: null,
    completed: completedAt !== null,
    completedAt,
    createdAt: '2026-12-01T08:00:00Z',
  };
}

const open1 = todo('ZEN00001', 'Write the outline');
const open3 = todo('ZEN00003', 'Call the printer');
const doneEarlier = todo('ZEN00002', 'Buy paper', '2026-12-02T09:00:00Z');
const doneLater = todo('ZEN00004', 'Send the draft', '2026-12-04T09:00:00Z');

async function renderList(todos: Todo[]) {
  const onToggle = jest.fn();
  const onDelete = jest.fn();
  await renderWithRouter(<TodoList todos={todos} onToggle={onToggle} onDelete={onDelete} />);
  return {onToggle, onDelete};
}

/** The todo titles in one section, top to bottom. */
function titlesIn(section: string) {
  const region = screen.getByRole('region', {name: section});
  return within(region)
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('link').textContent);
}

test('shows To-do oldest first, then Completed most recently completed first', async () => {
  await renderList([doneEarlier, open3, doneLater, open1]);

  expect(screen.getAllByRole('heading', {level: 2}).map((h) => h.textContent)).toEqual([
    'To-do',
    'Completed',
  ]);
  expect(titlesIn('To-do')).toEqual(['Write the outline', 'Call the printer']);
  expect(titlesIn('Completed')).toEqual(['Send the draft', 'Buy paper']);
});

test('invites a user with no todos to add one', async () => {
  await renderList([]);

  expect(screen.getByText('A fresh start!')).toBeInTheDocument();
  expect(screen.queryByText('You are amazing!')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', {level: 2})).not.toBeInTheDocument();
});

test('praises a user whose todos are all completed, above the Completed section', async () => {
  await renderList([doneEarlier, doneLater]);

  expect(screen.getByText('You are amazing!')).toBeInTheDocument();
  expect(screen.queryByRole('region', {name: 'To-do'})).not.toBeInTheDocument();
  expect(titlesIn('Completed')).toEqual(['Send the draft', 'Buy paper']);
});

test('shows only the To-do section while nothing is completed', async () => {
  await renderList([open1]);

  expect(screen.getByRole('region', {name: 'To-do'})).toBeInTheDocument();
  expect(screen.queryByRole('region', {name: 'Completed'})).not.toBeInTheDocument();
  expect(screen.queryByText('You are amazing!')).not.toBeInTheDocument();
});

test('the checkbox shows the state and reports a toggle', async () => {
  const {onToggle} = await renderList([open1, doneLater]);

  expect(screen.getByRole('checkbox', {name: 'Complete Send the draft'})).toBeChecked();
  const checkbox = screen.getByRole('checkbox', {name: 'Complete Write the outline'});
  expect(checkbox).not.toBeChecked();

  fireEvent.click(checkbox);
  expect(onToggle).toHaveBeenCalledWith(open1);
});
