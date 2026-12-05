import {useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {Avatar} from '../components/Avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/DropdownMenu';
import {cx, focusRing} from '../components/styles';
import {initials} from '../user/initials';

/**
 * The avatar and the username in the top bar, as the prototype's `.user`; a long username ends
 * with an ellipsis. Both open the menu with "Log out" (ADR-022). The button's name is the
 * username; the initials only repeat it.
 */
export function UserMenu({username}: {username: string}) {
  const {t} = useTranslation();
  const navigate = useNavigate();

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
        {/* Static for now: logging out calls the API in phase 2. */}
        <DropdownMenuItem onSelect={() => navigate({to: '/login'})}>
          {t('userMenu.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
