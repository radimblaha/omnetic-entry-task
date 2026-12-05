import {Link} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {BackIcon} from '../components/icons';
import {cx, focusRing, pageHeading, todoKeyClass} from '../components/styles';

type TodoHeaderProps = {
  title: string;
  /** Shown after the title on the detail and the edit page. */
  todoKey?: string;
};

/**
 * The head of the detail and the form pages, as the prototype's `.formhead`: the round back
 * button to the list, the heading and the todo's key.
 */
export function TodoHeader({title, todoKey}: TodoHeaderProps) {
  const {t} = useTranslation();

  return (
    <div className="mb-6 flex items-center gap-3">
      <Link
        to="/"
        aria-label={t('todo.back')}
        className={cx(
          'grid size-7 shrink-0 place-items-center rounded-full bg-fill-gray hover:bg-fill-grayHover',
          focusRing
        )}
      >
        <BackIcon className="size-3.5" />
      </Link>
      <h1 className={pageHeading}>{title}</h1>
      {todoKey && <span className={cx('ml-2', todoKeyClass)}>{todoKey}</span>}
    </div>
  );
}
