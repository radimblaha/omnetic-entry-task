import {useTranslation} from 'react-i18next';

/** A page with only its title, until the real page is built. */
export function PlaceholderPage({title}: {title: string}) {
  const {t} = useTranslation();

  return (
    <main className="py-6">
      <title>{t('app.pageTitle', {page: title})}</title>
      <h1 className="text-heading-3 font-heading-1">{title}</h1>
    </main>
  );
}
