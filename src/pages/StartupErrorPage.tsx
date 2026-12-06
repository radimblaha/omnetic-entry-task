import {useRouter, type ErrorComponentProps} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {isApiError, isNetworkError} from '../api/client';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {Logo} from '../components/Logo';
import {pageWrap} from '../components/styles';

/**
 * Shown when the app cannot start: checking the session (`GET /api/me`) failed, so it is neither
 * logged in nor out (ADR-026). It is the root route's error page, so it also catches any other
 * error a page throws. "We couldn't reach Zentask" only when the API could not be reached or
 * failed (a 5xx); the generic message for anything else, such as a bug. The prototype has no
 * such page; it uses the login page's logo and card. "Try again" loads the page again.
 */
export function StartupErrorPage({error}: ErrorComponentProps) {
  const {t} = useTranslation();
  const router = useRouter();
  const unreachable = isNetworkError(error) || (isApiError(error) && error.status >= 500);

  return (
    <div className={pageWrap}>
      <main className="mx-auto mt-6 max-w-[440px]">
        <div className="mb-6 flex justify-center">
          <Logo className="h-8 w-auto" />
        </div>
        <Card>
          <p role="alert" className="text-small">
            {t(unreachable ? 'error.network' : 'error.generic')}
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
