import {Link} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {Card} from '../components/Card';
import {cx, focusRing, pageHeading, pageWrap} from '../components/styles';
import {PageTitle} from './PageTitle';

/** An unknown address. The prototype has no such page; it uses the card and the heading. */
export function NotFoundPage() {
  return (
    <div className={pageWrap}>
      <main className="pt-6">
        <NotFoundCard />
      </main>
    </div>
  );
}

/** The same message inside the app's frame, for a todo that does not exist (ADR-031: a 404). */
export function NotFoundCard() {
  const {t} = useTranslation();

  return (
    <Card>
      <PageTitle page={t('notFound.title')} />
      <h1 className={pageHeading}>{t('notFound.title')}</h1>
      <p className="mt-2 text-small text-text-secondary">{t('notFound.text')}</p>
      <Link
        to="/"
        className={cx(
          'mt-4 inline-block rounded-sm text-small font-alternative text-fill-brand hover:underline',
          focusRing
        )}
      >
        {t('notFound.back')}
      </Link>
    </Card>
  );
}
