import {useTranslation} from 'react-i18next';
import {PlaceholderPage} from './PlaceholderPage';

export function LoginPage() {
  const {t} = useTranslation();
  return <PlaceholderPage title={t('login.title')} />;
}
