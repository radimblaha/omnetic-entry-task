import {useEffect} from 'react';
import {isCancelledError, useQueryClient} from '@tanstack/react-query';
import {useTranslation} from 'react-i18next';
import {isUnauthorized} from '../api/client';
import {useToast} from '../components/Toast';
import {todoErrorToastKey} from './queries';

/**
 * A toast when a todo query that already has data fails to fetch it again, in the background:
 * when the window gets the focus back, or after a change (ADR-026). The page keeps what it shows,
 * so its load error never appears; without this, the user would see out-of-date todos with no
 * word that they are. A first load that fails is the page's (`TodoLoadError`), and a 401 ends
 * the session instead (ADR-018).
 */
export function RefetchErrorToasts() {
  const queryClient = useQueryClient();
  const {t} = useTranslation();
  const {showError} = useToast();

  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type !== 'error') return;
        const {error} = event.action;
        const {query} = event;
        if (
          query.queryKey[0] !== 'todos' ||
          query.state.data === undefined ||
          isUnauthorized(error) ||
          isCancelledError(error)
        ) {
          return;
        }
        showError(t(todoErrorToastKey(error)));
      }),
    [queryClient, showError, t]
  );

  return null;
}
