import {useRef, useState} from 'react';
import {useMutationState, useSuspenseQuery} from '@tanstack/react-query';
import {Link} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import type {Todo} from '../api/types';
import {useCurrentUser} from '../auth/useCurrentUser';
import {buttonClassName} from '../components/Button';
import {Card} from '../components/Card';
import {AddIcon} from '../components/icons';
import {cx, pageHeading} from '../components/styles';
import {DeleteTodoDialog} from '../todos/DeleteTodoDialog';
import {
  deleteTodoMutationKey,
  todoListQueryOptions,
  updateTodoMutationKey,
  useDeleteTodo,
  useTodoErrorToast,
  useUpdateTodo,
} from '../todos/queries';
import {TodoList} from '../todos/TodoList';
import {formatLongDate} from '../utils/formatDate';
import {PageTitle} from './PageTitle';

/**
 * The list page: the greeting with today's date and "Add task", then the todos. The route's
 * loader has loaded them. Completing and deleting go to the API; a todo changes on the page when
 * the API has answered, and a failure is reported in a toast (ADR-026).
 */
export function TodoListPage() {
  const {t} = useTranslation();
  const {username} = useCurrentUser();
  const {data: todos} = useSuspenseQuery(todoListQueryOptions);
  const [deleting, setDeleting] = useState<Todo | null>(null);
  // Today, taken once: rendering must not depend on the clock.
  const [today] = useState(() => formatLongDate(new Date()));

  const showTodoError = useTodoErrorToast();
  const update = useUpdateTodo({onError: showTodoError});
  const remove = useDeleteTodo({onError: showTodoError});
  // The todos being changed or deleted right now: their actions wait for the answer.
  const changing = useMutationState({
    filters: {mutationKey: updateTodoMutationKey, status: 'pending'},
    select: (mutation) => (mutation.state.variables as {key: string}).key,
  });
  const deletingKeys = useMutationState({
    filters: {mutationKey: deleteTodoMutationKey, status: 'pending'},
    select: (mutation) => mutation.state.variables as string,
  });
  const busyKeys = [...changing, ...deletingKeys];

  const toggle = (todo: Todo) =>
    update.mutate({key: todo.key, changes: {completed: !todo.completed}});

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

    if (deleting) {
      remove.mutate(deleting.key);
    }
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
        <TodoList todos={todos} busyKeys={busyKeys} onToggle={toggle} onDelete={startDelete} />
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
