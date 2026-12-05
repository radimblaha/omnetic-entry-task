import {getRouteApi} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {PlaceholderPage} from './PlaceholderPage';

const route = getRouteApi('/protected/todos/$key/edit');

export function EditTodoPage() {
  const {t} = useTranslation();
  const {key} = route.useParams();
  return <PlaceholderPage title={t('editTodo.title', {key})} />;
}
