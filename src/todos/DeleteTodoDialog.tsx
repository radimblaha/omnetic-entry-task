import {useTranslation} from 'react-i18next';
import type {Todo} from '../api/types';
import {ConfirmDialog} from '../components/ConfirmDialog';

type DeleteTodoDialogProps = {
  /** The todo to delete; the dialog is open while it is set. */
  todo: Todo | null;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Asks before a todo is deleted, from the list's menu and from the detail (ADR-024). */
export function DeleteTodoDialog({todo, onConfirm, onCancel}: DeleteTodoDialogProps) {
  const {t} = useTranslation();

  return (
    <ConfirmDialog
      open={todo !== null}
      title={t('deleteTodo.title')}
      description={t('deleteTodo.description', {title: todo?.title})}
      confirmLabel={t('deleteTodo.confirm')}
      cancelLabel={t('deleteTodo.cancel')}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
