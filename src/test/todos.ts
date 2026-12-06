// Todos for tests, shaped as the API returns them (ADR-031).
import type {CreateTodoRequest, Todo, UpdateTodoRequest} from '../api/types';
import {keyNumber} from '../todos/groupTodos';
import {loggedInAs, problem, type MockRoutes} from './apiMock';

/** The time the fake API puts into `completedAt` and a new todo's `createdAt`. */
export const NOW = '2026-12-06T09:00:00Z';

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
export function completed(todo: Todo, at = NOW): Todo {
  return {...todo, completed: true, completedAt: at};
}

const notFound = {status: 404, body: problem(404)};

/**
 * A fake API that keeps `initial` as the logged-in user's todos and changes them as the real one
 * does (ADR-031): list, create, read, change and delete. `todos` is its state, for checks and for
 * changes "in another tab"; `routes` go to `renderApp`, and a test can replace any of them.
 */
export function todoBackend(initial: Todo[]) {
  const todos = new Map(initial.map((todo) => [todo.key, todo]));
  const routes: MockRoutes = {
    ...loggedInAs(),
    'GET /api/todos': () => ({status: 200, body: [...todos.values()]}),
    'POST /api/todos': (init) => {
      const {title, description = null} = JSON.parse(String(init.body)) as CreateTodoRequest;
      const number = Math.max(0, ...[...todos.keys()].map(keyNumber)) + 1;
      const todo = aTodo({
        key: `ZEN${String(number).padStart(5, '0')}`,
        title,
        description,
        createdAt: NOW,
      });
      todos.set(todo.key, todo);
      addTodoRoutes(todo.key);
      return {status: 201, body: todo};
    },
  };

  function addTodoRoutes(key: string) {
    const path = `/api/todos/${key}`;
    routes[`GET ${path}`] = () => {
      const todo = todos.get(key);
      return todo ? {status: 200, body: todo} : notFound;
    };
    routes[`PATCH ${path}`] = (init) => {
      const todo = todos.get(key);
      if (!todo) return notFound;
      const changes = JSON.parse(String(init.body)) as UpdateTodoRequest;
      let changed = {...todo, ...changes};
      if (changes.completed !== undefined && changes.completed !== todo.completed) {
        changed = {...changed, completedAt: changes.completed ? NOW : null};
      }
      todos.set(key, changed);
      return {status: 200, body: changed};
    };
    routes[`DELETE ${path}`] = () => (todos.delete(key) ? {status: 204} : notFound);
  }

  initial.forEach((todo) => addTodoRoutes(todo.key));
  return {routes, todos};
}

const LOREM =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nam in tortor at purus pulvinar porta. Suspendisse eu ultrices neque, sed laoreet ante.';

/**
 * The prototype's four todos, with the times the API adds: ZEN00001 and ZEN00002 open, ZEN00003
 * and ZEN00004 completed (ZEN00003 later, so it comes first, in the prototype's order).
 */
export const prototypeTodos: Todo[] = [
  aTodo({
    key: 'ZEN00001',
    title: 'Meeting with the contributors',
    description: LOREM,
    createdAt: '2026-12-01T08:15:00Z',
  }),
  aTodo({
    key: 'ZEN00002',
    title: 'Work on the first book chapter',
    description:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vestibulum pulvinar fermentum.',
    createdAt: '2026-12-01T09:40:00Z',
  }),
  aTodo({
    key: 'ZEN00003',
    title: 'Lunch with Eddie',
    description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    completed: true,
    completedAt: '2026-12-04T13:30:00Z',
    createdAt: '2026-12-02T10:05:00Z',
  }),
  aTodo({
    key: 'ZEN00004',
    title: 'Meeting with Isabelle',
    completed: true,
    completedAt: '2026-12-03T16:00:00Z',
    createdAt: '2026-12-02T11:20:00Z',
  }),
];
