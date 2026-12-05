import {useTranslation} from 'react-i18next';
import {PlaceholderPage} from './PlaceholderPage';

export function TodoListPage() {
  const {t} = useTranslation();
  return <PlaceholderPage title={t('todoList.title')} />;
}
