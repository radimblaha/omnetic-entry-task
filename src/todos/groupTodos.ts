import type {Todo} from '../api/types';

/**
 * The number in a todo's key: `ZEN00006` → 6. Keys are given out in sequence (ADR-012), so the
 * number is the creation order.
 */
export function keyNumber(key: string): number {
  const digits = /\d+$/.exec(key);
  return digits ? Number(digits[0]) : 0;
}

const byKeyNumber = (a: Todo, b: Todo) => keyNumber(a.key) - keyNumber(b.key);

// `completedAt` is never null in the Completed section; `?? ''` only satisfies the type.
const completedTime = (todo: Todo) => Date.parse(todo.completedAt ?? '');

/**
 * Splits the todos into the list's two sections and orders them (ADR-025): To-do oldest first,
 * Completed most recently completed first. Todos completed at the same moment keep the creation
 * order.
 */
export function groupTodos(todos: Todo[]): {todo: Todo[]; completed: Todo[]} {
  const todo = todos.filter((item) => !item.completed).sort(byKeyNumber);
  const completed = todos
    .filter((item) => item.completed)
    .sort((a, b) => completedTime(b) - completedTime(a) || byKeyNumber(a, b));
  return {todo, completed};
}
