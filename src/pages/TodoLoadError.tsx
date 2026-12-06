import {useEffect, useRef} from 'react';
import type {ErrorComponentProps} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {isUnauthorized} from '../api/client';
import {errorToastKey} from '../api/errorToast';
import {Card} from '../components/Card';
import {useToast} from '../components/Toast';

/**
 * A page's todos could not be loaded (ADR-026): the toast says why, network or generic, as for
 * every other failed request, and the card says the same, so the page is not left blank. No retry
 * button: the user reloads or goes elsewhere. The top bar stays. The prototype has no such state;
 * it uses the page's card.
 */
export function TodoLoadError({error}: ErrorComponentProps) {
  const {t} = useTranslation();
  const {showError} = useToast();
  const message = t(errorToastKey(error));
  // Once per error page, also when React runs the effect twice in development.
  const shown = useRef(false);
  // A 401 ends the session; the app is already on its way to the login page (ADR-018).
  const sessionEnded = isUnauthorized(error);

  useEffect(() => {
    if (!shown.current && !sessionEnded) {
      shown.current = true;
      showError(message);
    }
  }, [message, sessionEnded, showError]);

  if (sessionEnded) {
    return null;
  }
  return (
    <Card>
      <p className="text-small">{message}</p>
    </Card>
  );
}

/** The wait while a page's todos load, in the page's card, as the README asks for loading states. */
export function TodoLoading() {
  const {t} = useTranslation();

  return (
    <Card>
      <p role="status" className="text-small text-text-secondary">
        {t('app.loading')}
      </p>
    </Card>
  );
}
