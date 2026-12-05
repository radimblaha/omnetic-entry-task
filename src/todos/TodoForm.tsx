import {useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import type {Todo} from '../api/types';
import {Button} from '../components/Button';
import {ForwardIcon} from '../components/icons';
import {fullWidthOnMobile} from '../components/styles';
import {TextArea} from '../components/TextArea';
import {TextField} from '../components/TextField';

/**
 * The form of the new and the edit page, as the prototype's: the title and the description,
 * then cancel and submit (on narrow screens stacked, submit on top). Editing when `todo` is given.
 *
 * Static for now: both buttons only go back to the list. Validation, the API and the
 * unsaved-changes dialog (ADR-026) come in phase 3.
 */
export function TodoForm({todo}: {todo?: Todo}) {
  const {t} = useTranslation();
  const navigate = useNavigate();
  const editing = todo !== undefined;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        navigate({to: '/'});
      }}
    >
      <TextField label={t('todoForm.title')} name="title" defaultValue={todo?.title} required />
      <TextArea
        label={t('todoForm.description')}
        name="description"
        defaultValue={todo?.description ?? ''}
      />
      <div className="mt-2 flex justify-between gap-3 max-[480px]:flex-col-reverse">
        <Button variant="ghost" className={fullWidthOnMobile} onClick={() => navigate({to: '/'})}>
          {t(editing ? 'editTodo.cancel' : 'newTodo.cancel')}
        </Button>
        <Button type="submit" className={fullWidthOnMobile}>
          {t(editing ? 'editTodo.submit' : 'newTodo.submit')}
          <ForwardIcon />
        </Button>
      </div>
    </form>
  );
}
