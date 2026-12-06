import {zodResolver} from '@hookform/resolvers/zod';
import {useBlocker, useNavigate} from '@tanstack/react-router';
import {useForm} from 'react-hook-form';
import {useTranslation} from 'react-i18next';
import {isApiError} from '../api/client';
import type {Todo} from '../api/types';
import {Button} from '../components/Button';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {ForwardIcon} from '../components/icons';
import {fullWidthOnMobile} from '../components/styles';
import {TextArea} from '../components/TextArea';
import {TextField} from '../components/TextField';
import {useCreateTodo, useLeaveTodo, useTodoErrorToast, useUpdateTodo} from './queries';
import {createTodoSchema, type TodoValues} from './schemas';

const FIELDS = ['title', 'description'] as const;

/**
 * The form of the new and the edit page, as the prototype's: the title and the description,
 * then cancel and submit (on narrow screens stacked, submit on top). Editing when `todo` is given.
 *
 * The rules are checked on submit (ADR-023, ADR-027); the API's field errors go under their
 * fields, other failures into a toast (ADR-026). After saving, the list opens. Leaving a changed
 * form any other way inside the app, by "Cancel"/"Discard changes", the back arrow or a link,
 * asks first; a reload or closing the tab makes the browser ask (ADR-026).
 *
 * The fields start from `todo` once (`defaultValues`): when the todo is loaded again in the
 * background, what the user typed stays.
 */
export function TodoForm({todo}: {todo?: Todo}) {
  // "use no memo" keeps the React Compiler out of this component (ADR-027). React Hook Form 7
  // does not support the compiler: compiled, `register` runs on the first render only, so after
  // `reset()` the form silently ignores what the user types, and `watch()` can show stale values
  // (docs/analysis/06-forms-with-the-react-compiler.md). Neither the build nor the lint catches
  // it. The fields this component renders stay compiled.
  // TODO: remove once a React Hook Form version that supports the compiler (8.0) is adopted.
  'use no memo';

  const {t} = useTranslation();
  const navigate = useNavigate();
  const showTodoError = useTodoErrorToast();
  const leave = useLeaveTodo();
  const editing = todo !== undefined;

  const {
    register,
    handleSubmit,
    setError,
    formState: {errors, isDirty, isSubmitting},
  } = useForm({
    resolver: zodResolver(createTodoSchema(t)),
    defaultValues: {title: todo?.title ?? '', description: todo?.description ?? ''},
  });

  const onError = (error: unknown) => {
    if (isApiError(error) && error.status === 422) {
      const fields = FIELDS.filter((field) => error.fieldErrors[field] !== undefined);
      fields.forEach((field, index) => {
        // The first field to correct gets the focus, as with the form's own errors.
        setError(
          field,
          {type: 'server', message: error.fieldErrors[field]},
          {shouldFocus: index === 0}
        );
      });
      if (fields.length > 0) {
        return;
      }
    }
    showTodoError(error);
  };
  const create = useCreateTodo({onError});
  const update = useUpdateTodo({onError});

  // While the form is being saved, an attempt to leave it for another page of the app does
  // nothing, without the dialog: the answer is shown here (a field error) or opens the list, and
  // "What you changed will be lost" would not be true. Logging out and the end of the session
  // still leave (`ignoreBlocker`).
  useBlocker({shouldBlockFn: () => isSubmitting, enableBeforeUnload: false});
  // Otherwise asks before leaving a changed form. `isDirty` and `isSubmitting` are read here,
  // during render, so React Hook Form keeps them current (its `formState` is a proxy that tracks
  // what the render reads). The browser's own "leave site?" only while changed too: it is on by
  // default. Browser Back is blocked by the browser history only, so tests cannot check it.
  const blocker = useBlocker({
    shouldBlockFn: () => isDirty && !isSubmitting,
    enableBeforeUnload: isDirty,
    withResolver: true,
  });

  // Opening the list goes into `mutate`'s own callbacks, which run only while this form is shown:
  // a save that answers after the user has left must not move them again. The promise settles
  // when the list is open or the error shown, so `isSubmitting` lasts until then.
  const save = (values: TodoValues) =>
    new Promise<void>((resolve) => {
      const callbacks = {
        onSuccess: async () => {
          // The blockers registered by the last render still see the form as changed.
          await navigate({to: '/', ignoreBlocker: true});
          resolve();
        },
        onError: (error: unknown) => {
          // Deleted in the meantime: there is nothing left to save.
          if (todo && isApiError(error) && error.status === 404) {
            void leave(todo.key);
          }
          resolve();
        },
      };
      if (todo) {
        update.mutate({key: todo.key, changes: values}, callbacks);
      } else {
        create.mutate(values, callbacks);
      }
    });

  return (
    // The schema's output, trimmed and with `null` for no description, is what `handleSubmit`
    // passes on. `save` is awaited, so a second click sends nothing.
    <form noValidate onSubmit={handleSubmit(save)}>
      <TextField
        label={t('todoForm.title')}
        required
        error={errors.title?.message}
        {...register('title')}
      />
      <TextArea
        label={t('todoForm.description')}
        error={errors.description?.message}
        {...register('description')}
      />
      <div className="mt-2 flex justify-between gap-3 max-[480px]:flex-col-reverse">
        <Button variant="ghost" className={fullWidthOnMobile} onClick={() => navigate({to: '/'})}>
          {t(editing ? 'editTodo.cancel' : 'newTodo.cancel')}
        </Button>
        <Button
          type="submit"
          className={fullWidthOnMobile}
          disabled={isSubmitting || create.isPending || update.isPending}
        >
          {t(editing ? 'editTodo.submit' : 'newTodo.submit')}
          <ForwardIcon />
        </Button>
      </div>
      <ConfirmDialog
        open={blocker.status === 'blocked'}
        title={t('unsavedChanges.title')}
        description={t('unsavedChanges.description')}
        confirmLabel={t('unsavedChanges.confirm')}
        cancelLabel={t('unsavedChanges.cancel')}
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
    </form>
  );
}
