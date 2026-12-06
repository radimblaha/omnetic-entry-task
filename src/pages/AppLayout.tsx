import {Outlet} from '@tanstack/react-router';
import {useCurrentUser} from '../auth/useCurrentUser';
import {Logo} from '../components/Logo';
import {pageWrap} from '../components/styles';
import {UserMenu} from './UserMenu';

/** The frame of the pages behind the login: the top bar over the page, as the prototype's `.top`. */
export function AppLayout() {
  const {username} = useCurrentUser();

  return (
    <div className={pageWrap}>
      <header className="flex items-center justify-between gap-4 py-6">
        <Logo className="h-7 w-auto shrink-0" />
        <UserMenu username={username} />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
