import {useTranslation} from 'react-i18next';

/** Sets the document title, "<page> - Zentask". React 19 moves a `<title>` into `<head>`. */
export function PageTitle({page}: {page: string}) {
  const {t} = useTranslation();
  return <title>{t('app.pageTitle', {page})}</title>;
}
