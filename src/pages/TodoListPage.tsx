import {useState} from 'react';
import {Link} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import type {Todo} from '../api/types';
import {buttonClassName} from '../components/Button';
import {Card} from '../components/Card';
import {AddIcon} from '../components/icons';
import {cx, pageHeading} from '../components/styles';
import {fixtureTodos, fixtureUsername, toggleFixtureTodo} from '../fixtures/todos';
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
  const [todos, setTodos] = useState(fixtureTodos);
  const [deleting, setDeleting] = useState<Todo | null>(null);
  // Today, taken once: rendering must not depend on the clock.
  const [today] = useState(() => formatLongDate(new Date()));

  const toggle = (todo: Todo) =>
    setTodos((current) =>
      current.map((item) => (item.key === todo.key ? toggleFixtureTodo(item) : item))
    );

  const confirmDelete = () => {
    setTodos((current) => current.filter((item) => item.key !== deleting?.key));
    setDeleting(null);
  };

  return (
    <Card>
      <PageTitle page={t('todoList.title')} />
      {/* The prototype's `.head`; its button keeps its width on narrow screens. */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className={pageHeading}>{t('todoList.greeting', {username: fixtureUsername})}</h1>
          <p className="text-small text-text-tertiary">{today}</p>
        </div>
        <Link to="/new" className={cx(buttonClassName(), 'shrink-0')}>
          {t('todoList.add')}
          <AddIcon />
        </Link>
      </div>
      <TodoList todos={todos} onToggle={toggle} onDelete={setDeleting} />
      <DeleteTodoDialog
        todo={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Card>
  );
}
