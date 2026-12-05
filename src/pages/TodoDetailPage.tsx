import {useState} from 'react';
import {Link, getRouteApi, useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import type {Todo} from '../api/types';
import {Button, buttonClassName} from '../components/Button';
import {Card} from '../components/Card';
import {CheckMark} from '../components/Checkbox';
import {ForwardIcon} from '../components/icons';
import {cx, focusRing, fullWidthOnMobile} from '../components/styles';
import {findFixtureTodo, toggleFixtureTodo} from '../fixtures/todos';
import {DeleteTodoDialog} from '../todos/DeleteTodoDialog';
import {TodoHeader} from '../todos/TodoHeader';
import {NotFoundCard} from './NotFoundPage';
import {PageTitle} from './PageTitle';

const route = getRouteApi('/protected/todos/$key');

export function TodoDetailPage() {
  const {key} = route.useParams();
  const todo = findFixtureTodo(key);

  // `key={key}` starts with fresh state when the address changes to another todo.
  return todo ? <TodoDetail key={key} initialTodo={todo} /> : <NotFoundCard />;
}

/**
 * The todo in full, as the prototype's detail: the whole description with its line breaks, then
 * Edit, mark as completed or incomplete, and Delete. Static for now: the todo is a fixture kept
 * in local state; phase 3 loads and changes it through the API.
 */
function TodoDetail({initialTodo}: {initialTodo: Todo}) {
  const {t} = useTranslation();
  const navigate = useNavigate();
  const [todo, setTodo] = useState(initialTodo);
  const [deleting, setDeleting] = useState(false);

  return (
    <Card>
      <PageTitle page={t('todoDetail.title', {key: todo.key})} />
      <TodoHeader title={todo.title} todoKey={todo.key} />
      {/* The prototype's `.full`: the description as typed, line breaks included. */}
      <p className="mb-6 text-small whitespace-pre-wrap wrap-anywhere">
        {todo.description ?? <span className="text-text-tertiary">{t('todo.noDescription')}</span>}
      </p>
      {/* The prototype's `.actions.row`. */}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Link
          to="/todos/$key/edit"
          params={{key: todo.key}}
          className={cx(buttonClassName(), fullWidthOnMobile)}
        >
          {t('todo.edit')}
          <ForwardIcon />
        </Link>
        {/* The prototype's `.tog`: a button whose text says what it does; the mark shows the state. */}
        <button
          type="button"
          onClick={() => setTodo(toggleFixtureTodo(todo))}
          className={cx(
            'inline-flex items-center gap-2 rounded-sm px-2 text-small font-alternative',
            focusRing
          )}
        >
          <CheckMark checked={todo.completed} />
          {t(todo.completed ? 'todo.markIncomplete' : 'todo.markCompleted')}
        </button>
        <Button variant="danger" className={fullWidthOnMobile} onClick={() => setDeleting(true)}>
          {t('todo.delete')}
        </Button>
      </div>
      <DeleteTodoDialog
        todo={deleting ? todo : null}
        onConfirm={() => navigate({to: '/'})}
        onCancel={() => setDeleting(false)}
      />
    </Card>
  );
}
