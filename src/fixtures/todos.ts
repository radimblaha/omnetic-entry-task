// Static data for laying out the pages before they talk to the API. The todos are the
// prototype's, with the times the API adds (ADR-031). Replaced by API calls in phases 2 and 3.
import type {Todo} from '../api/types';

/** The logged-in user's username (ADR-022): "Hello anette.black!", initials "AB". */
export const fixtureUsername = 'anette.black';

const LOREM =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nam in tortor at purus pulvinar porta. Suspendisse eu ultrices neque, sed laoreet ante.';

export const fixtureTodos: Todo[] = [
  {
    key: 'ZEN00001',
    title: 'Meeting with the contributors',
    description: LOREM,
    completed: false,
    completedAt: null,
    createdAt: '2026-12-01T08:15:00Z',
  },
  {
    key: 'ZEN00002',
    title: 'Work on the first book chapter',
    description:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vestibulum pulvinar fermentum.',
    completed: false,
    completedAt: null,
    createdAt: '2026-12-01T09:40:00Z',
  },
  {
    key: 'ZEN00003',
    title: 'Lunch with Eddie',
    description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    completed: true,
    // Completed after ZEN00004, so it comes first, in the prototype's order.
    completedAt: '2026-12-04T13:30:00Z',
    createdAt: '2026-12-02T10:05:00Z',
  },
  {
    key: 'ZEN00004',
    title: 'Meeting with Isabelle',
    description: null,
    completed: true,
    completedAt: '2026-12-03T16:00:00Z',
    createdAt: '2026-12-02T11:20:00Z',
  },
];

/** The todo with the given key, or `undefined`, as `GET /api/todos/{key}` would answer. */
export function findFixtureTodo(key: string): Todo | undefined {
  return fixtureTodos.find((todo) => todo.key === key);
}

/**
 * The todo completed or marked as incomplete, as `PATCH /api/todos/{key}` with
 * `{completed: !todo.completed}` would answer (ADR-031). For the pages' local state.
 */
export function toggleFixtureTodo(todo: Todo): Todo {
  return todo.completed
    ? {...todo, completed: false, completedAt: null}
    : {...todo, completed: true, completedAt: new Date().toISOString()};
}
