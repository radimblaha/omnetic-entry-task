// Todos for tests, shaped as the API returns them (ADR-031).
import type {Todo} from '../api/types';

/** An open todo `ZEN00001` without a description, with `overrides` on top. */
export function aTodo(overrides: Partial<Todo> = {}): Todo {
  return {
    key: 'ZEN00001',
    title: 'Write the outline',
    description: null,
    completed: false,
    completedAt: null,
    createdAt: '2026-12-01T08:00:00Z',
    ...overrides,
  };
}

/** The same todo as the API answers after completing it at `at`. */
export function completed(todo: Todo, at = '2026-12-06T09:00:00Z'): Todo {
  return {...todo, completed: true, completedAt: at};
}
