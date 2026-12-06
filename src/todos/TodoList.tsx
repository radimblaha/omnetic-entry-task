import {useId} from 'react';
import {useTranslation} from 'react-i18next';
import type {Todo} from '../api/types';
import {EmptyState} from '../components/EmptyState';
import {groupTodos} from './groupTodos';
import {TodoItem} from './TodoItem';

type TodoListProps = {
  todos: Todo[];
  /** The keys of the todos being changed or deleted, whose actions wait for the API's answer. */
  busyKeys?: string[];
  onToggle: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
};

/**
 * The To-do and Completed sections in their order, or an empty state (ADR-025): an invitation
 * when there are no todos at all, "You are amazing!" in place of To-do when all are completed.
 */
export function TodoList({todos, busyKeys = [], onToggle, onDelete}: TodoListProps) {
  const {t} = useTranslation();

  if (todos.length === 0) {
    return <EmptyState title={t('todoList.noTodosTitle')} text={t('todoList.noTodosText')} />;
  }

  const {todo, completed} = groupTodos(todos);
  return (
    <>
      {todo.length > 0 ? (
        <TodoSection
          title={t('todoList.todoSection')}
          todos={todo}
          busyKeys={busyKeys}
          onToggle={onToggle}
          onDelete={onDelete}
        />
      ) : (
        <EmptyState title={t('todoList.allDoneTitle')} text={t('todoList.allDoneText')} />
      )}
      {completed.length > 0 && (
        <TodoSection
          title={t('todoList.completedSection')}
          todos={completed}
          busyKeys={busyKeys}
          onToggle={onToggle}
          onDelete={onDelete}
        />
      )}
    </>
  );
}

type TodoSectionProps = TodoListProps & {title: string};

/** A heading and its todos, as the prototype's `.sec`. */
function TodoSection({title, todos, busyKeys, onToggle, onDelete}: TodoSectionProps) {
  const headingId = useId();

  return (
    <section className="mt-6" aria-labelledby={headingId}>
      <h2 id={headingId} className="border-b border-fill-grayHover pb-2 text-small font-heading-2">
        {title}
      </h2>
      <ul>
        {todos.map((todo) => (
          <TodoItem
            key={todo.key}
            todo={todo}
            busy={busyKeys?.includes(todo.key)}
            onToggle={onToggle}
            onDelete={onDelete}
          />
        ))}
      </ul>
    </section>
  );
}
