import {useRouter} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {Logo} from '../components/Logo';
import {pageWrap} from '../components/styles';

/**
 * Shown when the app cannot start: checking the session (`GET /api/me`) failed with a network
 * error or a 5xx, so it is neither logged in nor out (ADR-026). The prototype has no such page;
 * it uses the login page's logo and card. "Try again" runs the check again.
 */
export function StartupErrorPage() {
  const {t} = useTranslation();
  const router = useRouter();

  return (
    <div className={pageWrap}>
      <main className="mx-auto mt-6 max-w-[440px]">
        <div className="mb-6 flex justify-center">
          <Logo className="h-8 w-auto" />
        </div>
        <Card>
          <p role="alert" className="text-small">
            {t('error.network')}
          </p>
          <Button className="mt-4" onClick={() => void router.invalidate()}>
            {t('startup.retry')}
          </Button>
        </Card>
      </main>
    </div>
  );
}

/** The wait while the app checks the session, as the README asks for loading states. */
export function LoadingPage() {
  const {t} = useTranslation();

  return (
    <div className={pageWrap}>
      <p role="status" className="pt-6 text-small text-text-secondary">
        {t('app.loading')}
      </p>
    </div>
  );
}
