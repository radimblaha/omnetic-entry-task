import {Outlet} from '@tanstack/react-router';
import {Logo} from '../components/Logo';
import {pageWrap} from '../components/styles';
import {fixtureUsername} from '../fixtures/todos';
import {UserMenu} from './UserMenu';

/** The frame of the pages behind the login: the top bar over the page, as the prototype's `.top`. */
export function AppLayout() {
  return (
    <div className={pageWrap}>
      <header className="flex items-center justify-between gap-4 py-6">
        <Logo className="h-7 w-auto shrink-0" />
        <UserMenu username={fixtureUsername} />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
