import {useTranslation} from 'react-i18next';
import {PlaceholderPage} from './PlaceholderPage';

export function NewTodoPage() {
  const {t} = useTranslation();
  return <PlaceholderPage title={t('newTodo.title')} />;
}
