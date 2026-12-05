import {useTranslation} from 'react-i18next';
import {PlaceholderPage} from './PlaceholderPage';

export function NotFoundPage() {
  const {t} = useTranslation();
  return <PlaceholderPage title={t('notFound.title')} />;
}
