import {useRef, useState} from 'react';
import {Link} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import type {Todo} from '../api/types';
import {useCurrentUser} from '../auth/useCurrentUser';
import {buttonClassName} from '../components/Button';
import {Card} from '../components/Card';
import {AddIcon} from '../components/icons';
import {cx, pageHeading} from '../components/styles';
import {fixtureTodos, toggleFixtureTodo} from '../fixtures/todos';
import {DeleteTodoDialog} from '../todos/DeleteTodoDialog';
import {TodoList} from '../todos/TodoList';
import {formatLongDate} from '../utils/formatDate';
import {PageTitle} from './PageTitle';

/**
 * The list page: the greeting with today's date and "Add task", then the todos. Static for now:
 * the todos are fixtures kept in local state; phase 3 loads and changes them through the API.
 */
export function TodoListPage() {
  const {t} = useTranslation();
  const {username} = useCurrentUser();
  const [todos, setTodos] = useState(fixtureTodos);
  const [deleting, setDeleting] = useState<Todo | null>(null);
  // Today, taken once: rendering must not depend on the clock.
  const [today] = useState(() => formatLongDate(new Date()));

  const toggle = (todo: Todo) =>
    setTodos((current) =>
      current.map((item) => (item.key === todo.key ? toggleFixtureTodo(item) : item))
    );

  // Where focus goes after a confirmed delete, as the deleted row's `⋮` button that opened the
  // dialog goes with the row: the next row's button, or the previous one's, or "Add task" when
  // the list is then empty. Left empty on Cancel, so focus goes back to the `⋮` button.
  const list = useRef<HTMLDivElement>(null);
  const addLink = useRef<HTMLAnchorElement>(null);
  const focusAfterDelete = useRef<HTMLElement | null>(null);

  const startDelete = (todo: Todo) => {
    focusAfterDelete.current = null;
    setDeleting(todo);
  };

  const confirmDelete = () => {
    const buttons = Array.from(
      list.current?.querySelectorAll<HTMLElement>('[data-todo-actions]') ?? []
    );
    const index = buttons.findIndex((button) => button.dataset.todoActions === deleting?.key);
    focusAfterDelete.current = buttons[index + 1] ?? buttons[index - 1] ?? addLink.current;

    setTodos((current) => current.filter((item) => item.key !== deleting?.key));
    setDeleting(null);
  };

  return (
    <Card>
      <PageTitle page={t('todoList.title')} />
      {/* The prototype's `.head`; its button keeps its width on narrow screens. */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className={pageHeading}>{t('todoList.greeting', {username})}</h1>
          <p className="text-small text-text-tertiary">{today}</p>
        </div>
        <Link ref={addLink} to="/new" className={cx(buttonClassName(), 'shrink-0')}>
          {t('todoList.add')}
          <AddIcon />
        </Link>
      </div>
      <div ref={list}>
        <TodoList todos={todos} onToggle={toggle} onDelete={startDelete} />
      </div>
      <DeleteTodoDialog
        todo={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
        returnFocusRef={focusAfterDelete}
      />
    </Card>
  );
}
