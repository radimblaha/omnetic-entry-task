import {useRef, type MouseEvent} from 'react';
import {Link, useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import type {Todo} from '../api/types';
import {Checkbox} from '../components/Checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/DropdownMenu';
import {cx, focusRing, todoKeyClass} from '../components/styles';

type TodoItemProps = {
  todo: Todo;
  /** Being changed or deleted: completing and deleting wait until the API answers. */
  busy?: boolean;
  onToggle: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
};

/**
 * One todo in the list, as the prototype's `.item`: the round checkbox, the title with the key,
 * the description cut to two lines (ADR-025) and the quick actions menu (ADR-006). A click
 * anywhere else on the row opens the detail; the title is also a link, for the keyboard.
 */
export function TodoItem({todo, busy = false, onToggle, onDelete}: TodoItemProps) {
  const {t} = useTranslation();
  const navigate = useNavigate();
  // Set when Delete is chosen; the dialog opens once the menu has closed (see below).
  const deleteChosen = useRef(false);

  const openDetail = (event: MouseEvent<HTMLLIElement>) => {
    const target = event.target as Element;
    // The menu is rendered in a portal, outside the row in the DOM, but React still bubbles its
    // clicks up to here. The row's own checkbox, link and button do their own thing.
    if (!event.currentTarget.contains(target) || target.closest('a, button, input')) {
      return;
    }
    // A click with a modifier key would open a new tab or window on a link, which the row cannot
    // do; the title link can. And a click that ends a text selection is for copying the text.
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    if (window.getSelection()?.toString()) {
      return;
    }
    navigate({to: '/todos/$key', params: {key: todo.key}});
  };

  return (
    <li
      className="flex cursor-pointer items-start gap-3 py-3"
      onClick={openDetail}
      aria-busy={busy || undefined}
    >
      <Checkbox
        className="mt-0.5"
        checked={todo.completed}
        // `aria-disabled`, not `disabled`: a disabled control loses the focus.
        aria-disabled={busy || undefined}
        onChange={() => {
          if (!busy) onToggle(todo);
        }}
        aria-label={t('todo.checkbox', {title: todo.title})}
      />
      <div className="min-w-0 flex-1">
        <div
          className={cx(
            'text-small font-alternative wrap-anywhere',
            todo.completed && 'text-text-tertiary'
          )}
        >
          <Link to="/todos/$key" params={{key: todo.key}} className={cx('rounded-sm', focusRing)}>
            {todo.title}
          </Link>
          <span className={cx('ml-2', todoKeyClass)}>{todo.key}</span>
        </div>
        {todo.description && (
          <p className="mt-0.5 line-clamp-2 text-caption text-text-tertiary wrap-anywhere">
            {todo.description}
          </p>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t('todo.moreActions', {title: todo.title})}
            // Lets the list find a row's button to give focus to after a delete.
            data-todo-actions={todo.key}
            // The prototype's `.more`: an 18px `⋮` character with `line-height: 1` and
            // `padding: 2px 8px`. The character, not an icon, so the dots have its size and shape.
            className={cx(
              'shrink-0 rounded-md px-2 py-0.5 text-[18px] leading-none text-text-secondary hover:bg-fill-gray data-[state=open]:bg-fill-gray',
              focusRing
            )}
          >
            <span aria-hidden="true">⋮</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          // The confirm dialog gives focus back to what had it when it opened. Opening it only
          // after the menu has given focus back to its button makes that the button, not the
          // menu item that is gone by then.
          onCloseAutoFocus={() => {
            if (deleteChosen.current) {
              deleteChosen.current = false;
              onDelete(todo);
            }
          }}
        >
          <DropdownMenuItem disabled={busy} onSelect={() => onToggle(todo)}>
            {t(todo.completed ? 'todo.markIncomplete' : 'todo.complete')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => navigate({to: '/todos/$key/edit', params: {key: todo.key}})}
          >
            {t('todo.edit')}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="danger"
            disabled={busy}
            onSelect={() => {
              deleteChosen.current = true;
            }}
          >
            {t('todo.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
