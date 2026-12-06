import {useState} from 'react';
import {useSuspenseQuery} from '@tanstack/react-query';
import {Link, getRouteApi} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {isApiError} from '../api/client';
import {Button, buttonClassName} from '../components/Button';
import {Card} from '../components/Card';
import {CheckMark} from '../components/Checkbox';
import {ForwardIcon} from '../components/icons';
import {cx, focusRing, fullWidthOnMobile} from '../components/styles';
import {DeleteTodoDialog} from '../todos/DeleteTodoDialog';
import {
  todoQueryOptions,
  useDeleteTodo,
  useLeaveTodo,
  useTodoErrorToast,
  useUpdateTodo,
} from '../todos/queries';
import {TodoHeader} from '../todos/TodoHeader';
import {PageTitle} from './PageTitle';

const route = getRouteApi('/protected/todos/$key');

/**
 * The todo in full, as the prototype's detail: the whole description with its line breaks, then
 * Edit, mark as completed or incomplete, and Delete. The route's loader has loaded the todo.
 * Changes go to the API and show when it has answered; while one runs, the actions wait. When
 * the todo turns out to be gone, the toast says so and the list opens, as after deleting it.
 */
export function TodoDetailPage() {
  const {t} = useTranslation();
  const {key} = route.useParams();
  const {data: todo} = useSuspenseQuery(todoQueryOptions(key));
  const [deleting, setDeleting] = useState(false);

  const showTodoError = useTodoErrorToast();
  const leave = useLeaveTodo();
  const onError = (error: unknown) => {
    showTodoError(error);
    if (isApiError(error) && error.status === 404) {
      void leave(key);
    }
  };
  const update = useUpdateTodo({onError});
  const remove = useDeleteTodo({onError});
  const busy = update.isPending || remove.isPending;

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
          disabled={busy}
          onClick={() => update.mutate({key: todo.key, changes: {completed: !todo.completed}})}
          className={cx(
            'inline-flex items-center gap-2 rounded-sm px-2 text-small font-alternative disabled:opacity-50',
            focusRing
          )}
        >
          <CheckMark checked={todo.completed} />
          {t(todo.completed ? 'todo.markIncomplete' : 'todo.markCompleted')}
        </button>
        <Button
          variant="danger"
          className={fullWidthOnMobile}
          disabled={busy}
          onClick={() => setDeleting(true)}
        >
          {t('todo.delete')}
        </Button>
      </div>
      <DeleteTodoDialog
        todo={deleting ? todo : null}
        onConfirm={() => {
          setDeleting(false);
          remove.mutate(todo.key, {onSuccess: () => void leave(todo.key)});
        }}
        onCancel={() => setDeleting(false)}
      />
    </Card>
  );
}
