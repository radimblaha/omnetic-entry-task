import {getRouteApi} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {PlaceholderPage} from './PlaceholderPage';

const route = getRouteApi('/protected/todos/$key');

export function TodoDetailPage() {
  const {t} = useTranslation();
  const {key} = route.useParams();
  return <PlaceholderPage title={t('todoDetail.title', {key})} />;
}
