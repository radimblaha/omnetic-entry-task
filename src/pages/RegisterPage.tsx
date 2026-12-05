import {useTranslation} from 'react-i18next';
import {PlaceholderPage} from './PlaceholderPage';

export function RegisterPage() {
  const {t} = useTranslation();
  return <PlaceholderPage title={t('register.title')} />;
}
