import {useMutation, useQueryClient} from '@tanstack/react-query';
import {useRouter} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {api} from '../api/client';
import {errorToastKey} from '../api/errorToast';
import {endSession} from '../auth/session';
import {Avatar} from '../components/Avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/DropdownMenu';
import {cx, focusRing} from '../components/styles';
import {useToast} from '../components/Toast';
import {initials} from '../user/initials';

/**
 * The avatar and the username in the top bar, as the prototype's `.user`; a long username ends
 * with an ellipsis. Both open the menu with "Log out" (ADR-022). The button's name is the
 * username; the initials only repeat it.
 */
export function UserMenu({username}: {username: string}) {
  const {t} = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const {showError} = useToast();

  // The API answers a logout with 204 even when the session is already gone, so there is no 401
  // to handle. When it fails, the user is still logged in: the page stays and says why.
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => endSession(queryClient, router, {loggedOut: false}),
    onError: (error) => showError(t(errorToastKey(error))),
  });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cx(
            'flex min-w-0 items-center gap-2 rounded-button text-small font-alternative',
            focusRing
          )}
        >
          <Avatar aria-hidden="true">{initials(username)}</Avatar>
          <span className="truncate">{username}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => logout.mutate()}>{t('userMenu.logout')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
