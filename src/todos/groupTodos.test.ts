import type {Todo} from '../api/types';
import {groupTodos, keyNumber} from './groupTodos';

function todo(key: string, completedAt: string | null = null): Todo {
  return {
    key,
    title: `Task ${key}`,
    description: null,
    completed: completedAt !== null,
    completedAt,
    createdAt: '2026-12-01T08:00:00Z',
  };
}

const keys = (todos: Todo[]) => todos.map((item) => item.key);

describe('keyNumber', () => {
  test.each([
    ['ZEN00006', 6],
    ['ZEN00010', 10],
    ['ZEN12345', 12345],
    ['TODO1', 1],
  ])('%s → %d', (key, number) => {
    expect(keyNumber(key)).toBe(number);
  });
});

describe('groupTodos', () => {
  test('puts open todos into To-do and completed ones into Completed', () => {
    const {todo: open, completed} = groupTodos([
      todo('ZEN00001'),
      todo('ZEN00002', '2026-12-02T10:00:00Z'),
      todo('ZEN00003'),
    ]);

    expect(keys(open)).toEqual(['ZEN00001', 'ZEN00003']);
    expect(keys(completed)).toEqual(['ZEN00002']);
  });

  test('orders To-do oldest first, by the number in the key', () => {
    const {todo: open} = groupTodos([todo('ZEN00010'), todo('ZEN00002'), todo('ZEN00009')]);

    // By number, not as strings: ZEN00002 < ZEN00009 < ZEN00010.
    expect(keys(open)).toEqual(['ZEN00002', 'ZEN00009', 'ZEN00010']);
  });

  test('orders Completed most recently completed first', () => {
    const {completed} = groupTodos([
      todo('ZEN00001', '2026-12-02T10:00:00Z'),
      todo('ZEN00002', '2026-12-04T09:30:00Z'),
      todo('ZEN00003', '2026-12-03T23:59:59Z'),
    ]);

    expect(keys(completed)).toEqual(['ZEN00002', 'ZEN00003', 'ZEN00001']);
  });

  test('compares completion times as times, not as strings', () => {
    const {completed} = groupTodos([
      todo('ZEN00001', '2026-12-04T10:00:00Z'),
      // Later than ZEN00001 by 0.5 s, though it sorts before it as a string.
      todo('ZEN00002', '2026-12-04T10:00:00.500Z'),
    ]);

    expect(keys(completed)).toEqual(['ZEN00002', 'ZEN00001']);
  });

  test('keeps the creation order for todos completed at the same moment', () => {
    const at = '2026-12-04T10:00:00Z';
    const {completed} = groupTodos([todo('ZEN00007', at), todo('ZEN00003', at)]);

    expect(keys(completed)).toEqual(['ZEN00003', 'ZEN00007']);
  });

  test('returns two empty sections for no todos', () => {
    expect(groupTodos([])).toEqual({todo: [], completed: []});
  });

  test('does not change the array it is given', () => {
    const todos = [todo('ZEN00002'), todo('ZEN00001')];

    groupTodos(todos);
    expect(keys(todos)).toEqual(['ZEN00002', 'ZEN00001']);
  });
});
